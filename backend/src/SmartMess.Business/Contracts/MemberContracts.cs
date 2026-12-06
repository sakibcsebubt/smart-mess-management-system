using FluentValidation;

namespace SmartMess.Business.Contracts;

public record MemberDto(
    int Id, string FullName, string Phone, string? Email, string? Address, Guid? PhotoId,
    DateOnly JoiningDate, DateOnly? LeavingDate, bool IsActive, string? Username, bool IsOwner, DateTimeOffset? LastLoginAt);

/// <param name="LinkToOwner">The signed-in owner also eats in the mess. No separate login is created.</param>
public record CreateMemberRequest(
    string FullName, string Phone, string? Email, string? Address, Guid? PhotoId, DateOnly JoiningDate,
    string? Username, string? Password, bool LinkToOwner = false);

public record UpdateMemberRequest(
    string FullName, string Phone, string? Email, string? Address, Guid? PhotoId,
    DateOnly JoiningDate, DateOnly? LeavingDate, string? Username, string? Reason);

public record DeactivateMemberRequest(DateOnly? LeavingDate, string? Reason);
public record ResetPasswordRequest(string NewPassword);

public class CreateMemberValidator : AbstractValidator<CreateMemberRequest>
{
    public CreateMemberValidator()
    {
        RuleFor(x => x.FullName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Phone).Phone();
        RuleFor(x => x.Email).EmailAddress().MaximumLength(200).When(x => !string.IsNullOrEmpty(x.Email));
        RuleFor(x => x.Address).MaximumLength(300);
        RuleFor(x => x.JoiningDate).SensibleDate();
        When(x => !x.LinkToOwner, () =>
        {
            RuleFor(x => x.Username!).Username();
            RuleFor(x => x.Password!).Password();
        });
    }
}

public class UpdateMemberValidator : AbstractValidator<UpdateMemberRequest>
{
    public UpdateMemberValidator()
    {
        RuleFor(x => x.FullName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Phone).Phone();
        RuleFor(x => x.Email).EmailAddress().MaximumLength(200).When(x => !string.IsNullOrEmpty(x.Email));
        RuleFor(x => x.Address).MaximumLength(300);
        RuleFor(x => x.JoiningDate).SensibleDate();
        RuleFor(x => x.LeavingDate).GreaterThanOrEqualTo(x => x.JoiningDate).WithMessage("The leaving date is before the joining date.");
        RuleFor(x => x.Username!).Username().When(x => x.Username is not null);
        RuleFor(x => x.Reason).MaximumLength(300);
    }
}

public class ResetPasswordValidator : AbstractValidator<ResetPasswordRequest>
{
    public ResetPasswordValidator() => RuleFor(x => x.NewPassword).Password();
}

internal static class MemberRules
{
    public static IRuleBuilderOptions<T, string> Phone<T>(this IRuleBuilder<T, string> rule) =>
        rule.NotEmpty().Matches(@"^\+?[0-9][0-9 \-]{5,18}$").WithMessage("Enter a valid phone number.");

    public static IRuleBuilderOptions<T, string> Username<T>(this IRuleBuilder<T, string> rule) =>
        rule.NotEmpty().Matches(@"^[A-Za-z0-9._\-]{3,50}$").WithMessage("Use 3 to 50 letters, digits, dots, dashes or underscores for the username.");
}
