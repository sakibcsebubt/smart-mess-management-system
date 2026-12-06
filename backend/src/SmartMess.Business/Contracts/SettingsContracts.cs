using FluentValidation;
using SmartMess.Data.Entities;

namespace SmartMess.Business.Contracts;

public record SettingsDto(
    string MessName, string? MessAddress, string Currency, string TimeZone, int MonthStartDay,
    ShareRule RentShareRule, ShareRule KhalaShareRule, ShareRule UtilityShareRule, bool KhalaInMealRate,
    IReadOnlyList<string> PaymentMethods);

/// <summary>Settings plus the lists every form needs.</summary>
public record SetupDto(
    SettingsDto Settings, IReadOnlyList<CategoryDto> Categories, IReadOnlyList<MealTypeDto> MealTypes,
    DateOnly Today, string CurrentMonth, string? LastClosedMonth);

public record CategoryDto(int Id, string Name, CategoryGroup Group, bool IncludeInMealRate, bool IsActive);
public record CategoryRequest(string Name, CategoryGroup Group, bool IncludeInMealRate, bool IsActive = true);
public record MealTypeDto(int Id, string Name, int SortOrder, bool IsActive);
public record MealTypeRequest(string Name, int SortOrder, bool IsActive = true);

public class SettingsValidator : AbstractValidator<SettingsDto>
{
    public SettingsValidator()
    {
        RuleFor(x => x.MessName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.MessAddress).MaximumLength(300);
        RuleFor(x => x.Currency).NotEmpty().Length(3);
        RuleFor(x => x.TimeZone).NotEmpty().Must(z => TimeZoneInfo.TryFindSystemTimeZoneById(z ?? "", out _)).WithMessage("Unknown time zone.");
        RuleFor(x => x.MonthStartDay).InclusiveBetween(1, 28);
        RuleFor(x => x.RentShareRule).IsInEnum().NotEqual(ShareRule.Custom);
        RuleFor(x => x.KhalaShareRule).IsInEnum().NotEqual(ShareRule.Custom);
        RuleFor(x => x.UtilityShareRule).IsInEnum().NotEqual(ShareRule.Custom);
        RuleFor(x => x.PaymentMethods).NotEmpty().Must(p => p is null || p.Count <= 20).WithMessage("Use at most 20 payment methods.");
        RuleForEach(x => x.PaymentMethods).NotEmpty().MaximumLength(30);
    }
}

public class CategoryValidator : AbstractValidator<CategoryRequest>
{
    public CategoryValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(60);
        RuleFor(x => x.Group).IsInEnum();
    }
}

public class MealTypeValidator : AbstractValidator<MealTypeRequest>
{
    public MealTypeValidator() => RuleFor(x => x.Name).NotEmpty().MaximumLength(50);
}
