using Microsoft.EntityFrameworkCore;
using SmartMess.Business.Common;
using SmartMess.Business.Contracts;
using SmartMess.Data;
using SmartMess.Data.Entities;

namespace SmartMess.Business.Services;

public class PaymentService(MessDbContext db, MessContext mess, Recorder recorder, DepositService deposits, SettlementService settlements, ICurrentUser user)
{
    private const string Module = "Payments";
    private const string AllocationMethod = "Bazar deposit";

    /// <summary>How much a payment lowers the member's balance.</summary>
    public static decimal Effect(MemberPayment p) => p.Type == PaymentType.Refund ? -p.Amount : p.Amount;

    public async Task<PaymentListDto> ListAsync(LedgerQuery query)
    {
        var memberId = user.ScopeMember(query.MemberId);
        var (from, to) = await mess.RangeAsync(query);
        var rows = await db.MemberPayments.AsNoTracking().Include(p => p.Member)
            .Where(p => p.Date >= from && p.Date <= to && (memberId == null || p.MemberId == memberId))
            .OrderByDescending(p => p.Date).ThenByDescending(p => p.Id).ToListAsync();
        return new PaymentListDto(rows.Sum(Effect), rows.Select(ToDto).ToList());
    }

    public Task<PaymentDto> CreateAsync(PaymentRequest request) => recorder.WriteAsync(async () =>
    {
        if (!request.ConfirmDuplicate)
            Lookup.StopDuplicate(await db.MemberPayments.AnyAsync(p => p.MemberId == request.MemberId && p.Date == request.Date && p.Amount == request.Amount && p.Type == request.Type), "payment");
        var entity = new MemberPayment { PaymentMethod = request.PaymentMethod, CreatedAt = mess.Now, CreatedById = user.Id };
        await ApplyAsync(entity, request);
        db.MemberPayments.Add(entity);
        await db.SaveChangesAsync();
        await CheckAllocationAsync(entity);
        var dto = ToDto(entity);
        recorder.Log(Module, LogAction.Created, entity.Id, $"{Name(entity.Type)} of {dto.Amount:0.##} for {dto.Member} recorded", after: dto);
        await recorder.NotifyMemberAsync(entity.MemberId, NotificationType.Payment,
            entity.Type == PaymentType.Refund ? "Refund paid" : $"{Name(entity.Type)} recorded",
            $"{entity.Amount:#,0.##} {(await mess.SettingsAsync()).Currency} on {entity.Date:d MMM yyyy}.");
        return dto;
    });

    public Task<PaymentDto> UpdateAsync(int id, PaymentRequest request) => recorder.WriteAsync(async () =>
    {
        var entity = await FindAsync(id);
        var before = ToDto(entity);
        await mess.EnsureOpenAsync(entity.Date);
        await ApplyAsync(entity, request);
        await db.SaveChangesAsync();
        await CheckAllocationAsync(entity);
        recorder.Log(Module, LogAction.Updated, id, $"Payment of {entity.Member.FullName} updated", before, ToDto(entity), request.Reason);
        return ToDto(entity);
    });

    public Task DeleteAsync(int id, string? reason) => recorder.WriteAsync(async () =>
    {
        reason = Recorder.RequireReason(reason);
        var entity = await FindAsync(id);
        await mess.EnsureOpenAsync(entity.Date);
        entity.DeletedAt = mess.Now;
        recorder.Log(Module, LogAction.Deleted, id, $"Payment of {entity.Member.FullName} deleted", before: ToDto(entity), reason: reason);
    });

    /// <summary>The owner's one-click settlement: covers each member's meal cost from their unused deposit.</summary>
    public Task<AllocateResult> AllocateDepositsAsync(string month) => recorder.WriteAsync(async () =>
    {
        var period = await mess.ParsePeriodAsync(month);
        await mess.EnsureOpenAsync(period);
        var result = await settlements.CalculateAsync(period);
        var today = await mess.TodayAsync();
        if (result.Start > today) throw AppException.Invalid("This month has not started yet.");
        var date = result.End < today ? result.End : today;

        var added = new List<(string Member, decimal Amount)>();
        foreach (var m in result.Members)
        {
            // Credit at the month's end and credit now differ when later months are already in use.
            var amount = Math.Min(m.MealCost - m.Allocated, Math.Min(m.DepositCredit, await deposits.CreditAsync(m.MemberId)));
            if (amount <= 0) continue;
            db.MemberPayments.Add(new MemberPayment
            {
                MemberId = m.MemberId,
                Date = date,
                Type = PaymentType.BazarAllocation,
                Amount = amount,
                PaymentMethod = AllocationMethod,
                Description = $"Meal cost of {period.Label}",
                CreatedAt = mess.Now,
                CreatedById = user.Id,
            });
            added.Add((m.Name, amount));
        }
        if (added.Count > 0)
            recorder.Log(Module, LogAction.Created, month, $"Deposits of {added.Count} members allocated to meals of {period.Label}",
                after: added.Select(a => new { a.Member, a.Amount }));
        return new AllocateResult(added.Count, added.Sum(a => a.Amount));
    });

    private async Task CheckAllocationAsync(MemberPayment entity)
    {
        if (entity.Type != PaymentType.BazarAllocation) return;
        await deposits.EnsureCreditAsync(entity.MemberId);
        var result = await settlements.CalculateAsync(await mess.PeriodOfAsync(entity.Date));
        var member = result.Members.Single(m => m.MemberId == entity.MemberId);
        if (member.Allocated > member.MealCost)
            throw AppException.Conflict("over_allocated", $"Only the meal cost of {member.MealCost:0.##} can be covered from deposits this month.");
    }

    private async Task ApplyAsync(MemberPayment entity, PaymentRequest request)
    {
        await mess.EnsureOpenAsync(request.Date);
        await mess.EnsureNotFutureAsync(request.Date);
        entity.Member = await db.Members.FindAsync(request.MemberId) ?? throw AppException.Invalid("The member was not found.");
        entity.MemberId = request.MemberId;
        entity.PaymentMethod = request.Type == PaymentType.BazarAllocation
            ? AllocationMethod
            : await mess.CheckMethodAsync(request.PaymentMethod, entity.Id == 0 || entity.Type == PaymentType.BazarAllocation ? null : entity.PaymentMethod);
        entity.Type = request.Type;
        entity.Date = request.Date;
        entity.Amount = request.Amount;
        entity.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
    }

    private async Task<MemberPayment> FindAsync(int id) =>
        await db.MemberPayments.Include(p => p.Member).SingleOrDefaultAsync(p => p.Id == id) ?? throw AppException.NotFound("The payment");

    public static string Name(PaymentType type) => type switch
    {
        PaymentType.MonthlyAdvance => "Monthly advance",
        PaymentType.MealPayment => "Meal payment",
        PaymentType.RentPayment => "House rent payment",
        PaymentType.KhalaPayment => "Khala bill payment",
        PaymentType.UtilityPayment => "Utility payment",
        PaymentType.AdditionalCollection => "Additional collection",
        PaymentType.BazarAllocation => "Bazar deposit allocation",
        _ => type.ToString(),
    };

    internal static PaymentDto ToDto(MemberPayment p) => new(p.Id, p.MemberId, p.Member.FullName, p.Date, p.Type, p.Amount, p.PaymentMethod, p.Description);
}
