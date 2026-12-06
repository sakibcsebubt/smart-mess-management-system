using FluentValidation;

namespace SmartMess.Business.Contracts;

public record MealEntry(int MemberId, int MealTypeId, decimal Quantity);

/// <param name="Previous">Entries of the day before, for the copy button.</param>
public record MealDayDto(
    DateOnly Date, bool IsSaved, bool IsLocked, IReadOnlyList<MealTypeDto> MealTypes,
    IReadOnlyList<PersonDto> Members, IReadOnlyList<MealEntry> Entries, IReadOnlyList<MealEntry> Previous, decimal Total);

public record PersonDto(int Id, string Name);
public record SaveMealDayRequest(DateOnly Date, IReadOnlyList<MealEntry> Entries, string? Reason);

public record MealMonthDto(
    string Month, DateOnly Start, DateOnly End, decimal Total, IReadOnlyList<MealTypeDto> MealTypes,
    IReadOnlyList<MemberMealTotal> Members, IReadOnlyList<DayMealTotal> Days, IReadOnlyList<DatedMealEntry> Entries);

public record MemberMealTotal(int MemberId, string Name, decimal Total);
public record DayMealTotal(DateOnly Date, decimal Total);
public record DatedMealEntry(DateOnly Date, int MemberId, int MealTypeId, decimal Quantity);

public class SaveMealDayValidator : AbstractValidator<SaveMealDayRequest>
{
    public SaveMealDayValidator()
    {
        RuleFor(x => x.Date).SensibleDate();
        RuleFor(x => x.Reason).MaximumLength(300);
        RuleFor(x => x.Entries).NotNull();
        RuleForEach(x => x.Entries).ChildRules(e => e.RuleFor(x => x.Quantity)
            .InclusiveBetween(0, 20)
            .Must(q => q * 2 == decimal.Truncate(q * 2)).WithMessage("Meals can be entered in steps of 0.5."));
        RuleFor(x => x.Entries)
            .Must(e => e.DistinctBy(x => (x.MemberId, x.MealTypeId)).Count() == e.Count).When(x => x.Entries is not null)
            .WithMessage("The same meal was entered twice.");
    }
}
