using Microsoft.EntityFrameworkCore;
using SmartMess.Business.Common;
using SmartMess.Business.Contracts;
using SmartMess.Data;

namespace SmartMess.Business.Services;

public class NotificationService(MessDbContext db, ICurrentUser user, TimeProvider time)
{
    public async Task<NotificationListDto> ListAsync()
    {
        var mine = db.Notifications.Where(n => n.UserId == user.Id);
        return new NotificationListDto(
            await mine.CountAsync(n => n.ReadAt == null),
            await mine.OrderByDescending(n => n.Id).Take(50)
                .Select(n => new NotificationDto(n.Id, n.Type, n.Title, n.Body, n.CreatedAt, n.ReadAt != null)).ToListAsync());
    }

    public Task MarkAllReadAsync() =>
        db.Notifications.Where(n => n.UserId == user.Id && n.ReadAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(n => n.ReadAt, time.GetUtcNow()));
}
