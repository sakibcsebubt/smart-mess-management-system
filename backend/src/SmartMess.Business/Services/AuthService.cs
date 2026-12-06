using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using SmartMess.Business.Common;
using SmartMess.Business.Contracts;
using SmartMess.Data;
using SmartMess.Data.Entities;

namespace SmartMess.Business.Services;

public interface ITokenIssuer
{
    (string Token, DateTimeOffset ExpiresAt) Issue(User user);
}

public class AuthService(MessDbContext db, ITokenIssuer tokens, IPasswordHasher<User> hasher, TimeProvider time, ICurrentUser current)
{
    private const int MaxFailures = 5;
    private static readonly TimeSpan LockTime = TimeSpan.FromMinutes(5);
    private static readonly string DummyHash = new PasswordHasher<User>().HashPassword(null!, Guid.NewGuid().ToString());

    public async Task<LoginResponse> LoginAsync(LoginRequest request)
    {
        var username = Normalize(request.Username);
        var user = await db.Users.Include(u => u.Member).SingleOrDefaultAsync(u => u.Username == username);
        var now = time.GetUtcNow();

        if (user?.LockedUntil > now)
            throw new AppException(429, "locked", "Too many failed attempts. Try again in a few minutes.");

        // Hash even when the user is unknown, so the response time does not reveal usernames.
        var valid = hasher.VerifyHashedPassword(user!, user?.PasswordHash ?? DummyHash, request.Password) != PasswordVerificationResult.Failed;
        if (user is null || !valid)
        {
            if (user is not null)
            {
                // Atomic, so parallel guesses are all counted.
                await db.Users.Where(u => u.Id == user.Id).ExecuteUpdateAsync(s => s
                    .SetProperty(u => u.LockedUntil, u => u.FailedLogins + 1 >= MaxFailures ? now + LockTime : u.LockedUntil)
                    .SetProperty(u => u.FailedLogins, u => u.FailedLogins + 1 >= MaxFailures ? 0 : u.FailedLogins + 1));
            }
            throw new AppException(401, "bad_credentials", "The username or password is wrong.");
        }
        if (!user.IsActive) throw new AppException(403, "inactive", "This account is not active. Contact the mess owner.");

        user.FailedLogins = 0;
        user.LockedUntil = null;
        user.LastLoginAt = now;
        await db.SaveChangesAsync();
        return Respond(user);
    }

    public async Task<UserDto> MeAsync() =>
        ToDto(await db.Users.Include(u => u.Member).SingleAsync(u => u.Id == current.Id));

    /// <summary>Ends all other sessions and returns a new token for this one.</summary>
    public async Task<LoginResponse> ChangePasswordAsync(ChangePasswordRequest request)
    {
        var user = await db.Users.Include(u => u.Member).SingleAsync(u => u.Id == current.Id);
        if (hasher.VerifyHashedPassword(user, user.PasswordHash, request.CurrentPassword) == PasswordVerificationResult.Failed)
            throw AppException.Invalid("The current password is wrong.");
        SetPassword(hasher, user, request.NewPassword);
        await db.SaveChangesAsync();
        return Respond(user);
    }

    public Task<bool> IsSessionValidAsync(int userId, Guid stamp) =>
        db.Users.AnyAsync(u => u.Id == userId && u.SecurityStamp == stamp && u.IsActive);

    public static string Normalize(string username) => username.Trim().ToLowerInvariant();

    public static void SetPassword(IPasswordHasher<User> hasher, User user, string password)
    {
        user.PasswordHash = hasher.HashPassword(user, password);
        user.SecurityStamp = Guid.NewGuid();
        user.FailedLogins = 0;
        user.LockedUntil = null;
    }

    private LoginResponse Respond(User user)
    {
        var (token, expiresAt) = tokens.Issue(user);
        return new LoginResponse(token, expiresAt, ToDto(user));
    }

    private static UserDto ToDto(User u) => new(u.Id, u.Username, u.FullName, u.Role, u.MemberId, u.Member?.PhotoId);
}
