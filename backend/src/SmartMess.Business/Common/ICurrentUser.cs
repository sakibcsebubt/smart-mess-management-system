namespace SmartMess.Business.Common;

public interface ICurrentUser
{
    int Id { get; }
    string Name { get; }
    bool IsOwner { get; }
    int? MemberId { get; }
}

public static class CurrentUserExtensions
{
    /// <summary>Owners may ask for anyone (or everyone). Members always get themselves.</summary>
    public static int? ScopeMember(this ICurrentUser user, int? requested)
    {
        if (user.IsOwner) return requested;
        if (user.MemberId is not { } own || (requested is not null && requested != own)) throw AppException.Forbidden();
        return own;
    }
}
