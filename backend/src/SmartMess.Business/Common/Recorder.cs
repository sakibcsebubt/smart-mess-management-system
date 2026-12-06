using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using SmartMess.Data;
using SmartMess.Data.Entities;

namespace SmartMess.Business.Common;

/// <summary>Runs writes in one serialized transaction together with their log entries and notifications.</summary>
public class Recorder(MessDbContext db, ICurrentUser user, TimeProvider time)
{
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    /// <summary>
    /// The lock makes check-then-write safe: two identical requests cannot both pass the duplicate
    /// check, and nothing can be added to a month while it is being closed.
    /// </summary>
    public async Task<T> WriteAsync<T>(Func<Task<T>> work)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        await db.Database.ExecuteSqlRawAsync(
            "DECLARE @r int; EXEC @r = sp_getapplock @Resource = 'mess-write', @LockMode = 'Exclusive', @LockTimeout = 15000; IF @r < 0 THROW 50001, 'Another change is still running.', 1;");
        var result = await work();
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return result;
    }

    public Task WriteAsync(Func<Task> work) => WriteAsync(async () => { await work(); return true; });

    public void Log(string module, LogAction action, object? id, string summary, object? before = null, object? after = null, string? reason = null) =>
        db.ActivityLogs.Add(new ActivityLog
        {
            At = time.GetUtcNow(),
            UserId = user.Id,
            UserName = user.Name,
            Module = module,
            Action = action,
            EntityId = id?.ToString(),
            Summary = summary.Length > 300 ? summary[..297] + "..." : summary,
            OldValues = before is null ? null : JsonSerializer.Serialize(before, Json),
            NewValues = after is null ? null : JsonSerializer.Serialize(after, Json),
            Reason = string.IsNullOrWhiteSpace(reason) ? null : reason.Trim(),
        });

    public void Notify(int userId, NotificationType type, string title, string body) =>
        db.Notifications.Add(new Notification { UserId = userId, Type = type, Title = title, Body = body, CreatedAt = time.GetUtcNow() });

    public async Task NotifyMemberAsync(int memberId, NotificationType type, string title, string body)
    {
        var userId = await db.Users.Where(u => u.MemberId == memberId && u.IsActive).Select(u => (int?)u.Id).FirstOrDefaultAsync();
        if (userId is { } id) Notify(id, type, title, body);
    }

    public async Task NotifyEveryoneAsync(NotificationType type, string title, string body)
    {
        foreach (var id in await db.Users.Where(u => u.IsActive).Select(u => u.Id).ToListAsync())
            Notify(id, type, title, body);
    }

    public static string RequireReason(string? reason) =>
        string.IsNullOrWhiteSpace(reason) ? throw AppException.Invalid("Please give a reason.")
        : reason.Trim().Length > 300 ? throw AppException.Invalid("The reason is too long.")
        : reason.Trim();
}
