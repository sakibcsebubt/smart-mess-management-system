namespace SmartMess.Business.Common;

/// <summary>An expected failure with a message that is safe to show to the user.</summary>
public class AppException(int status, string code, string message) : Exception(message)
{
    public int Status { get; } = status;
    public string Code { get; } = code;

    public static AppException NotFound(string what) => new(404, "not_found", $"{what} was not found.");
    public static AppException Invalid(string message) => new(400, "invalid", message);
    public static AppException Conflict(string code, string message) => new(409, code, message);
    public static AppException Forbidden() => new(403, "forbidden", "You do not have access to this.");
}
