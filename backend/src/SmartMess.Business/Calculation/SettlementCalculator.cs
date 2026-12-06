using System.Globalization;
using SmartMess.Data.Entities;

namespace SmartMess.Business.Calculation;

/// <summary>Turns one month of records into member balances. Pure: no database, no clock.</summary>
public static class SettlementCalculator
{
    public static SettlementResult Calculate(SettlementInput input)
    {
        var problems = new List<string>();
        var members = input.Members;
        var days = members.Select(m => DaysStayed(m.Joining, m.Leaving, input.Start, input.End)).ToArray();
        var charges = members.Select(_ => new List<ChargeLine>()).ToArray();
        var periodDays = input.End.DayNumber - input.Start.DayNumber + 1;

        // 1. Expenses covered by the meal rate. Anything here is not shared again below.
        bool InPool(SettlementBillInput b) => b.Kind switch
        {
            BillKind.Khala => input.KhalaInMealRate,
            BillKind.Utility => b.CategoryInMealRate,
            _ => false,
        };
        var pool = input.Bazar.Where(b => b.InMealRate).Select(b => new PoolLine(b.Category, b.Total))
            .Concat(input.Bills.Where(InPool).Select(b => new PoolLine(b.Label, b.Total)))
            .ToList();
        var poolTotal = pool.Sum(p => p.Amount);
        var totalMeals = members.Sum(m => m.Meals);
        var exactRate = totalMeals > 0 ? poolTotal / totalMeals : 0;
        if (poolTotal > 0 && totalMeals == 0)
            problems.Add("There are meal expenses but no meals, so the meal cost cannot be shared.");

        var mealCosts = Money.Split(poolTotal, members.Select(m => m.Meals).ToArray());
        for (var i = 0; i < members.Count; i++)
            if (members[i].Meals > 0)
                charges[i].Add(new ChargeLine(null, ChargeKind.Meal, "Meals", poolTotal, mealCosts[i],
                    $"{Num(members[i].Meals)} of {Num(totalMeals)} meals"));

        // 2. Bills shared between members.
        foreach (var bill in input.Bills.Where(b => !InPool(b)))
        {
            var kind = bill.Kind switch
            {
                BillKind.Rent => ChargeKind.Rent,
                BillKind.Khala => ChargeKind.Khala,
                _ => bill.Group == CategoryGroup.Utility ? ChargeKind.Utility : ChargeKind.Other,
            };
            Share(bill.Id, kind, bill.Label, bill.Total, bill.Rule, bill.CustomShares);
        }

        // 3. Bazar items outside the meal rate still have to be paid by someone.
        foreach (var category in input.Bazar.Where(b => !b.InMealRate && b.Total > 0))
            Share(null, ChargeKind.Other, $"Bazar: {category.Category}", category.Total, ShareRule.ByDays, null);

        void Share(int? billId, ChargeKind kind, string label, decimal total, ShareRule rule, IReadOnlyDictionary<int, decimal>? custom)
        {
            var amounts = rule switch
            {
                ShareRule.Custom => members.Select(m => custom!.GetValueOrDefault(m.Id)).ToArray(),
                ShareRule.Equal => Money.Split(total, days.Select(d => d > 0 ? 1m : 0m).ToArray()),
                _ => Money.Split(total, days.Select(d => (decimal)d).ToArray()),
            };
            if (amounts.Sum() != total)
                problems.Add($"{label} ({Num(total)}) is not fully shared between members.");
            var sharing = days.Count(d => d > 0);
            for (var i = 0; i < members.Count; i++)
            {
                if (amounts[i] == 0) continue;
                var basis = rule switch
                {
                    ShareRule.Custom => "Custom share",
                    ShareRule.Equal => $"Equal between {sharing}",
                    _ => $"{days[i]} of {periodDays} days",
                };
                charges[i].Add(new ChargeLine(billId, kind, label, total, amounts[i], basis));
            }
        }

        // 4. Balances.
        var results = members.Select((m, i) =>
        {
            decimal Sum(ChargeKind kind) => charges[i].Where(x => x.Kind == kind).Sum(x => x.Amount);
            var payable = charges[i].Sum(x => x.Amount) + m.PreviousBalance;
            return new MemberSettlement(
                m.Id, m.Name, days[i], m.Meals,
                Sum(ChargeKind.Meal), Sum(ChargeKind.Rent), Sum(ChargeKind.Khala), Sum(ChargeKind.Utility), Sum(ChargeKind.Other),
                m.PreviousBalance, payable, m.Payments, payable - m.Payments,
                m.Deposited, m.Allocated, m.DepositCredit, charges[i]);
        }).ToList();

        foreach (var member in results.Where(r => r.Allocated > r.MealCost))
            problems.Add($"{member.Name} has {Num(member.Allocated)} allocated from deposits but a meal cost of only {Num(member.MealCost)}.");

        var expenses = input.Bazar.Sum(b => b.Total) + input.Bills.Sum(b => b.Total);
        var totals = new SettlementTotals(
            results.Sum(r => r.MealCost), results.Sum(r => r.Rent), results.Sum(r => r.Khala),
            results.Sum(r => r.Utility), results.Sum(r => r.Other), expenses,
            results.Sum(r => r.PreviousBalance), results.Sum(r => r.Payments),
            results.Where(r => r.Balance > 0).Sum(r => r.Balance),
            -results.Where(r => r.Balance < 0).Sum(r => r.Balance));

        return new SettlementResult(
            input.Period.ToString(), input.Period.Label, input.Start, input.End,
            pool, poolTotal, totalMeals, Math.Round(exactRate, 4), input.Fund, totals, results, problems);
    }

    public static int DaysStayed(DateOnly joining, DateOnly? leaving, DateOnly start, DateOnly end)
    {
        var from = joining > start ? joining : start;
        var to = leaving is { } l && l < end ? l : end;
        return Math.Max(0, to.DayNumber - from.DayNumber + 1);
    }

    private static string Num(decimal value) => value.ToString("0.##", CultureInfo.InvariantCulture);
}
