using FluentValidation;
using SmartMess.Business.Calculation;
using SmartMess.Data.Entities;

namespace SmartMess.Business.Contracts;

// Bazar deposits

public record DepositDto(int Id, int MemberId, string Member, DepositKind Kind, DateOnly Date, decimal Amount, string PaymentMethod, string? Description);
public record DepositListDto(decimal Deposited, decimal Withdrawn, IReadOnlyList<DepositDto> Deposits);

public record DepositRequest(
    int MemberId, DateOnly Date, decimal Amount, string PaymentMethod, string? Description,
    DepositKind Kind = DepositKind.Deposit, bool ConfirmDuplicate = false, string? Reason = null);

/// <param name="Credit">Deposits the member has not yet withdrawn or allocated to meals.</param>
public record MemberFundDto(int MemberId, string Name, decimal Deposited, decimal Allocated, decimal Credit);
public record FundDto(string Month, FundSummary Fund, IReadOnlyList<MemberFundDto> Members);

// Payments

public record PaymentDto(int Id, int MemberId, string Member, DateOnly Date, PaymentType Type, decimal Amount, string PaymentMethod, string? Description);

/// <param name="Total">Net effect on member balances. Refunds count as negative.</param>
public record PaymentListDto(decimal Total, IReadOnlyList<PaymentDto> Payments);

public record PaymentRequest(
    int MemberId, DateOnly Date, PaymentType Type, decimal Amount, string PaymentMethod, string? Description,
    bool ConfirmDuplicate = false, string? Reason = null);

public record LedgerQuery(string? Month, DateOnly? From, DateOnly? To, int? MemberId);

// Bills

public enum BillStatus { Unpaid, Partial, Paid }

public record BillShareDto(int MemberId, string Name, decimal Amount, string Basis);
public record PayoutDto(int Id, DateOnly Date, decimal Amount, string PaymentMethod, string? Notes);

public record BillDto(
    int Id, BillKind Kind, string Month, DateOnly Date, DateOnly? DueDate, int? CategoryId, string Label, string Payee,
    decimal BaseAmount, decimal AdditionalAmount, decimal Total, ShareRule ShareRule, string? Notes, Guid? ReceiptId,
    decimal Paid, decimal Due, BillStatus Status, bool InMealRate,
    IReadOnlyList<BillShareDto> Shares, IReadOnlyList<PayoutDto> Payouts);

/// <param name="Earlier">Bills of earlier months that are not fully paid.</param>
public record BillListDto(decimal Total, decimal Paid, decimal Due, decimal EarlierDue, IReadOnlyList<BillDto> Bills, IReadOnlyList<BillDto> Earlier);

public record ShareRequest(int MemberId, decimal Amount);

public record BillRequest(
    BillKind Kind, string Month, DateOnly Date, DateOnly? DueDate, int? CategoryId, string? Payee,
    decimal BaseAmount, decimal AdditionalAmount, ShareRule ShareRule, IReadOnlyList<ShareRequest>? Shares,
    string? Notes, Guid? ReceiptId, bool ConfirmDuplicate = false, string? Reason = null);

public record PayoutRequest(DateOnly Date, decimal Amount, string PaymentMethod, string? Notes);

// Settlement

public record SettlementDto(
    SettlementResult Result, bool IsClosed, DateTimeOffset? ClosedAt, bool CanClose, string? CloseBlockedBy, bool CanReopen);

public record StatementDto(
    string MessName, string Currency, bool IsClosed, string Month, string MonthLabel, DateOnly Start, DateOnly End,
    decimal MealRate, decimal MealExpenseTotal, decimal TotalMeals, MemberSettlement Member,
    IReadOnlyList<PaymentDto> Payments, IReadOnlyList<DepositDto> Deposits);

public record MonthDto(string Month, string Label, bool IsClosed, DateTimeOffset? ClosedAt);
public record ReopenRequest(string Reason);
public record AllocateResult(int Members, decimal Total);

// Validators

public class DepositValidator : AbstractValidator<DepositRequest>
{
    public DepositValidator()
    {
        RuleFor(x => x.Date).SensibleDate();
        RuleFor(x => x.Amount).Amount();
        RuleFor(x => x.Kind).IsInEnum();
        RuleFor(x => x.PaymentMethod).NotEmpty().MaximumLength(30);
        RuleFor(x => x.Description).MaximumLength(300);
        RuleFor(x => x.Reason).MaximumLength(300);
    }
}

public class PaymentValidator : AbstractValidator<PaymentRequest>
{
    public PaymentValidator()
    {
        RuleFor(x => x.Date).SensibleDate();
        RuleFor(x => x.Type).IsInEnum();
        RuleFor(x => x.PaymentMethod).NotEmpty().MaximumLength(30);
        RuleFor(x => x.Description).MaximumLength(300);
        RuleFor(x => x.Reason).MaximumLength(300);
        When(x => x.Type == PaymentType.Adjustment, () =>
        {
            RuleFor(x => x.Amount).NotEqual(0).InclusiveBetween(-100_000_000, 100_000_000)
                .Must(v => decimal.Round(v, 2) == v).WithMessage("Use at most two decimal places.");
            RuleFor(x => x.Description).NotEmpty().WithMessage("Describe what the adjustment is for.");
        }).Otherwise(() => RuleFor(x => x.Amount).Amount());
    }
}

public class BillValidator : AbstractValidator<BillRequest>
{
    public BillValidator()
    {
        RuleFor(x => x.Kind).IsInEnum();
        RuleFor(x => x.ShareRule).IsInEnum();
        RuleFor(x => x.Month).NotEmpty();
        RuleFor(x => x.Date).SensibleDate();
        RuleFor(x => x.BaseAmount).Amount();
        RuleFor(x => x.AdditionalAmount).InclusiveBetween(0, 100_000_000)
            .Must(v => decimal.Round(v, 2) == v).WithMessage("Use at most two decimal places.");
        RuleFor(x => x.AdditionalAmount).Equal(0).WithMessage("Additional charges are only for rent.").When(x => x.Kind != BillKind.Rent);
        RuleFor(x => x.CategoryId).NotNull().WithMessage("Choose a category.").When(x => x.Kind == BillKind.Utility);
        RuleFor(x => x.Payee).NotEmpty().WithMessage("Enter the Khala's name.").When(x => x.Kind == BillKind.Khala);
        RuleFor(x => x.Payee).MaximumLength(100);
        RuleFor(x => x.Notes).MaximumLength(300);
        RuleFor(x => x.Reason).MaximumLength(300);
        When(x => x.ShareRule == ShareRule.Custom, () =>
        {
            RuleFor(x => x.Shares).NotEmpty().WithMessage("Enter each member's share.");
            RuleForEach(x => x.Shares).ChildRules(s => s.RuleFor(x => x.Amount).GreaterThanOrEqualTo(0)
                .Must(v => decimal.Round(v, 2) == v).WithMessage("Use at most two decimal places."));
            When(x => x.Shares is not null, () =>
            {
                RuleFor(x => x.Shares!).Must(s => s.DistinctBy(x => x.MemberId).Count() == s.Count).WithMessage("A member appears twice.");
                RuleFor(x => x.Shares!).Must((x, s) => s.Sum(i => i.Amount) == x.BaseAmount + x.AdditionalAmount)
                    .WithMessage("The shares must add up to the total.");
            });
        });
    }
}

public class PayoutValidator : AbstractValidator<PayoutRequest>
{
    public PayoutValidator()
    {
        RuleFor(x => x.Date).SensibleDate();
        RuleFor(x => x.Amount).Amount();
        RuleFor(x => x.PaymentMethod).NotEmpty().MaximumLength(30);
        RuleFor(x => x.Notes).MaximumLength(300);
    }
}
