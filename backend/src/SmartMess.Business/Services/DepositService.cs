using Microsoft.EntityFrameworkCore;
using SmartMess.Business.Common;
using SmartMess.Business.Contracts;
using SmartMess.Data;
using SmartMess.Data.Entities;

namespace SmartMess.Business.Services;

/// <summary>Money members put into the bazar fund. It is neither an expense nor a payment.</summary>
public class DepositService(MessDbContext db, MessContext mess, Recorder recorder, ICurrentUser user)
{
    private const string Module = "Bazar Deposits";

    public async Task<DepositListDto> ListAsync(LedgerQuery query)
    {
        var memberId = user.ScopeMember(query.MemberId);
        var (from, to) = await mess.RangeAsync(query);
        var rows = await db.BazarDeposits.AsNoTracking().Include(d => d.Member)
            .Where(d => d.Date >= from && d.Date <= to && (memberId == null || d.MemberId == memberId))
            .OrderByDescending(d => d.Date).ThenByDescending(d => d.Id).ToListAsync();
        return new DepositListDto(
            rows.Where(d => d.Kind == DepositKind.Deposit).Sum(d => d.Amount),
            rows.Where(d => d.Kind == DepositKind.Withdrawal).Sum(d => d.Amount),
            rows.Select(ToDto).ToList());
    }

    public Task<DepositDto> CreateAsync(DepositRequest request) => recorder.WriteAsync(async () =>
    {
        if (!request.ConfirmDuplicate)
            Lookup.StopDuplicate(await db.BazarDeposits.AnyAsync(d => d.MemberId == request.MemberId && d.Date == request.Date && d.Amount == request.Amount && d.Kind == request.Kind), "deposit");
        var entity = new BazarDeposit { PaymentMethod = request.PaymentMethod, CreatedAt = mess.Now, CreatedById = user.Id };
        await ApplyAsync(entity, request);
        db.BazarDeposits.Add(entity);
        await db.SaveChangesAsync();
        await EnsureCreditAsync(entity.MemberId);
        var dto = ToDto(entity);
        var isDeposit = entity.Kind == DepositKind.Deposit;
        recorder.Log(Module, LogAction.Created, entity.Id, $"Bazar {(isDeposit ? "deposit" : "withdrawal")} of {dto.Amount:0.##} for {dto.Member} recorded", after: dto);
        await recorder.NotifyMemberAsync(entity.MemberId, NotificationType.Payment, isDeposit ? "Bazar deposit received" : "Bazar money returned",
            $"{entity.Amount:#,0.##} {(await mess.SettingsAsync()).Currency} on {entity.Date:d MMM yyyy}.");
        return dto;
    });

    public Task<DepositDto> UpdateAsync(int id, DepositRequest request) => recorder.WriteAsync(async () =>
    {
        var entity = await FindAsync(id);
        var before = ToDto(entity);
        await mess.EnsureOpenAsync(entity.Date);
        await ApplyAsync(entity, request);
        await db.SaveChangesAsync();
        await EnsureCreditAsync(before.MemberId);
        await EnsureCreditAsync(entity.MemberId);
        recorder.Log(Module, LogAction.Updated, id, $"Bazar deposit of {entity.Member.FullName} updated", before, ToDto(entity), request.Reason);
        return ToDto(entity);
    });

    public Task DeleteAsync(int id, string? reason) => recorder.WriteAsync(async () =>
    {
        reason = Recorder.RequireReason(reason);
        var entity = await FindAsync(id);
        await mess.EnsureOpenAsync(entity.Date);
        entity.DeletedAt = mess.Now;
        await db.SaveChangesAsync();
        await EnsureCreditAsync(entity.MemberId);
        recorder.Log(Module, LogAction.Deleted, id, $"Bazar deposit of {entity.Member.FullName} deleted", before: ToDto(entity), reason: reason);
    });

    /// <summary>Called after saving: no one can withdraw or allocate more than they deposited.</summary>
    public async Task EnsureCreditAsync(int memberId)
    {
        var credit = await CreditAsync(memberId);
        if (credit < 0)
            throw AppException.Conflict("not_enough_deposit", $"The member's unused bazar deposit is {-credit:0.##} too small for this.");
    }

    public async Task<decimal> CreditAsync(int memberId) =>
        await db.BazarDeposits.Where(d => d.MemberId == memberId).SumAsync(d => d.Kind == DepositKind.Deposit ? d.Amount : -d.Amount)
        - await db.MemberPayments.Where(p => p.MemberId == memberId && p.Type == PaymentType.BazarAllocation).SumAsync(p => p.Amount);

    private async Task ApplyAsync(BazarDeposit entity, DepositRequest request)
    {
        await mess.EnsureOpenAsync(request.Date);
        await mess.EnsureNotFutureAsync(request.Date);
        entity.Member = await db.Members.FindAsync(request.MemberId) ?? throw AppException.Invalid("The member was not found.");
        entity.MemberId = request.MemberId;
        entity.PaymentMethod = await mess.CheckMethodAsync(request.PaymentMethod, entity.Id == 0 ? null : entity.PaymentMethod);
        entity.Kind = request.Kind;
        entity.Date = request.Date;
        entity.Amount = request.Amount;
        entity.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
    }

    private async Task<BazarDeposit> FindAsync(int id) =>
        await db.BazarDeposits.Include(d => d.Member).SingleOrDefaultAsync(d => d.Id == id) ?? throw AppException.NotFound("The deposit");

    internal static DepositDto ToDto(BazarDeposit d) => new(d.Id, d.MemberId, d.Member.FullName, d.Kind, d.Date, d.Amount, d.PaymentMethod, d.Description);
}
