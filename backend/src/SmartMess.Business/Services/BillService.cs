using Microsoft.EntityFrameworkCore;
using SmartMess.Business.Calculation;
using SmartMess.Business.Common;
using SmartMess.Business.Contracts;
using SmartMess.Data;
using SmartMess.Data.Entities;

namespace SmartMess.Business.Services;

/// <summary>House rent, Khala salary and utility/household expenses.</summary>
public class BillService(MessDbContext db, MessContext mess, Recorder recorder, FileService files, SettlementService settlements, ICurrentUser user)
{
    /// <summary>With a month: that month with shares, plus older unpaid bills. Without: the whole history.</summary>
    public async Task<BillListDto> ListAsync(BillKind kind, string? month)
    {
        var rows = Full().AsNoTracking().Where(b => b.Kind == kind);
        if (string.IsNullOrWhiteSpace(month))
        {
            var all = await rows.OrderByDescending(b => b.Period).ThenByDescending(b => b.Id).ToListAsync();
            return Summarize(all.Select(b => ToDto(b, null)).ToList(), []);
        }

        var period = await mess.ParsePeriodAsync(month);
        var bills = await rows.Where(b => b.Period == period.Key).OrderByDescending(b => b.Date).ThenByDescending(b => b.Id).ToListAsync();
        var earlier = await rows.Where(b => b.Period < period.Key && b.Total > b.Payouts.Sum(p => p.Amount)).OrderBy(b => b.Period).ToListAsync();
        var result = await settlements.CalculateAsync(period);
        return Summarize(bills.Select(b => ToDto(b, result)).ToList(), earlier.Select(b => ToDto(b, null)).ToList());
    }

    public Task<BillDto> CreateAsync(BillRequest request) => recorder.WriteAsync(async () =>
    {
        var period = await mess.ParsePeriodAsync(request.Month);
        var payee = request.Payee?.Trim() ?? "";
        if (request.Kind == BillKind.Rent && await db.Bills.AnyAsync(b => b.Kind == BillKind.Rent && b.Period == period.Key))
            throw AppException.Conflict("duplicate", $"The rent of {period.Label} is already recorded. Edit it instead.");
        if (request.Kind == BillKind.Khala && await db.Bills.AnyAsync(b => b.Kind == BillKind.Khala && b.Period == period.Key && b.Payee == payee))
            throw AppException.Conflict("duplicate", $"The salary of {payee} for {period.Label} is already recorded. Edit it instead.");
        if (request.Kind == BillKind.Utility && !request.ConfirmDuplicate)
            Lookup.StopDuplicate(await db.Bills.AnyAsync(b => b.Kind == BillKind.Utility && b.Period == period.Key && b.CategoryId == request.CategoryId && b.BaseAmount == request.BaseAmount), "bill");

        var entity = new Bill { Kind = request.Kind, CreatedAt = mess.Now, CreatedById = user.Id };
        await ApplyAsync(entity, request, period);
        db.Bills.Add(entity);
        await db.SaveChangesAsync();
        var dto = await ReadAsync(entity.Id);
        recorder.Log(ModuleOf(entity.Kind), LogAction.Created, entity.Id, $"{dto.Label} of {dto.Total:0.##} for {period.Label} added", after: ForLog(dto));
        return dto;
    });

    public Task<BillDto> UpdateAsync(int id, BillRequest request) => recorder.WriteAsync(async () =>
    {
        var entity = await FindAsync(id);
        if (entity.Kind != request.Kind) throw AppException.Invalid("The kind of a bill cannot change.");
        var before = ToDto(entity, null);
        await mess.EnsureOpenAsync(new Period(entity.Period));
        var period = await mess.ParsePeriodAsync(request.Month);
        await ApplyAsync(entity, request, period);
        if (entity.Total < before.Paid) throw AppException.Invalid("The total is less than what has already been paid.");
        await db.SaveChangesAsync();
        var dto = await ReadAsync(id);
        recorder.Log(ModuleOf(entity.Kind), LogAction.Updated, id, $"{dto.Label} for {period.Label} updated", ForLog(before), ForLog(dto), request.Reason);
        if (before.Total != dto.Total)
            await recorder.NotifyEveryoneAsync(NotificationType.ExpenseUpdated, $"{dto.Label} updated",
                $"{period.Label}: {before.Total:#,0.##} changed to {dto.Total:#,0.##} {(await mess.SettingsAsync()).Currency}.");
        return dto;
    });

    public Task DeleteAsync(int id, string? reason) => recorder.WriteAsync(async () =>
    {
        reason = Recorder.RequireReason(reason);
        var entity = await FindAsync(id);
        await mess.EnsureOpenAsync(new Period(entity.Period));
        if (entity.Payouts.Count > 0) throw AppException.Conflict("has_payments", "Delete the recorded payments of this bill first.");
        entity.DeletedAt = mess.Now;
        var dto = ToDto(entity, null);
        recorder.Log(ModuleOf(entity.Kind), LogAction.Deleted, id, $"{dto.Label} of {dto.Total:0.##} deleted", before: ForLog(dto), reason: reason);
    });

    /// <summary>Records money paid to the landlord, Khala or company. The bill's month may already be closed.</summary>
    public Task<BillDto> AddPayoutAsync(int billId, PayoutRequest request) => recorder.WriteAsync(async () =>
    {
        var bill = await FindAsync(billId);
        await mess.EnsureOpenAsync(request.Date);
        await mess.EnsureNotFutureAsync(request.Date);
        var due = bill.Total - bill.Payouts.Sum(p => p.Amount);
        if (request.Amount > due) throw AppException.Invalid($"Only {due:0.##} is still due.");
        var payout = new BillPayout
        {
            BillId = billId,
            Date = request.Date,
            Amount = request.Amount,
            PaymentMethod = await mess.CheckMethodAsync(request.PaymentMethod),
            Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim(),
            CreatedAt = mess.Now,
            CreatedById = user.Id,
        };
        db.BillPayouts.Add(payout);
        await db.SaveChangesAsync();
        recorder.Log(ModuleOf(bill.Kind), LogAction.Created, payout.Id, $"{payout.Amount:0.##} paid for {Label(bill)}, {new Period(bill.Period).Label}", after: ToDto(payout));
        return await ReadAsync(billId);
    });

    public Task DeletePayoutAsync(int id, string? reason) => recorder.WriteAsync(async () =>
    {
        reason = Recorder.RequireReason(reason);
        var payout = await db.BillPayouts.Include(p => p.Bill.Category).SingleOrDefaultAsync(p => p.Id == id) ?? throw AppException.NotFound("The payment");
        await mess.EnsureOpenAsync(payout.Date);
        payout.DeletedAt = mess.Now;
        recorder.Log(ModuleOf(payout.Bill.Kind), LogAction.Deleted, id, $"Payment of {payout.Amount:0.##} for {Label(payout.Bill)} deleted", before: ToDto(payout), reason: reason);
    });

    private async Task ApplyAsync(Bill entity, BillRequest request, Period period)
    {
        await mess.EnsureOpenAsync(period);
        await files.EnsureExistsAsync(request.ReceiptId);
        if (request.Kind == BillKind.Utility)
        {
            var category = await db.ExpenseCategories.FindAsync(request.CategoryId);
            if (category is null || category.Group == CategoryGroup.Bazar || (!category.IsActive && entity.CategoryId != category.Id))
                throw AppException.Invalid("Choose a utility or household category.");
            entity.CategoryId = category.Id;
        }
        entity.Period = period.Key;
        entity.Date = request.Date;
        entity.DueDate = request.DueDate;
        entity.Payee = request.Payee?.Trim() ?? "";
        entity.BaseAmount = request.BaseAmount;
        entity.AdditionalAmount = request.AdditionalAmount;
        entity.Total = request.BaseAmount + request.AdditionalAmount;
        entity.ShareRule = request.ShareRule;
        entity.Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim();
        entity.ReceiptId = request.ReceiptId;

        // Update shares in place, because the (bill, member) pair is unique.
        var wanted = request.ShareRule == ShareRule.Custom
            ? request.Shares!.Where(s => s.Amount > 0).ToDictionary(s => s.MemberId, s => s.Amount)
            : [];
        var ids = wanted.Keys.ToList();
        if (await db.Members.CountAsync(m => ids.Contains(m.Id)) != ids.Count) throw AppException.Invalid("A member in the shares was not found.");
        entity.Shares.RemoveAll(s => !wanted.ContainsKey(s.MemberId));
        foreach (var (memberId, amount) in wanted)
        {
            var share = entity.Shares.SingleOrDefault(s => s.MemberId == memberId);
            if (share is null) entity.Shares.Add(share = new BillShare { MemberId = memberId });
            share.Amount = amount;
        }
    }

    private IQueryable<Bill> Full() => db.Bills.Include(b => b.Category).Include(b => b.Shares).ThenInclude(s => s.Member).Include(b => b.Payouts);

    private async Task<Bill> FindAsync(int id) =>
        await Full().SingleOrDefaultAsync(b => b.Id == id) ?? throw AppException.NotFound("The bill");

    private async Task<BillDto> ReadAsync(int id)
    {
        var bill = await FindAsync(id);
        return ToDto(bill, await settlements.CalculateAsync(new Period(bill.Period)));
    }

    private static BillListDto Summarize(List<BillDto> bills, List<BillDto> earlier) =>
        new(bills.Sum(b => b.Total), bills.Sum(b => b.Paid), bills.Sum(b => b.Due), earlier.Sum(b => b.Due), bills, earlier);

    /// <summary>Shares come from the settlement when given, so this screen and the statements can never disagree.</summary>
    private static BillDto ToDto(Bill b, SettlementResult? result)
    {
        var paid = b.Payouts.Sum(p => p.Amount);
        var shares = result is null
            ? b.Shares.Select(s => new BillShareDto(s.MemberId, s.Member.FullName, s.Amount, "Custom share")).ToList()
            : result.Members.SelectMany(m => m.Charges.Where(c => c.BillId == b.Id).Select(c => new BillShareDto(m.MemberId, m.Name, c.Amount, c.Basis))).ToList();
        return new BillDto(b.Id, b.Kind, new Period(b.Period).ToString(), b.Date, b.DueDate, b.CategoryId, Label(b), b.Payee,
            b.BaseAmount, b.AdditionalAmount, b.Total, b.ShareRule, b.Notes, b.ReceiptId, paid, b.Total - paid,
            paid == 0 ? BillStatus.Unpaid : paid < b.Total ? BillStatus.Partial : BillStatus.Paid,
            InMealRate: result is { Members.Count: > 0 } && shares.Count == 0 && b.Kind != BillKind.Rent,
            shares, b.Payouts.OrderBy(p => p.Date).ThenBy(p => p.Id).Select(ToDto).ToList());
    }

    private static PayoutDto ToDto(BillPayout p) => new(p.Id, p.Date, p.Amount, p.PaymentMethod, p.Notes);

    private static object ForLog(BillDto b) => new
    {
        b.Label, b.Month, b.Date, b.DueDate, b.Payee, b.BaseAmount, b.AdditionalAmount, b.Total, b.ShareRule, b.Notes,
        Shares = b.ShareRule == ShareRule.Custom ? b.Shares.Select(s => new { s.Name, s.Amount }) : null,
    };

    public static string Label(Bill b) => b.Kind switch
    {
        BillKind.Rent => "House rent",
        BillKind.Khala => "Khala salary",
        _ => b.Category!.Name,
    };

    private static string ModuleOf(BillKind kind) => kind switch
    {
        BillKind.Rent => "House Rent",
        BillKind.Khala => "Khala Bill",
        _ => "Utility & Expenses",
    };
}
