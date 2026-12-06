using SmartMess.Business.Calculation;
using SmartMess.Data.Entities;

namespace SmartMess.Tests;

public class CalculationTests
{
    private static readonly Period December = Period.Of(2026, 12);
    private static readonly Dictionary<int, decimal> None = [];

    private static SettlementMemberInput Member(int id, decimal meals = 0, decimal previous = 0, decimal payments = 0, DateOnly? joining = null, DateOnly? leaving = null, decimal deposited = 0) =>
        new(id, $"Member {id}", joining ?? new DateOnly(2026, 1, 1), leaving, meals, previous, payments, deposited, 0, deposited);

    private static SettlementBillInput Bill(BillKind kind, decimal total, ShareRule rule = ShareRule.ByDays, CategoryGroup? group = null, bool inRate = false, Dictionary<int, decimal>? custom = null) =>
        new(1, kind, group, kind.ToString(), total, rule, inRate, custom ?? None);

    private static SettlementResult Run(SettlementMemberInput[] members, BazarCategoryTotal[]? bazar = null, SettlementBillInput[]? bills = null, bool khalaInRate = false) =>
        SettlementCalculator.Calculate(new SettlementInput(December, December.Start(1), December.End(1), members, bazar ?? [], bills ?? [], khalaInRate, new FundSummary(0, 0, 0, 0)));

    [Fact]
    public void Meal_rate_matches_the_documented_example()
    {
        var result = Run([Member(1, 45), Member(2, 455)], [new("Food", true, 20000)]);
        Assert.Equal(40, result.MealRate);
        Assert.Equal(1800, result.Members[0].MealCost);
    }

    [Fact]
    public void Meal_costs_add_up_when_the_rate_does_not_divide_evenly()
    {
        var result = Run([Member(1, 10.5m), Member(2, 7), Member(3, 13.5m)], [new("Food", true, 1000)]);
        Assert.Equal(1000, result.Members.Sum(m => m.MealCost));
    }

    [Theory]
    [InlineData(100, 3)]
    [InlineData(0.01, 7)]
    [InlineData(15000, 7)]
    [InlineData(99999.99, 11)]
    public void Split_always_adds_up(decimal total, int people)
    {
        var parts = Money.Split(total, Enumerable.Repeat(1m, people).ToArray());
        Assert.Equal(total, parts.Sum());
        Assert.True(parts.Max() - parts.Min() <= 0.01m);
    }

    [Fact]
    public void Rent_is_equal_when_everyone_stayed_all_month()
    {
        var result = Run([.. Enumerable.Range(1, 5).Select(i => Member(i))], bills: [Bill(BillKind.Rent, 15000)]);
        Assert.All(result.Members, m => Assert.Equal(3000, m.Rent));
    }

    [Fact]
    public void Rent_by_days_respects_joining_and_leaving()
    {
        var result = Run(
            [Member(1), Member(2, joining: new DateOnly(2026, 12, 17)), Member(3, leaving: new DateOnly(2026, 12, 1)), Member(4, leaving: new DateOnly(2026, 11, 30))],
            bills: [Bill(BillKind.Rent, 4700)]);
        Assert.Equal([31, 15, 1, 0], result.Members.Select(m => m.Days));
        Assert.Equal([3100, 1500, 100, 0], result.Members.Select(m => m.Rent));
    }

    [Fact]
    public void Equal_rule_ignores_days_but_skips_absent_members()
    {
        var result = Run([Member(1), Member(2, joining: new DateOnly(2026, 12, 31)), Member(3, joining: new DateOnly(2027, 1, 1))],
            bills: [Bill(BillKind.Khala, 3000, ShareRule.Equal)]);
        Assert.Equal([1500, 1500, 0], result.Members.Select(m => m.Khala));
    }

    [Fact]
    public void Expense_in_meal_rate_is_not_shared_twice()
    {
        var gas = Bill(BillKind.Utility, 500, group: CategoryGroup.Utility, inRate: true);
        var result = Run([Member(1, 10), Member(2, 10)], [new("Food", true, 1000)], [gas, Bill(BillKind.Khala, 600)], khalaInRate: true);
        Assert.Equal(2100, result.MealExpenseTotal);
        Assert.Equal(0, result.Totals.Utility);
        Assert.Equal(0, result.Totals.Khala);
        Assert.Equal(2100, result.Totals.Expenses);
        Assert.Equal(2100, result.Members.Sum(m => m.TotalPayable));
    }

    [Fact]
    public void Bazar_outside_meal_rate_is_shared_as_other()
    {
        var result = Run([Member(1, 10), Member(2, 30)], [new("Food", true, 400), new("Soap", false, 100)]);
        Assert.Equal(10, result.MealRate);
        Assert.Equal([50, 50], result.Members.Select(m => m.Other));
    }

    [Fact]
    public void Balance_uses_previous_balance_and_payments_but_never_deposits()
    {
        var result = Run([Member(1, previous: 250, payments: 1000, deposited: 5000), Member(2, previous: -100, payments: 3500)],
            bills: [Bill(BillKind.Rent, 6000)]);
        Assert.Equal(2250, result.Members[0].Balance);
        Assert.Equal(-600, result.Members[1].Balance);
        Assert.Equal(2250, result.Totals.Outstanding);
        Assert.Equal(600, result.Totals.Advance);
    }

    [Fact]
    public void Unshared_costs_are_reported()
    {
        Assert.Single(Run([Member(1)], [new("Food", true, 100)]).Problems);
        Assert.Single(Run([], bills: [Bill(BillKind.Rent, 100)]).Problems);
        Assert.Single(Run([Member(1)], bills: [Bill(BillKind.Rent, 100, ShareRule.Custom, custom: new() { [1] = 90 })]).Problems);
    }

    [Fact]
    public void Period_follows_the_month_start_day()
    {
        Assert.Equal("2026-11", Period.FromDate(new DateOnly(2026, 12, 4), 5).ToString());
        Assert.Equal("2026-12", Period.FromDate(new DateOnly(2026, 12, 5), 5).ToString());
        Assert.Equal("2025-12", Period.FromDate(new DateOnly(2026, 1, 4), 5).ToString());
        Assert.Equal(new DateOnly(2027, 1, 4), December.End(5));
        Assert.False(Period.TryParse("2026-13", out _));
    }
}
