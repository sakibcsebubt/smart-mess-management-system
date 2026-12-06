using SmartMess.Data.Entities;

namespace SmartMess.Business.Calculation;

// Input

public record SettlementInput(
    Period Period,
    DateOnly Start,
    DateOnly End,
    IReadOnlyList<SettlementMemberInput> Members,
    IReadOnlyList<BazarCategoryTotal> Bazar,
    IReadOnlyList<SettlementBillInput> Bills,
    bool KhalaInMealRate,
    FundSummary Fund);

/// <param name="Payments">Net effect of payments: refunds are already subtracted.</param>
public record SettlementMemberInput(
    int Id, string Name, DateOnly Joining, DateOnly? Leaving,
    decimal Meals, decimal PreviousBalance, decimal Payments, decimal Deposited);

public record BazarCategoryTotal(string Category, bool InMealRate, decimal Total);

public record SettlementBillInput(
    int Id, BillKind Kind, CategoryGroup? Group, string Label, decimal Total, ShareRule Rule,
    bool CategoryInMealRate, IReadOnlyDictionary<int, decimal> CustomShares);

// Result. Stored as the snapshot of a closed month, so only add fields, never rename them.

public record FundSummary(decimal Opening, decimal Deposited, decimal Withdrawn, decimal Spent)
{
    public decimal Remaining => Opening + Deposited - Withdrawn - Spent;
}

public enum ChargeKind { Meal, Rent, Khala, Utility, Other }

public record PoolLine(string Label, decimal Amount);

public record ChargeLine(ChargeKind Kind, string Label, decimal Total, decimal Amount, string Basis);

public record MemberSettlement(
    int MemberId, string Name, int Days, decimal Meals,
    decimal MealCost, decimal Rent, decimal Khala, decimal Utility, decimal Other,
    decimal PreviousBalance, decimal TotalPayable, decimal Payments, decimal Balance,
    decimal Deposited, IReadOnlyList<ChargeLine> Charges);

public record SettlementTotals(
    decimal MealCost, decimal Rent, decimal Khala, decimal Utility, decimal Other, decimal Expenses,
    decimal PreviousBalance, decimal Payments, decimal Outstanding, decimal Advance);

public record SettlementResult(
    string Period, string PeriodLabel, DateOnly Start, DateOnly End,
    IReadOnlyList<PoolLine> MealExpenses, decimal MealExpenseTotal, decimal TotalMeals, decimal MealRate,
    FundSummary Fund, SettlementTotals Totals,
    IReadOnlyList<MemberSettlement> Members, IReadOnlyList<string> Problems);
