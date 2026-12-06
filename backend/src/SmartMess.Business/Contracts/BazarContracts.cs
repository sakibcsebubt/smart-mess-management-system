using FluentValidation;

namespace SmartMess.Business.Contracts;

public record BazarItemDto(string Name, int CategoryId, string Category, decimal Quantity, string Unit, decimal UnitPrice, decimal Total);

public record BazarDto(
    int Id, DateOnly Date, PersonDto? PurchasedBy, PersonDto? PaidBy, string PaymentMethod, string? Notes, Guid? ReceiptId,
    decimal Total, IReadOnlyList<BazarItemDto> Items);

public record BazarListDto(decimal Total, IReadOnlyList<BazarDto> Transactions, IReadOnlyList<NamedAmount> ByCategory, IReadOnlyList<NamedAmount> ByPayer);
public record NamedAmount(string Name, decimal Amount);

public record BazarQuery(string? Month, DateOnly? From, DateOnly? To, int? CategoryId, int? MemberId, string? Search);

public record BazarItemRequest(string Name, int CategoryId, decimal Quantity, string Unit, decimal UnitPrice);

/// <param name="PaidById">Member whose deposit was used. Null means the shared fund.</param>
public record BazarRequest(
    DateOnly Date, int? PurchasedById, int? PaidById, string PaymentMethod, string? Notes, Guid? ReceiptId,
    IReadOnlyList<BazarItemRequest> Items, bool ConfirmDuplicate = false, string? Reason = null);

public class BazarValidator : AbstractValidator<BazarRequest>
{
    public BazarValidator()
    {
        RuleFor(x => x.Date).SensibleDate();
        RuleFor(x => x.PaymentMethod).NotEmpty().MaximumLength(30);
        RuleFor(x => x.Notes).MaximumLength(300);
        RuleFor(x => x.Reason).MaximumLength(300);
        RuleFor(x => x.Items).NotEmpty().WithMessage("Add at least one item.").Must(i => i is null || i.Count <= 100).WithMessage("Use at most 100 items.");
        RuleForEach(x => x.Items).ChildRules(i =>
        {
            i.RuleFor(x => x.Name).NotEmpty().MaximumLength(100);
            i.RuleFor(x => x.Quantity).GreaterThan(0).LessThanOrEqualTo(100_000)
                .Must(q => decimal.Round(q, 3) == q).WithMessage("Use at most three decimal places for the quantity.");
            i.RuleFor(x => x.Unit).NotEmpty().MaximumLength(20);
            i.RuleFor(x => x.UnitPrice).Amount();
        });
    }
}
