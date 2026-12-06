using Microsoft.EntityFrameworkCore;
using SmartMess.Business.Common;
using SmartMess.Business.Contracts;
using SmartMess.Data;
using SmartMess.Data.Entities;

namespace SmartMess.Business.Services;

/// <summary>Reads the activity log. There is deliberately no way to change it.</summary>
public class ActivityService(MessDbContext db, MessContext mess)
{
    private const int PageSize = 30;

    public async Task<PageDto<ActivityDto>> ListAsync(ActivityQuery query)
    {
        var zone = TimeZoneInfo.FindSystemTimeZoneById((await mess.SettingsAsync()).TimeZone);
        DateTimeOffset StartOf(DateOnly date)
        {
            var local = date.ToDateTime(TimeOnly.MinValue);
            return new DateTimeOffset(local, zone.GetUtcOffset(local));
        }

        var rows = db.ActivityLogs.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(query.Module)) rows = rows.Where(l => l.Module == query.Module);
        if (query.Action is { } action) rows = rows.Where(l => l.Action == action);
        if (query.From is { } from) { var start = StartOf(from); rows = rows.Where(l => l.At >= start); }
        if (query.To is { } to && to < DateOnly.MaxValue) { var end = StartOf(to.AddDays(1)); rows = rows.Where(l => l.At < end); }
        if (!string.IsNullOrWhiteSpace(query.Search)) { var text = query.Search.Trim(); rows = rows.Where(l => l.Summary.Contains(text)); }

        var page = Math.Clamp(query.Page, 1, 100_000);
        var total = await rows.CountAsync();
        var items = await rows.OrderByDescending(l => l.Id).Skip((page - 1) * PageSize).Take(PageSize).ToListAsync();
        return new PageDto<ActivityDto>(items.Select(ToDto).ToList(), total, page, PageSize);
    }

    public async Task<List<ActivityDto>> RecentAsync(int count) =>
        (await db.ActivityLogs.AsNoTracking().OrderByDescending(l => l.Id).Take(count).ToListAsync()).Select(ToDto).ToList();

    private static ActivityDto ToDto(ActivityLog l) => new(l.Id, l.At, l.UserName, l.Module, l.Action, l.Summary, l.OldValues, l.NewValues, l.Reason);
}
