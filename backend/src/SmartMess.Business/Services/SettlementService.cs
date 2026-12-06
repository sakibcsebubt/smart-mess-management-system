using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using SmartMess.Business.Calculation;
using SmartMess.Business.Common;
using SmartMess.Business.Contracts;
using SmartMess.Data;
using SmartMess.Data.Entities;

namespace SmartMess.Business.Services;

/// <summary>Loads records for the calculator, carries balances between months and closes months.</summary>
public class SettlementService(MessDbContext db, MessContext mess, Recorder recorder, ICurrentUser user)
{
    private const string Module = "Monthly Settlement";

    public async Task<SettlementDto> GetAsync(string? month)
    {
        var period = await mess.ParsePeriodAsync(month);
        var closing = await ActiveClosingAsync(period);
        var result = await CalculateAsync(period);
        var blocked = closing is null ? await CloseBlockedByAsync(period, result) : null;
        return new SettlementDto(result, closing is not null, closing?.ClosedAt, closing is null && blocked is null, blocked,
            closing is not null && await mess.LastClosedAsync() == period);
    }

    /// <summary>The stored snapshot for a closed month, otherwise a fresh calculation.</summary>
    public async Task<SettlementResult> CalculateAsync(Period period) => (await CalculateManyAsync(period, period))[^1];

    /// <summary>Results for every month in the range, oldest first.</summary>
    public async Task<List<SettlementResult>> CalculateManyAsync(Period from, Period to)
    {
        var snapshots = (await db.MonthlySettlements.AsNoTracking().Where(s => s.ReopenedAt == null && s.Period <= to.Key).ToListAsync())
            .ToDictionary(s => s.Period, s => JsonSerializer.Deserialize<SettlementResult>(s.SnapshotJson, Recorder.Json)!);

        // Balances carry over, so calculation starts right after the last closed month.
        var results = new Dictionary<Period, SettlementResult>();
        var lastClosed = snapshots.Count > 0 ? new Period(snapshots.Keys.Max()) : (Period?)null;
        var start = lastClosed?.Next ?? await FirstPeriodAsync() ?? to;
        if (start <= to)
        {
            var previous = lastClosed is { } l ? snapshots[l.Key] : null;
            foreach (var input in await LoadAsync(start, to))
            {
                var carried = previous?.Members.ToDictionary(m => m.MemberId, m => m.Balance) ?? [];
                previous = SettlementCalculator.Calculate(Finish(input, carried, previous?.Fund.Remaining ?? 0));
                results[input.Period] = previous;
            }
        }

        var list = new List<SettlementResult>();
        for (var p = from; p <= to; p = p.Next)
            list.Add(snapshots.GetValueOrDefault(p.Key) ?? results.GetValueOrDefault(p) ?? await EmptyAsync(p));
        return list;
    }

    public async Task<StatementDto> GetStatementAsync(string? month, int memberId)
    {
        memberId = user.ScopeMember(memberId)!.Value;
        var period = await mess.ParsePeriodAsync(month);
        var result = await CalculateAsync(period);
        var name = await db.MemberNameAsync(memberId);
        var member = result.Members.SingleOrDefault(m => m.MemberId == memberId)
            ?? new MemberSettlement(memberId, name, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, []);
        var settings = await mess.SettingsAsync();
        var payments = await db.MemberPayments.AsNoTracking().Include(p => p.Member)
            .Where(p => p.MemberId == memberId && p.Date >= result.Start && p.Date <= result.End).OrderBy(p => p.Date).ToListAsync();
        var deposits = await db.BazarDeposits.AsNoTracking().Include(d => d.Member)
            .Where(d => d.MemberId == memberId && d.Date >= result.Start && d.Date <= result.End).OrderBy(d => d.Date).ToListAsync();
        return new StatementDto(settings.MessName, settings.Currency, await ActiveClosingAsync(period) is not null,
            result.Period, result.PeriodLabel, result.Start, result.End, result.MealRate, result.MealExpenseTotal, result.TotalMeals,
            member, payments.Select(PaymentService.ToDto).ToList(), deposits.Select(DepositService.ToDto).ToList());
    }

    public async Task<FundDto> GetFundAsync(string? month)
    {
        var result = await CalculateAsync(await mess.ParsePeriodAsync(month));
        return new FundDto(result.Period, result.Fund, result.Members
            .Where(m => user.IsOwner || m.MemberId == user.MemberId)
            .Select(m => new MemberFundDto(m.MemberId, m.Name, m.Deposited, m.Allocated, m.DepositCredit)).ToList());
    }

    /// <summary>All months from the first record to the current one, newest first.</summary>
    public async Task<List<MonthDto>> ListMonthsAsync()
    {
        var current = await mess.CurrentPeriodAsync();
        var closings = await db.MonthlySettlements.Where(s => s.ReopenedAt == null).ToDictionaryAsync(s => s.Period, s => s.ClosedAt);
        var first = await FirstPeriodAsync() ?? current;
        var list = new List<MonthDto>();
        for (var p = current; p >= first || list.Count == 0; p = p.Previous)
            list.Add(new MonthDto(p.ToString(), p.Label, closings.ContainsKey(p.Key), closings.TryGetValue(p.Key, out var at) ? at : null));
        return list;
    }

    public async Task<SettlementDto> CloseAsync(string month)
    {
        await recorder.WriteAsync(async () =>
        {
            var period = await mess.ParsePeriodAsync(month);
            if (await ActiveClosingAsync(period) is not null) throw AppException.Conflict("month_closed", $"{period.Label} is already closed.");
            var result = await CalculateAsync(period);
            if (await CloseBlockedByAsync(period, result) is { } blocked) throw AppException.Conflict("cannot_close", blocked);

            db.MonthlySettlements.Add(new MonthlySettlement
            {
                Period = period.Key,
                ClosedAt = mess.Now,
                ClosedById = user.Id,
                SnapshotJson = JsonSerializer.Serialize(result, Recorder.Json),
            });
            recorder.Log(Module, LogAction.Closed, month, $"{period.Label} closed", after: new { result.MealRate, result.Totals, result.Fund });

            var currency = (await mess.SettingsAsync()).Currency;
            foreach (var m in result.Members)
            {
                await recorder.NotifyMemberAsync(m.MemberId, NotificationType.Statement, $"{period.Label} statement",
                    $"Your statement is ready. {(m.Balance > 0 ? $"Payable: {m.Balance:#,0.##}" : $"Advance: {-m.Balance:#,0.##}")} {currency}.");
                if (m.Balance > 0)
                    await recorder.NotifyMemberAsync(m.MemberId, NotificationType.Outstanding, "Outstanding balance",
                        $"Please pay {m.Balance:#,0.##} {currency} for {period.Label}.");
            }
            recorder.Notify(user.Id, NotificationType.MonthClosed, $"{period.Label} closed", $"Outstanding from members: {result.Totals.Outstanding:#,0.##} {currency}.");
        });
        return await GetAsync(month);
    }

    public async Task<SettlementDto> ReopenAsync(string month, string? reason)
    {
        await recorder.WriteAsync(async () =>
        {
            reason = Recorder.RequireReason(reason);
            var period = await mess.ParsePeriodAsync(month);
            var closing = await ActiveClosingAsync(period) ?? throw AppException.Conflict("not_closed", $"{period.Label} is not closed.");
            if (await mess.LastClosedAsync() != period) throw AppException.Conflict("later_month_closed", "Reopen the later closed months first.");
            closing.ReopenedAt = mess.Now;
            closing.ReopenReason = reason;
            recorder.Log(Module, LogAction.Reopened, month, $"{period.Label} reopened", reason: reason);
        });
        return await GetAsync(month);
    }

    private async Task<string?> CloseBlockedByAsync(Period period, SettlementResult result)
    {
        var closed = await mess.LastClosedAsync();
        if (closed is { } c && period < c) return "A later month is already closed.";
        if (await mess.TodayAsync() < result.End) return $"The month can be closed from {result.End:d MMM yyyy}.";
        var firstOpen = closed?.Next ?? await FirstPeriodAsync();
        if (firstOpen is not { } open || open > period) return "There is nothing to close in this month.";
        if (open < period) return $"Close {open.Label} first.";
        return result.Problems.Count > 0 ? result.Problems[0] : null;
    }

    private Task<MonthlySettlement?> ActiveClosingAsync(Period period) =>
        db.MonthlySettlements.SingleOrDefaultAsync(s => s.Period == period.Key && s.ReopenedAt == null);

    private async Task<Period?> FirstPeriodAsync()
    {
        DateOnly?[] dates =
        [
            await db.Meals.Where(m => m.Quantity > 0).MinAsync(m => (DateOnly?)m.Date),
            await db.BazarTransactions.MinAsync(t => (DateOnly?)t.Date),
            await db.BazarDeposits.MinAsync(d => (DateOnly?)d.Date),
            await db.MemberPayments.MinAsync(p => (DateOnly?)p.Date),
        ];
        var candidates = new List<Period>();
        foreach (var date in dates)
            if (date is { } d) candidates.Add(await mess.PeriodOfAsync(d));
        if (await db.Bills.MinAsync(b => (int?)b.Period) is { } bill) candidates.Add(new Period(bill));
        return candidates.Count > 0 ? candidates.Min() : null;
    }

    private async Task<SettlementResult> EmptyAsync(Period period)
    {
        var (start, end) = await mess.RangeAsync(period);
        return SettlementCalculator.Calculate(new SettlementInput(period, start, end, [], [], [], false, new FundSummary(0, 0, 0, 0)));
    }

    /// <summary>Reads each table once for the whole range. Carried amounts are filled in by <see cref="Finish"/>.</summary>
    private async Task<List<SettlementInput>> LoadAsync(Period first, Period last)
    {
        var settings = await mess.SettingsAsync();
        var day = settings.MonthStartDay;
        var (from, to) = (first.Start(day), last.End(day));
        Period Of(DateOnly date) => Period.FromDate(date, day);

        var members = await db.Members.AsNoTracking().OrderBy(m => m.FullName).ToListAsync();
        var meals = (await db.Meals.Where(m => m.Date >= from && m.Date <= to && m.Quantity > 0)
                .GroupBy(m => new { m.MemberId, m.Date })
                .Select(g => new { g.Key.MemberId, g.Key.Date, Quantity = g.Sum(x => x.Quantity) }).ToListAsync())
            .ToLookup(m => Of(m.Date));
        var bazar = (await db.BazarItems.Where(i => i.Transaction.Date >= from && i.Transaction.Date <= to)
                .Select(i => new { i.Transaction.Date, i.Category.Name, i.Category.IncludeInMealRate, i.Total }).ToListAsync())
            .ToLookup(i => Of(i.Date));
        var bills = (await db.Bills.AsNoTracking().Include(b => b.Category).Include(b => b.Shares)
                .Where(b => b.Period >= first.Key && b.Period <= last.Key).OrderBy(b => b.Id).ToListAsync())
            .ToLookup(b => new Period(b.Period));
        // From the beginning, because the unused credit is a running total.
        var deposits = await db.BazarDeposits.AsNoTracking().Where(d => d.Date <= to).ToListAsync();
        var payments = await db.MemberPayments.AsNoTracking()
            .Where(p => p.Date <= to && (p.Date >= from || p.Type == PaymentType.BazarAllocation)).ToListAsync();

        var inputs = new List<SettlementInput>();
        for (var period = first; period <= last; period = period.Next)
        {
            var (start, end) = (period.Start(day), period.End(day));
            var monthMeals = meals[period].ToLookup(m => m.MemberId, m => m.Quantity);
            var monthDeposits = deposits.Where(d => d.Date >= start && d.Date <= end).ToList();
            var monthPayments = payments.Where(p => p.Date >= start && p.Date <= end).ToLookup(p => p.MemberId);
            var monthBazar = bazar[period].ToList();

            var rows = members.Select(m => new SettlementMemberInput(
                m.Id, m.FullName, m.JoiningDate, m.LeavingDate,
                Meals: monthMeals[m.Id].Sum(),
                PreviousBalance: 0,
                Payments: monthPayments[m.Id].Sum(PaymentService.Effect),
                Deposited: monthDeposits.Where(d => d.MemberId == m.Id).Sum(Signed),
                Allocated: monthPayments[m.Id].Where(p => p.Type == PaymentType.BazarAllocation).Sum(p => p.Amount),
                DepositCredit: deposits.Where(d => d.MemberId == m.Id && d.Date <= end).Sum(Signed)
                    - payments.Where(p => p.MemberId == m.Id && p.Type == PaymentType.BazarAllocation && p.Date <= end).Sum(p => p.Amount))).ToList();

            inputs.Add(new SettlementInput(period, start, end, rows,
                monthBazar.GroupBy(i => (i.Name, i.IncludeInMealRate)).OrderBy(g => g.Key.Name)
                    .Select(g => new BazarCategoryTotal(g.Key.Name, g.Key.IncludeInMealRate, g.Sum(x => x.Total))).ToList(),
                bills[period].OrderBy(b => b.Kind).Select(b => new SettlementBillInput(
                    b.Id, b.Kind, b.Category?.Group, BillService.Label(b), b.Total, b.ShareRule,
                    b.Category?.IncludeInMealRate ?? false, b.Shares.ToDictionary(s => s.MemberId, s => s.Amount))).ToList(),
                settings.KhalaInMealRate,
                new FundSummary(0,
                    monthDeposits.Where(d => d.Kind == DepositKind.Deposit).Sum(d => d.Amount),
                    monthDeposits.Where(d => d.Kind == DepositKind.Withdrawal).Sum(d => d.Amount),
                    monthBazar.Sum(i => i.Total))));
        }
        return inputs;

        static decimal Signed(BazarDeposit d) => d.Kind == DepositKind.Deposit ? d.Amount : -d.Amount;
    }

    /// <summary>Adds the carried amounts and drops members who have nothing to do with the month.</summary>
    private static SettlementInput Finish(SettlementInput input, Dictionary<int, decimal> carried, decimal fundOpening) => input with
    {
        Fund = input.Fund with { Opening = fundOpening },
        Members = input.Members.Select(m => m with { PreviousBalance = carried.GetValueOrDefault(m.Id) })
            .Where(m => SettlementCalculator.DaysStayed(m.Joining, m.Leaving, input.Start, input.End) > 0
                || m.PreviousBalance != 0 || m.Payments != 0 || m.Meals != 0 || m.Deposited != 0 || m.DepositCredit != 0 || m.Allocated != 0
                || input.Bills.Any(b => b.CustomShares.GetValueOrDefault(m.Id) != 0)).ToList(),
    };
}
