using Microsoft.AspNetCore.Mvc;
using SmartMess.Api.Infrastructure;
using SmartMess.Business.Contracts;
using SmartMess.Business.Services;

namespace SmartMess.Api.Controllers;

[ApiController, Route("api/dashboard")]
public class DashboardController(DashboardService dashboard) : ControllerBase
{
    [HttpGet]
    public Task<OwnerDashboardDto> Get(string? month) => dashboard.GetOwnerAsync(month);

    [HttpGet("me"), MembersAllowed]
    public Task<MemberDashboardDto> Mine(string? month) => dashboard.GetMineAsync(month);
}

[ApiController, Route("api/activity")]
public class ActivityController(ActivityService activity) : ControllerBase
{
    [HttpGet]
    public Task<PageDto<ActivityDto>> List([FromQuery] ActivityQuery query) => activity.ListAsync(query);
}

[ApiController, Route("api/notifications")]
public class NotificationsController(NotificationService notifications) : ControllerBase
{
    [HttpGet, MembersAllowed]
    public Task<NotificationListDto> List() => notifications.ListAsync();

    [HttpPost("read"), MembersAllowed]
    public Task MarkAllRead() => notifications.MarkAllReadAsync();
}
