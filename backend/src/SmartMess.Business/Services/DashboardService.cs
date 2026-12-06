using Microsoft.EntityFrameworkCore;
using SmartMess.Business.Calculation;
using SmartMess.Business.Common;
using SmartMess.Business.Contracts;
using SmartMess.Data;
using SmartMess.Data.Entities;

namespace SmartMess.Business.Services;

public class DashboardService(MessDbContext db, MessContext mess, SettlementService settlements, ActivityService activity, ICurrentUser user)
{
    public async Task<OwnerDashboardDto> GetOwnerAsync(string? month)
    {
        var period = await mess.ParsePeriodAsync(month);
        var today = await mess.TodayAsync();
        var result = await settlements.CalculateAsync(period);
        var todayByType = await db.Meals.Where(m => m.Date == today && m.Quantity > 0)
            .GroupBy(m => new { m.MealType.Name, m.MealType.SortOrder }).OrderBy(g => g.Key.SortOrder)
            .Select(g => new NamedAmount(g.Key.Name, g.Sum(m => m.Quantity))).ToListAsync();
        var bills = await db.Bills.Where(b => b.Period == period.Key)
            .Select(b => new { b.Kind, Group = (CategoryGroup?)b.Category!.Group, b.Total }).ToListAsync();
        decimal Bills(BillKind kind, CategoryGroup? group = null) =>
            bills.Where(b => b.Kind == kind && (group is null || b.Group == group)).Sum(b => b.Total);

        return new OwnerDashboardDto(
            result.Period, result.PeriodLabel,
            await db.Members.CountAsync(m => m.IsActive && m.JoiningDate <= today && (m.LeavingDate == null || m.LeavingDate >= today)),
            todayByType.Sum(t => t.Amount), todayByType, result.TotalMeals, result.Fund, result.MealRate,
            Bills(BillKind.Rent), Bills(BillKind.Khala), Bills(BillKind.Utility),
            result.Totals.Expenses, result.Totals.Payments, result.Totals.Outstanding,
            result.Members.Where(m => m.Meals > 0).OrderByDescending(m => m.Meals).Select(m => new NamedAmount(m.Name, m.Meals)).ToList(),
            result.Members.Where(m => m.Deposited != 0).OrderByDescending(m => m.Deposited).Select(m => new NamedAmount(m.Name, m.Deposited)).ToList(),
            new NamedAmount[]
            {
                new("Bazar", result.Fund.Spent), new("House rent", Bills(BillKind.Rent)), new("Khala", Bills(BillKind.Khala)),
                new("Utilities", Bills(BillKind.Utility, CategoryGroup.Utility)), new("Household", Bills(BillKind.Utility, CategoryGroup.Household)),
            }.Where(x => x.Amount > 0).ToList(),
            result.Members.OrderByDescending(m => m.Balance).Select(m => new BalanceDto(m.MemberId, m.Name, m.TotalPayable, m.Payments, m.Balance)).ToList(),
            await TrendAsync(period, 6), await RecentBazarAsync(), await activity.RecentAsync(6));
    }

    public async Task<MemberDashboardDto> GetMineAsync(string? month)
    {
        var memberId = user.MemberId ?? throw AppException.Invalid("This account is not linked to a member.");
        var statement = await settlements.GetStatementAsync(month, memberId);
        var fund = await settlements.GetFundAsync(month);
        var today = await mess.TodayAsync();
        var daily = await db.Meals.Where(m => m.MemberId == memberId && m.Quantity > 0 && m.Date >= statement.Start && m.Date <= statement.End)
            .GroupBy(m => m.Date).OrderBy(g => g.Key).Select(g => new DayMealTotal(g.Key, g.Sum(m => m.Quantity))).ToListAsync();
        return new MemberDashboardDto(statement, fund.Fund,
            await db.Meals.Where(m => m.MemberId == memberId && m.Date == today).SumAsync(m => m.Quantity), daily, await RecentBazarAsync());
    }

    private async Task<List<TrendDto>> TrendAsync(Period last, int count)
    {
        var day = (await mess.SettingsAsync()).MonthStartDay;
        var first = last;
        for (var i = 1; i < count; i++) first = first.Previous;
        var (from, to) = (first.Start(day), last.End(day));

        var deposits = await db.BazarDeposits.Where(d => d.Date >= from && d.Date <= to)
            .Select(d => new { d.Date, Amount = d.Kind == DepositKind.Deposit ? d.Amount : -d.Amount }).ToListAsync();
        // Allocations and adjustments move no cash.
        var payments = await db.MemberPayments
            .Where(p => p.Date >= from && p.Date <= to && p.Type != PaymentType.BazarAllocation && p.Type != PaymentType.Adjustment)
            .Select(p => new { p.Date, Amount = p.Type == PaymentType.Refund ? -p.Amount : p.Amount }).ToListAsync();
        var bazar = await db.BazarTransactions.Where(t => t.Date >= from && t.Date <= to).Select(t => new { t.Date, t.Total }).ToListAsync();
        var bills = await db.Bills.Where(b => b.Period >= first.Key && b.Period <= last.Key)
            .GroupBy(b => b.Period).Select(g => new { g.Key, Total = g.Sum(b => b.Total) }).ToDictionaryAsync(g => g.Key, g => g.Total);

        var list = new List<TrendDto>();
        for (var p = first; p <= last; p = p.Next)
            list.Add(new TrendDto(p.ToString(), p.Label[..3],
                deposits.Concat(payments).Where(x => Period.FromDate(x.Date, day) == p).Sum(x => x.Amount),
                bazar.Where(x => Period.FromDate(x.Date, day) == p).Sum(x => x.Total) + bills.GetValueOrDefault(p.Key)));
        return list;
    }

    private async Task<List<RecentBazarDto>> RecentBazarAsync() =>
        (await db.BazarTransactions.AsNoTracking().Include(t => t.Items).Include(t => t.PurchasedBy)
            .OrderByDescending(t => t.Date).ThenByDescending(t => t.Id).Take(5).ToListAsync())
        .Select(t => new RecentBazarDto(t.Id, t.Date, string.Join(", ", t.Items.OrderBy(i => i.Id).Select(i => i.Name)), t.PurchasedBy?.FullName, t.Total)).ToList();
}
