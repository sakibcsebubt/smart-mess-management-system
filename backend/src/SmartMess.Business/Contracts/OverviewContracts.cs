using SmartMess.Business.Calculation;
using SmartMess.Data.Entities;

namespace SmartMess.Business.Contracts;

public record ActivityDto(
    long Id, DateTimeOffset At, string UserName, string Module, LogAction Action, string Summary,
    string? OldValues, string? NewValues, string? Reason);
public record ActivityQuery(string? Module, LogAction? Action, DateOnly? From, DateOnly? To, string? Search, int Page = 1);
public record PageDto<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize);

public record NotificationDto(long Id, NotificationType Type, string Title, string Body, DateTimeOffset CreatedAt, bool IsRead);
public record NotificationListDto(int Unread, IReadOnlyList<NotificationDto> Items);

public record RecentBazarDto(int Id, DateOnly Date, string Items, string? PurchasedBy, decimal Total);
public record BalanceDto(int MemberId, string Name, decimal Payable, decimal Paid, decimal Balance);

/// <param name="Income">Cash received: deposits and payments, less withdrawals and refunds.</param>
public record TrendDto(string Month, string Label, decimal Income, decimal Expense);

public record OwnerDashboardDto(
    string Month, string MonthLabel, int ActiveMembers, decimal TodayMeals, IReadOnlyList<NamedAmount> TodayByType,
    decimal MonthMeals, FundSummary Fund, decimal MealRate, decimal Rent, decimal Khala, decimal Utilities,
    decimal TotalExpenses, decimal Payments, decimal Outstanding,
    IReadOnlyList<NamedAmount> MealsByMember, IReadOnlyList<NamedAmount> DepositsByMember, IReadOnlyList<NamedAmount> ExpenseBreakdown,
    IReadOnlyList<BalanceDto> Balances, IReadOnlyList<TrendDto> Trend,
    IReadOnlyList<RecentBazarDto> RecentBazar, IReadOnlyList<ActivityDto> RecentActivity);

public record MemberDashboardDto(
    StatementDto Statement, FundSummary Fund, decimal TodayMeals, IReadOnlyList<DayMealTotal> DailyMeals, IReadOnlyList<RecentBazarDto> RecentBazar);
