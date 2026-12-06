using Microsoft.EntityFrameworkCore;
using SmartMess.Business.Calculation;
using SmartMess.Business.Common;
using SmartMess.Business.Contracts;
using SmartMess.Business.Reports;
using SmartMess.Data;
using SmartMess.Data.Entities;

namespace SmartMess.Business.Services;

public record ReportQuery(string? Month, DateOnly? From, DateOnly? To, int? MemberId);

[Flags]
public enum ReportFilters { None = 0, Month = 1, Dates = 2, Member = 4 }

public record ReportInfo(string Key, string Title, bool HasMonth, bool HasDates, bool HasMember);

/// <summary>Builds every report as one table, which is then shown, printed or exported.</summary>
public class ReportService(MessDbContext db, MessContext mess, SettlementService settlements)
{
    private static readonly (string Key, string Title, ReportFilters Filters)[] Catalog =
    [
        ("daily-meals", "Daily Meal Report", ReportFilters.Month | ReportFilters.Dates | ReportFilters.Member),
        ("monthly-meals", "Monthly Meal Report", ReportFilters.Month | ReportFilters.Member),
        ("daily-bazar", "Daily Bazar Report", ReportFilters.Month | ReportFilters.Dates | ReportFilters.Member),
        ("monthly-bazar", "Monthly Bazar Report", ReportFilters.Month),
        ("bazar-deposits", "Bazar Deposit Report", ReportFilters.Month | ReportFilters.Dates | ReportFilters.Member),
        ("bazar-balance", "Remaining Bazar Balance", ReportFilters.None),
        ("member-expenses", "Member-wise Expense Report", ReportFilters.Month | ReportFilters.Member),
        ("rent-history", "House Rent History", ReportFilters.None),
        ("khala-history", "Khala Salary History", ReportFilters.None),
        ("utility-history", "Utility Bill History", ReportFilters.None),
        ("payments", "Member Payment Report", ReportFilters.Month | ReportFilters.Dates | ReportFilters.Member),
        ("outstanding", "Outstanding Balance", ReportFilters.Month),
        ("settlement", "Monthly Settlement", ReportFilters.Month),
    ];

    public static IReadOnlyList<ReportInfo> List() => Catalog.Select(r => new ReportInfo(r.Key, r.Title,
        r.Filters.HasFlag(ReportFilters.Month), r.Filters.HasFlag(ReportFilters.Dates), r.Filters.HasFlag(ReportFilters.Member))).ToList();

    public async Task<ReportTable> BuildAsync(string key, ReportQuery query)
    {
        var (_, title, filters) = Catalog.FirstOrDefault(r => r.Key == key);
        if (title is null) throw AppException.NotFound("The report");
        if (query.From > query.To) throw AppException.Invalid("The start date is after the end date.");

        var period = await mess.ParsePeriodAsync(query.Month);
        var useDates = filters.HasFlag(ReportFilters.Dates) && (query.From is not null || query.To is not null);
        var (from, to) = useDates ? (query.From ?? DateOnly.MinValue, query.To ?? DateOnly.MaxValue) : await mess.RangeAsync(period);
        var subtitle = filters == ReportFilters.None ? "All months"
            : !useDates ? period.Label
            : $"{(query.From is { } f ? $"{f:d MMM yyyy}" : "Beginning")} to {(query.To is { } t ? $"{t:d MMM yyyy}" : "today")}";
        var member = filters.HasFlag(ReportFilters.Member) ? query.MemberId : null;
        if (member is { } id) subtitle += $", {await db.MemberNameAsync(id)}";

        var table = key switch
        {
            "daily-meals" => await DailyMealsAsync(from, to, member),
            "monthly-meals" => await MonthlyMealsAsync(from, to, member),
            "daily-bazar" => await DailyBazarAsync(from, to, member),
            "monthly-bazar" => await MonthlyBazarAsync(from, to),
            "bazar-deposits" => await DepositsAsync(from, to, member),
            "bazar-balance" => await FundHistoryAsync(),
            "rent-history" => await BillsAsync(BillKind.Rent),
            "khala-history" => await BillsAsync(BillKind.Khala),
            "utility-history" => await BillsAsync(BillKind.Utility),
            "payments" => await PaymentsAsync(from, to, member),
            "member-expenses" => MemberExpenses(await settlements.CalculateAsync(period), member),
            "outstanding" => Outstanding(await settlements.CalculateAsync(period)),
            _ => Settlement(await settlements.CalculateAsync(period)),
        };
        var settings = await mess.SettingsAsync();
        return table with { Title = title, Subtitle = subtitle, MessName = settings.MessName, Currency = settings.Currency };
    }

    public async Task<ReportTable> StatementAsync(string? month, int memberId)
    {
        var s = await settlements.GetStatementAsync(month, memberId);
        var m = s.Member;
        var rows = m.Charges.Select(c => new object?[] { c.Label, c.Basis, c.Total, c.Amount }).ToList();
        rows.Add(["Previous balance", m.PreviousBalance < 0 ? "Advance" : "Due", null, m.PreviousBalance]);
        rows.Add(["Total payable", "", null, m.TotalPayable]);
        foreach (var p in s.Payments)
            rows.Add([PaymentService.Name(p.Type), $"{p.Date:d MMM yyyy}, {p.PaymentMethod}", null, p.Type == PaymentType.Refund ? p.Amount : -p.Amount]);
        return new ReportTable([Text("Item"), Text("Details"), Cash("Bill total"), Cash("Your share")], rows,
            [m.Balance > 0 ? "Payable" : "Advance", "", null, Math.Abs(m.Balance)])
        {
            Title = $"Statement of {m.Name}",
            Subtitle = $"{s.MonthLabel}{(s.IsClosed ? "" : " (not final)")}, meal rate {s.MealRate:0.00}, bazar deposit this month {m.Deposited:#,0.##}",
            MessName = s.MessName,
            Currency = s.Currency,
        };
    }

    private static ReportColumn Text(string label) => new(label, ReportColumnType.Text);
    private static ReportColumn Date(string label) => new(label, ReportColumnType.Date);
    private static ReportColumn Cash(string label) => new(label, ReportColumnType.Money);
    private static ReportColumn Number(string label) => new(label, ReportColumnType.Number);

    private async Task<(List<MealType> Types, List<Meal> Meals)> LoadMealsAsync(DateOnly from, DateOnly to, int? member)
    {
        var meals = await db.Meals.AsNoTracking().Include(m => m.Member)
            .Where(m => m.Date >= from && m.Date <= to && m.Quantity > 0 && (member == null || m.MemberId == member)).ToListAsync();
        var types = await db.MealTypes.AsNoTracking().OrderBy(t => t.SortOrder).ThenBy(t => t.Id).ToListAsync();
        return (types.Where(t => t.IsActive || meals.Any(m => m.MealTypeId == t.Id)).ToList(), meals);
    }

    private static object?[] MealCells(IEnumerable<MealType> types, IReadOnlyCollection<Meal> meals) =>
        [.. types.Select(t => (object?)meals.Where(m => m.MealTypeId == t.Id).Sum(m => m.Quantity)), meals.Sum(m => m.Quantity)];

    private async Task<ReportTable> DailyMealsAsync(DateOnly from, DateOnly to, int? member)
    {
        var (types, meals) = await LoadMealsAsync(from, to, member);
        var rows = meals.GroupBy(m => (m.Date, m.Member.FullName, m.MemberId)).OrderBy(g => g.Key.Date).ThenBy(g => g.Key.FullName)
            .Select(g => (object?[])[g.Key.Date, g.Key.FullName, .. MealCells(types, g.ToList())]).ToList();
        return new ReportTable([Date("Date"), Text("Member"), .. types.Select(t => Number(t.Name)), Number("Total")], rows,
            ["Total", "", .. MealCells(types, meals)]);
    }

    private async Task<ReportTable> MonthlyMealsAsync(DateOnly from, DateOnly to, int? member)
    {
        var (types, meals) = await LoadMealsAsync(from, to, member);
        var rows = meals.GroupBy(m => (m.Member.FullName, m.MemberId)).OrderBy(g => g.Key.FullName)
            .Select(g => (object?[])[g.Key.FullName, .. MealCells(types, g.ToList())]).ToList();
        return new ReportTable([Text("Member"), .. types.Select(t => Number(t.Name)), Number("Total")], rows, ["Total", .. MealCells(types, meals)]);
    }

    private async Task<ReportTable> DailyBazarAsync(DateOnly from, DateOnly to, int? member)
    {
        var items = await db.BazarItems.AsNoTracking()
            .Where(i => i.Transaction.Date >= from && i.Transaction.Date <= to
                && (member == null || i.Transaction.PurchasedById == member || i.Transaction.PaidById == member))
            .OrderBy(i => i.Transaction.Date).ThenBy(i => i.Id)
            .Select(i => new { i.Transaction.Date, i.Name, Category = i.Category.Name, i.Quantity, i.Unit, i.UnitPrice, i.Total, Buyer = i.Transaction.PurchasedBy!.FullName, Payer = i.Transaction.PaidBy!.FullName })
            .ToListAsync();
        return new ReportTable(
            [Date("Date"), Text("Item"), Text("Category"), Number("Quantity"), Text("Unit"), Cash("Unit price"), Cash("Total"), Text("Purchased by"), Text("Paid by")],
            items.Select(i => new object?[] { i.Date, i.Name, i.Category, i.Quantity, i.Unit, i.UnitPrice, i.Total, i.Buyer, i.Payer ?? "Shared fund" }).ToList(),
            ["Total", "", "", null, "", null, items.Sum(i => i.Total), "", ""]);
    }

    private async Task<ReportTable> MonthlyBazarAsync(DateOnly from, DateOnly to)
    {
        var groups = await db.BazarItems.Where(i => i.Transaction.Date >= from && i.Transaction.Date <= to)
            .GroupBy(i => new { i.Category.Name, i.Category.IncludeInMealRate })
            .Select(g => new { g.Key.Name, g.Key.IncludeInMealRate, Count = g.Count(), Total = g.Sum(i => i.Total) })
            .OrderByDescending(g => g.Total).ToListAsync();
        return new ReportTable([Text("Category"), Text("In meal rate"), Number("Items"), Cash("Total")],
            groups.Select(g => new object?[] { g.Name, g.IncludeInMealRate ? "Yes" : "No", (decimal)g.Count, g.Total }).ToList(),
            ["Total", "", (decimal)groups.Sum(g => g.Count), groups.Sum(g => g.Total)]);
    }

    private async Task<ReportTable> DepositsAsync(DateOnly from, DateOnly to, int? member)
    {
        var rows = await db.BazarDeposits.AsNoTracking().Include(d => d.Member)
            .Where(d => d.Date >= from && d.Date <= to && (member == null || d.MemberId == member)).OrderBy(d => d.Date).ThenBy(d => d.Id).ToListAsync();
        static decimal Signed(BazarDeposit d) => d.Kind == DepositKind.Deposit ? d.Amount : -d.Amount;
        return new ReportTable([Date("Date"), Text("Member"), Text("Type"), Text("Method"), Text("Description"), Cash("Amount")],
            rows.Select(d => new object?[] { d.Date, d.Member.FullName, d.Kind.ToString(), d.PaymentMethod, d.Description, Signed(d) }).ToList(),
            ["Total", "", "", "", "", rows.Sum(Signed)]);
    }

    private async Task<ReportTable> PaymentsAsync(DateOnly from, DateOnly to, int? member)
    {
        var rows = await db.MemberPayments.AsNoTracking().Include(p => p.Member)
            .Where(p => p.Date >= from && p.Date <= to && (member == null || p.MemberId == member)).OrderBy(p => p.Date).ThenBy(p => p.Id).ToListAsync();
        return new ReportTable([Date("Date"), Text("Member"), Text("Type"), Text("Method"), Text("Description"), Cash("Amount")],
            rows.Select(p => new object?[] { p.Date, p.Member.FullName, PaymentService.Name(p.Type), p.PaymentMethod, p.Description, PaymentService.Effect(p) }).ToList(),
            ["Total", "", "", "", "", rows.Sum(PaymentService.Effect)]);
    }

    private async Task<ReportTable> FundHistoryAsync()
    {
        var months = await settlements.ListMonthsAsync();
        Period.TryParse(months[^1].Month, out var first);
        Period.TryParse(months[0].Month, out var last);
        var results = await settlements.CalculateManyAsync(first, last);
        return new ReportTable([Text("Month"), Cash("Opening"), Cash("Deposited"), Cash("Withdrawn"), Cash("Spent"), Cash("Remaining")],
            results.Select(r => new object?[] { r.PeriodLabel, r.Fund.Opening, r.Fund.Deposited, r.Fund.Withdrawn, r.Fund.Spent, r.Fund.Remaining }).ToList(),
            ["Total", null, results.Sum(r => r.Fund.Deposited), results.Sum(r => r.Fund.Withdrawn), results.Sum(r => r.Fund.Spent), results[^1].Fund.Remaining]);
    }

    private async Task<ReportTable> BillsAsync(BillKind kind)
    {
        var bills = await db.Bills.AsNoTracking().Include(b => b.Category).Include(b => b.Payouts)
            .Where(b => b.Kind == kind).OrderByDescending(b => b.Period).ThenBy(b => b.Date).ToListAsync();
        static decimal Paid(Bill b) => b.Payouts.Sum(p => p.Amount);
        var name = kind switch { BillKind.Rent => "Landlord", BillKind.Khala => "Khala", _ => "Category" };
        return new ReportTable([Text("Month"), Text(name), Text("Notes"), Cash("Total"), Cash("Paid"), Cash("Due")],
            bills.Select(b => new object?[] { new Period(b.Period).Label, kind == BillKind.Utility ? b.Category!.Name : b.Payee, b.Notes, b.Total, Paid(b), b.Total - Paid(b) }).ToList(),
            ["Total", "", "", bills.Sum(b => b.Total), bills.Sum(Paid), bills.Sum(b => b.Total - Paid(b))]);
    }

    private static ReportTable MemberExpenses(SettlementResult r, int? member)
    {
        var rows = r.Members.Where(m => member is null || m.MemberId == member).SelectMany(m => m.Charges.Select(c => (m.Name, Charge: c))).ToList();
        return new ReportTable([Text("Member"), Text("Expense"), Text("Basis"), Cash("Bill total"), Cash("Share")],
            rows.Select(x => new object?[] { x.Name, x.Charge.Label, x.Charge.Basis, x.Charge.Total, x.Charge.Amount }).ToList(),
            ["Total", "", "", null, rows.Sum(x => x.Charge.Amount)]);
    }

    private static ReportTable Outstanding(SettlementResult r)
    {
        var rows = r.Members.Where(m => m.Balance > 0).OrderByDescending(m => m.Balance).ToList();
        return new ReportTable([Text("Member"), Cash("Payable"), Cash("Paid"), Cash("Outstanding")],
            rows.Select(m => new object?[] { m.Name, m.TotalPayable, m.Payments, m.Balance }).ToList(),
            ["Total", rows.Sum(m => m.TotalPayable), rows.Sum(m => m.Payments), rows.Sum(m => m.Balance)]);
    }

    private static ReportTable Settlement(SettlementResult r) => new(
        [Text("Member"), Number("Meals"), Cash("Meal cost"), Cash("Rent"), Cash("Khala"), Cash("Utilities"), Cash("Other"), Cash("Previous"), Cash("Payable"), Cash("Paid"), Cash("Balance")],
        r.Members.Select(m => new object?[] { m.Name, m.Meals, m.MealCost, m.Rent, m.Khala, m.Utility, m.Other, m.PreviousBalance, m.TotalPayable, m.Payments, m.Balance }).ToList(),
        ["Total", r.TotalMeals, r.Totals.MealCost, r.Totals.Rent, r.Totals.Khala, r.Totals.Utility, r.Totals.Other, r.Totals.PreviousBalance,
            r.Members.Sum(m => m.TotalPayable), r.Totals.Payments, r.Members.Sum(m => m.Balance)]);
}
