using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using SmartMess.Business.Common;
using SmartMess.Business.Contracts;
using SmartMess.Data;
using SmartMess.Data.Entities;

namespace SmartMess.Business.Services;

public class MemberService(MessDbContext db, MessContext mess, Recorder recorder, FileService files, IPasswordHasher<User> hasher, ICurrentUser current)
{
    private const string Module = "Members";

    public async Task<List<MemberDto>> ListAsync() =>
        (await db.Members.Include(m => m.User).AsNoTracking().OrderByDescending(m => m.IsActive).ThenBy(m => m.FullName).ToListAsync())
        .Select(ToDto).ToList();

    public async Task<MemberDto> GetAsync(int id) => ToDto(await FindAsync(id));

    public Task<MemberDto> CreateAsync(CreateMemberRequest request) => recorder.WriteAsync(async () =>
    {
        await files.EnsureExistsAsync(request.PhotoId);
        var member = new Member
        {
            FullName = request.FullName.Trim(),
            Phone = request.Phone.Trim(),
            Email = Clean(request.Email),
            Address = Clean(request.Address),
            PhotoId = request.PhotoId,
            JoiningDate = request.JoiningDate,
            CreatedAt = mess.Now,
        };
        if (request.LinkToOwner)
        {
            var owner = await db.Users.SingleAsync(u => u.Id == current.Id);
            if (owner.MemberId is not null) throw AppException.Conflict("duplicate", "You are already a member of the mess.");
            member.User = owner;
        }
        else
        {
            var username = await FreeUsernameAsync(request.Username!, null);
            member.User = new User { Username = username, FullName = member.FullName, Role = UserRole.Member };
            AuthService.SetPassword(hasher, member.User, request.Password!);
        }
        db.Members.Add(member);
        await db.SaveChangesAsync();
        recorder.Log(Module, LogAction.Created, member.Id, $"Member {member.FullName} added", after: ToDto(member));
        await recorder.NotifyEveryoneAsync(NotificationType.NewMember, "New member", $"{member.FullName} joined the mess on {member.JoiningDate:d MMM yyyy}.");
        return ToDto(member);
    });

    public Task<MemberDto> UpdateAsync(int id, UpdateMemberRequest request) => recorder.WriteAsync(async () =>
    {
        var member = await FindAsync(id);
        var before = ToDto(member);
        await files.EnsureExistsAsync(request.PhotoId);
        if (!member.IsActive && request.LeavingDate is null) throw AppException.Invalid("An inactive member needs a leaving date.");
        await EnsureMealsInsideAsync(id, request.JoiningDate, request.LeavingDate);

        member.FullName = request.FullName.Trim();
        member.Phone = request.Phone.Trim();
        member.Email = Clean(request.Email);
        member.Address = Clean(request.Address);
        member.PhotoId = request.PhotoId;
        member.JoiningDate = request.JoiningDate;
        member.LeavingDate = request.LeavingDate;
        if (member.User is { Role: UserRole.Member } user)
        {
            user.FullName = member.FullName;
            if (request.Username is not null) user.Username = await FreeUsernameAsync(request.Username, user.Id);
        }
        recorder.Log(Module, LogAction.Updated, id, $"Member {member.FullName} updated", before, ToDto(member), request.Reason);
        return ToDto(member);
    });

    public Task<MemberDto> DeactivateAsync(int id, DeactivateMemberRequest request) => recorder.WriteAsync(async () =>
    {
        var member = await FindAsync(id);
        var before = ToDto(member);
        var leaving = request.LeavingDate ?? member.LeavingDate ?? await mess.TodayAsync();
        if (leaving < member.JoiningDate) throw AppException.Invalid("The leaving date is before the joining date.");
        await EnsureMealsInsideAsync(id, member.JoiningDate, leaving);

        member.IsActive = false;
        member.LeavingDate = leaving;
        if (member.User is { Role: UserRole.Member } user)
        {
            user.IsActive = false;
            user.SecurityStamp = Guid.NewGuid();
        }
        recorder.Log(Module, LogAction.Updated, id, $"Member {member.FullName} deactivated", before, ToDto(member), request.Reason);
        return ToDto(member);
    });

    public Task<MemberDto> ActivateAsync(int id) => recorder.WriteAsync(async () =>
    {
        var member = await FindAsync(id);
        var before = ToDto(member);
        member.IsActive = true;
        member.LeavingDate = null;
        if (member.User is { } user) user.IsActive = true;
        recorder.Log(Module, LogAction.Updated, id, $"Member {member.FullName} activated", before, ToDto(member));
        return ToDto(member);
    });

    public Task ResetPasswordAsync(int id, ResetPasswordRequest request) => recorder.WriteAsync(async () =>
    {
        var member = await FindAsync(id);
        if (member.User is not { Role: UserRole.Member } user) throw AppException.Invalid("Change your own password from your account.");
        AuthService.SetPassword(hasher, user, request.NewPassword);
        recorder.Log(Module, LogAction.Updated, id, $"Password of {member.FullName} reset");
    });

    private async Task<Member> FindAsync(int id) =>
        await db.Members.Include(m => m.User).SingleOrDefaultAsync(m => m.Id == id) ?? throw AppException.NotFound("The member");

    private async Task<string> FreeUsernameAsync(string requested, int? userId)
    {
        var username = AuthService.Normalize(requested);
        if (await db.Users.AnyAsync(u => u.Username == username && u.Id != userId))
            throw AppException.Conflict("duplicate", "This username is already taken.");
        return username;
    }

    private async Task EnsureMealsInsideAsync(int id, DateOnly joining, DateOnly? leaving)
    {
        if (await db.Meals.AnyAsync(m => m.MemberId == id && m.Quantity > 0 && (m.Date < joining || m.Date > leaving)))
            throw AppException.Conflict("meals_outside", "This member has meals outside these dates. Correct the meals first.");
    }

    private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static MemberDto ToDto(Member m) => new(
        m.Id, m.FullName, m.Phone, m.Email, m.Address, m.PhotoId, m.JoiningDate, m.LeavingDate, m.IsActive,
        m.User?.Username, m.User?.Role == UserRole.Owner, m.User?.LastLoginAt);
}
