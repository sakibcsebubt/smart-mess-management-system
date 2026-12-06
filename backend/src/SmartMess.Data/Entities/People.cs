namespace SmartMess.Data.Entities;

public class User
{
    public int Id { get; set; }
    public required string Username { get; set; }
    public required string FullName { get; set; }
    public string PasswordHash { get; set; } = "";
    public UserRole Role { get; set; }
    public bool IsActive { get; set; } = true;

    /// <summary>Changes on password reset or deactivation, which ends existing sessions.</summary>
    public Guid SecurityStamp { get; set; } = Guid.NewGuid();
    public int FailedLogins { get; set; }
    public DateTimeOffset? LockedUntil { get; set; }
    public DateTimeOffset? LastLoginAt { get; set; }
    public int? MemberId { get; set; }
    public Member? Member { get; set; }
}

public class Member
{
    public int Id { get; set; }
    public required string FullName { get; set; }
    public required string Phone { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public Guid? PhotoId { get; set; }
    public StoredFile? Photo { get; set; }
    public DateOnly JoiningDate { get; set; }

    /// <summary>Last day in the mess, inclusive.</summary>
    public DateOnly? LeavingDate { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; }
    public User? User { get; set; }
}
