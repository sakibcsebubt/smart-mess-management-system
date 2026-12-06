namespace SmartMess.Data.Entities;

public class ActivityLog
{
    public long Id { get; set; }
    public DateTimeOffset At { get; set; }
    public int? UserId { get; set; }
    public required string UserName { get; set; }
    public required string Module { get; set; }
    public LogAction Action { get; set; }
    public string? EntityId { get; set; }
    public required string Summary { get; set; }
    public string? OldValues { get; set; }
    public string? NewValues { get; set; }
    public string? Reason { get; set; }
}

public class Notification
{
    public long Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; } = null!;
    public NotificationType Type { get; set; }
    public required string Title { get; set; }
    public required string Body { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? ReadAt { get; set; }
}

public class SystemSettings
{
    public const int SingletonId = 1;

    public int Id { get; set; } = SingletonId;
    public string MessName { get; set; } = "My Mess";
    public string? MessAddress { get; set; }
    public string Currency { get; set; } = "BDT";
    public string TimeZone { get; set; } = "Asia/Dhaka";
    public int MonthStartDay { get; set; } = 1;
    public ShareRule RentShareRule { get; set; } = ShareRule.ByDays;
    public ShareRule KhalaShareRule { get; set; } = ShareRule.ByDays;
    public ShareRule UtilityShareRule { get; set; } = ShareRule.ByDays;
    public bool KhalaInMealRate { get; set; }
    public List<string> PaymentMethods { get; set; } = ["Cash", "bKash", "Nagad", "Bank"];
}

public class StoredFile
{
    public Guid Id { get; set; }
    public required string FileName { get; set; }
    public required string ContentType { get; set; }
    public long Size { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public int CreatedById { get; set; }
}
