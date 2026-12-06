using System.Net;
using SmartMess.Business.Contracts;
using SmartMess.Data.Entities;

namespace SmartMess.Tests;

public class AccountingTests
{
    private static readonly DateOnly Nov1 = new(2026, 11, 1);
    private static readonly DateOnly Nov10 = new(2026, 11, 10);
    private static readonly DateOnly Dec5 = new(2026, 12, 5);

    private static Task<MemberDto> AddMember(ApiFixture api, string name, DateOnly? joining = null) =>
        api.Owner.Post<MemberDto>("members", new CreateMemberRequest(name, "01700000000", null, null, null, joining ?? Nov1, name.ToLowerInvariant(), "member-password"));

    private static Task<MealDayDto> Meals(ApiFixture api, DateOnly date, params (int Member, decimal Lunch, decimal Dinner)[] rows) =>
        api.Owner.Put<MealDayDto>("meals/day", new SaveMealDayRequest(date,
            rows.SelectMany(r => new[] { new MealEntry(r.Member, 2, r.Lunch), new MealEntry(r.Member, 3, r.Dinner) }).ToList(), null));

    private static BazarRequest Food(DateOnly date, decimal price, int? buyer = null, int? payer = null, int category = 1) =>
        new(date, buyer, payer, "Cash", null, null, [new BazarItemRequest("Rice", category, 1, "KG", price)]);

    private static DepositRequest Deposit(int member, DateOnly date, decimal amount, DepositKind kind = DepositKind.Deposit) =>
        new(member, date, amount, "Cash", null, kind);

    private static PaymentRequest Payment(int member, DateOnly date, decimal amount, PaymentType type = PaymentType.RentPayment) =>
        new(member, date, type, amount, "Cash", type == PaymentType.Adjustment ? "Correction" : null);

    private static BillRequest Bill(BillKind kind, string month, decimal amount, ShareRule rule = ShareRule.ByDays, List<ShareRequest>? shares = null, int? category = null) =>
        new(kind, month, Nov10, null, category, kind == BillKind.Khala ? "Rahima" : null, amount, 0, rule, shares, null, null);

    [Fact]
    public async Task Whole_month_from_entry_to_closing_and_carry_forward()
    {
        await using var api = await ApiFixture.StartAsync();
        var a = await AddMember(api, "Sakib");
        var b = await AddMember(api, "Rahim");

        // Meals: 3 + 1 = 4 in total, with a half meal.
        var day = await Meals(api, Nov10, (a.Id, 1.5m, 1.5m), (b.Id, 0.5m, 0.5m));
        Assert.Equal(4, day.Total);
        await Meals(api, Nov10, (a.Id, 1.5m, 1.5m), (b.Id, 0.5m, 0.5m));
        Assert.Equal(4, (await api.Owner.Get<MealMonthDto>("meals/month?month=2026-11")).Total);

        // Fund: 3000 in, 1000 spent.
        await api.Owner.Post<DepositDto>("deposits", Deposit(a.Id, Nov10, 2000));
        await api.Owner.Post<DepositDto>("deposits", Deposit(b.Id, Nov10, 1000));
        var bazar = await api.Owner.Post<BazarDto>("bazar", Food(Nov10, 1000, buyer: b.Id, payer: a.Id));
        Assert.Equal((b.Id, a.Id), (bazar.PurchasedBy!.Id, bazar.PaidBy!.Id));

        await api.Owner.Post<BillDto>("bills", Bill(BillKind.Rent, "2026-11", 6000));
        await api.Owner.Post<BillDto>("bills", Bill(BillKind.Khala, "2026-11", 1000));
        await api.Owner.Post<BillDto>("bills", Bill(BillKind.Utility, "2026-11", 500, ShareRule.Custom, [new(a.Id, 400), new(b.Id, 100)], category: 9));
        await api.Owner.Post<PaymentDto>("payments", Payment(a.Id, Nov10, 1500));

        var november = (await api.Owner.Get<SettlementDto>("settlements/2026-11")).Result;
        Assert.Equal(250, november.MealRate);
        Assert.Equal(2000, november.Fund.Remaining);
        var sakib = november.Members.Single(m => m.MemberId == a.Id);
        Assert.Equal((750, 3000, 500, 400), (sakib.MealCost, sakib.Rent, sakib.Khala, sakib.Utility));
        Assert.Equal(4650 - 1500, sakib.Balance); // The 2000 deposit is not a payment.
        Assert.Equal(8500, november.Totals.Expenses);
        Assert.Equal(8500, november.Members.Sum(m => m.TotalPayable));

        // Explicit allocation covers the meal cost only, and does not touch the fund.
        var allocated = await api.Owner.Post<AllocateResult>("settlements/2026-11/allocate-deposits");
        Assert.Equal(1000, allocated.Total);
        Assert.Equal(0, (await api.Owner.Post<AllocateResult>("settlements/2026-11/allocate-deposits")).Total);
        november = (await api.Owner.Get<SettlementDto>("settlements/2026-11")).Result;
        Assert.Equal(2000, november.Fund.Remaining);
        Assert.Equal(november.Fund.Remaining, november.Members.Sum(m => m.DepositCredit));
        Assert.Equal(2400, november.Members.Single(m => m.MemberId == a.Id).Balance);

        // Close. November is now locked, also for its neighbours in time.
        var closed = await api.Owner.Post<SettlementDto>("settlements/2026-11/close");
        Assert.True(closed.IsClosed && closed.CanReopen);
        Assert.Equal("month_closed", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Post, "bazar", Food(Nov10, 50)));
        Assert.Equal("month_closed", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Post, "payments", Payment(a.Id, Nov1, 50)));
        Assert.Equal("month_closed", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Delete, $"bazar/{bazar.Id}?reason=x"));
        Assert.Equal("month_closed", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Put, $"bazar/{bazar.Id}", Food(Dec5, 50)));
        Assert.Equal("month_closed", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Post, "bills", Bill(BillKind.Utility, "2026-11", 70, category: 9)));
        Assert.Equal("month_closed", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Put, "meals/day", new SaveMealDayRequest(Nov10, [new(a.Id, 2, 5)], null)));

        // Balance and fund move on to December.
        await api.Owner.Post<PaymentDto>("payments", Payment(a.Id, Dec5, 3000));
        var december = (await api.Owner.Get<SettlementDto>("settlements/2026-12")).Result;
        Assert.Equal(2000, december.Fund.Opening);
        Assert.Equal((2400, -600), (december.Members.Single(m => m.MemberId == a.Id).PreviousBalance, december.Members.Single(m => m.MemberId == a.Id).Balance));

        // A later change of settings or dates leaves the closed month alone.
        await api.Owner.Put<CategoryDto>("settings/categories/1", new CategoryRequest("Rice & Grains", CategoryGroup.Bazar, false));
        Assert.Equal(250, (await api.Owner.Get<SettlementDto>("settlements/2026-11")).Result.MealRate);

        // Reopening needs a reason, and then the correction flows through.
        await api.Owner.Fails(HttpStatusCode.BadRequest, HttpMethod.Post, "settlements/2026-11/reopen", new ReopenRequest(" "));
        await api.Owner.Put<CategoryDto>("settings/categories/1", new CategoryRequest("Rice & Grains", CategoryGroup.Bazar, true));
        await api.Owner.Post<SettlementDto>("settlements/2026-11/reopen", new ReopenRequest("Missed a payment"));
        await api.Owner.Post<PaymentDto>("payments", Payment(a.Id, Nov10, 400, PaymentType.KhalaPayment));
        december = (await api.Owner.Get<SettlementDto>("settlements/2026-12")).Result;
        Assert.Equal(2000, december.Members.Single(m => m.MemberId == a.Id).PreviousBalance);
        Assert.True((await api.Owner.Post<SettlementDto>("settlements/2026-11/close")).IsClosed);
    }

    [Fact]
    public async Task Months_close_in_order_and_only_when_complete()
    {
        await using var api = await ApiFixture.StartAsync();
        var a = await AddMember(api, "Sakib", new DateOnly(2026, 10, 1));
        await Meals(api, new DateOnly(2026, 10, 3), (a.Id, 1, 1));
        await api.Owner.Post<BazarDto>("bazar", Food(Nov10, 100));

        Assert.Equal("cannot_close", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Post, "settlements/2026-12/close"));
        Assert.Equal("Close October 2026 first.", (await api.Owner.Get<SettlementDto>("settlements/2026-11")).CloseBlockedBy);
        await api.Owner.Post<SettlementDto>("settlements/2026-10/close");

        // November has food but no meals.
        Assert.Equal("cannot_close", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Post, "settlements/2026-11/close"));
        await Meals(api, Nov10, (a.Id, 1, 0));
        await api.Owner.Post<SettlementDto>("settlements/2026-11/close");
        Assert.Equal("later_month_closed", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Post, "settlements/2026-10/reopen", new ReopenRequest("x")));
    }

    [Fact]
    public async Task Deposit_credit_limits_withdrawals_allocations_and_corrections()
    {
        await using var api = await ApiFixture.StartAsync();
        var a = await AddMember(api, "Sakib");
        await Meals(api, Nov10, (a.Id, 1, 0));
        await api.Owner.Post<BazarDto>("bazar", Food(Nov10, 300));
        var deposit = await api.Owner.Post<DepositDto>("deposits", Deposit(a.Id, Nov10, 1000));

        Assert.Equal("over_allocated", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Post, "payments", Payment(a.Id, Nov10, 301, PaymentType.BazarAllocation)));
        await api.Owner.Post<PaymentDto>("payments", Payment(a.Id, Nov10, 300, PaymentType.BazarAllocation));
        Assert.Equal("not_enough_deposit", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Post, "deposits", Deposit(a.Id, Nov10, 701, DepositKind.Withdrawal)));
        await api.Owner.Post<DepositDto>("deposits", Deposit(a.Id, Nov10, 600, DepositKind.Withdrawal));
        Assert.Equal("not_enough_deposit", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Put, $"deposits/{deposit.Id}", Deposit(a.Id, Nov10, 800)));
        Assert.Equal("not_enough_deposit", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Delete, $"deposits/{deposit.Id}?reason=wrong"));

        var fund = await api.Owner.Get<FundDto>("deposits/fund?month=2026-11");
        Assert.Equal((1000, 600, 300, 100), (fund.Fund.Deposited, fund.Fund.Withdrawn, fund.Fund.Spent, fund.Fund.Remaining));
        Assert.Equal(100, fund.Members.Single().Credit);
    }

    [Fact]
    public async Task Duplicates_are_refused_until_confirmed_even_when_sent_at_the_same_time()
    {
        await using var api = await ApiFixture.StartAsync();
        var a = await AddMember(api, "Sakib");
        var attempts = await Task.WhenAll(Enumerable.Range(0, 4).Select(_ => api.Owner.Raw(HttpMethod.Post, "deposits", Deposit(a.Id, Nov10, 500))));
        Assert.Equal(1, attempts.Count(r => r.IsSuccessStatusCode));
        await api.Owner.Post<DepositDto>("deposits", Deposit(a.Id, Nov10, 500) with { ConfirmDuplicate = true });

        await api.Owner.Post<BillDto>("bills", Bill(BillKind.Khala, "2026-11", 3000));
        Assert.Equal("duplicate", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Post, "bills", Bill(BillKind.Khala, "2026-11", 3500)));
        await api.Owner.Post<BillDto>("bills", Bill(BillKind.Rent, "2026-11", 3000));
        Assert.Equal("duplicate", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Post, "bills", Bill(BillKind.Rent, "2026-11", 3500)));
        await api.Owner.Post<BillDto>("bills", Bill(BillKind.Utility, "2026-11", 800, category: 9));
        Assert.Equal("possible_duplicate", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Post, "bills", Bill(BillKind.Utility, "2026-11", 800, category: 9)));
    }

    [Fact]
    public async Task Khala_salary_keeps_history_and_supports_partial_payment_after_closing()
    {
        await using var api = await ApiFixture.StartAsync();
        await AddMember(api, "Sakib");
        var november = await api.Owner.Post<BillDto>("bills", Bill(BillKind.Khala, "2026-11", 3000));
        await api.Owner.Post<BillDto>("bills", Bill(BillKind.Khala, "2026-12", 3500));
        var paid = await api.Owner.Post<BillDto>($"bills/{november.Id}/payouts", new PayoutRequest(Nov10, 1000, "Cash", null));
        Assert.Equal((BillStatus.Partial, 2000), (paid.Status, paid.Due));
        await api.Owner.Post<SettlementDto>("settlements/2026-11/close");

        var december = await api.Owner.Get<BillListDto>("bills?kind=Khala&month=2026-12");
        Assert.Equal((3500, 2000), (december.Total, december.EarlierDue));
        Assert.Equal(3000, december.Earlier.Single().Total);

        await api.Owner.Fails(HttpStatusCode.BadRequest, HttpMethod.Post, $"bills/{november.Id}/payouts", new PayoutRequest(Dec5, 2001, "Cash", null));
        paid = await api.Owner.Post<BillDto>($"bills/{november.Id}/payouts", new PayoutRequest(Dec5, 2000, "bKash", null));
        Assert.Equal(BillStatus.Paid, paid.Status);
        Assert.Equal(0, (await api.Owner.Get<BillListDto>("bills?kind=Khala&month=2026-12")).EarlierDue);
    }

    [Fact]
    public async Task Leaving_member_is_charged_for_days_and_keeps_history()
    {
        await using var api = await ApiFixture.StartAsync();
        var a = await AddMember(api, "Sakib");
        var b = await AddMember(api, "Rahim");
        await Meals(api, Nov10, (b.Id, 1, 1));
        Assert.Equal("meals_outside", await api.Owner.Fails(HttpStatusCode.Conflict, HttpMethod.Post, $"members/{b.Id}/deactivate", new DeactivateMemberRequest(new DateOnly(2026, 11, 9), null)));
        await api.Owner.Post<MemberDto>($"members/{b.Id}/deactivate", new DeactivateMemberRequest(new DateOnly(2026, 11, 15), "Moved out"));

        var rent = await api.Owner.Post<BillDto>("bills", Bill(BillKind.Rent, "2026-11", 4500));
        Assert.Equal([1500, 3000], rent.Shares.OrderBy(s => s.Amount).Select(s => s.Amount));
        await api.Owner.Fails(HttpStatusCode.BadRequest, HttpMethod.Put, "meals/day", new SaveMealDayRequest(new DateOnly(2026, 11, 16), [new(b.Id, 2, 1)], null));
        Assert.Equal(1500, (await api.Owner.Get<SettlementDto>("settlements/2026-12")).Result.Members.Single(m => m.MemberId == b.Id).Balance);
        await api.Anonymous().Fails(HttpStatusCode.Forbidden, HttpMethod.Post, "auth/login", new LoginRequest("rahim", "member-password"));
    }

    [Fact]
    public async Task Refunds_and_adjustments_move_the_balance_the_right_way()
    {
        await using var api = await ApiFixture.StartAsync();
        var a = await AddMember(api, "Sakib");
        await api.Owner.Post<PaymentDto>("payments", Payment(a.Id, Nov10, 1000, PaymentType.MonthlyAdvance));
        await api.Owner.Post<PaymentDto>("payments", Payment(a.Id, Nov10, 300, PaymentType.Refund));
        await api.Owner.Post<PaymentDto>("payments", Payment(a.Id, Nov10, -50, PaymentType.Adjustment));
        Assert.Equal(-650, (await api.Owner.Get<SettlementDto>("settlements/2026-11")).Result.Members.Single().Balance);
        await api.Owner.Fails(HttpStatusCode.BadRequest, HttpMethod.Post, "payments", Payment(a.Id, Nov10, -50));
        await api.Owner.Fails(HttpStatusCode.BadRequest, HttpMethod.Post, "payments", Payment(a.Id, new DateOnly(2026, 12, 7), 50));
    }

    [Fact]
    public async Task Invalid_entries_are_refused()
    {
        await using var api = await ApiFixture.StartAsync();
        var a = await AddMember(api, "Sakib");
        await api.Owner.Fails(HttpStatusCode.BadRequest, HttpMethod.Put, "meals/day", new SaveMealDayRequest(Nov10, [new(a.Id, 2, 0.3m)], null));
        await api.Owner.Fails(HttpStatusCode.BadRequest, HttpMethod.Put, "meals/day", new SaveMealDayRequest(Nov10, [new(a.Id, 2, 1), new(a.Id, 2, 1)], null));
        await api.Owner.Fails(HttpStatusCode.BadRequest, HttpMethod.Post, "bills", Bill(BillKind.Rent, "2026-11", 100, ShareRule.Custom, [new(a.Id, 99)]));
        await api.Owner.Fails(HttpStatusCode.BadRequest, HttpMethod.Post, "bills", Bill(BillKind.Utility, "2026-11", 100, category: 1));
        await api.Owner.Fails(HttpStatusCode.BadRequest, HttpMethod.Post, "bazar", Food(Nov10, 100, category: 9));
        await api.Owner.Fails(HttpStatusCode.BadRequest, HttpMethod.Post, "deposits", Deposit(a.Id, Nov10, 0));
        await api.Owner.Fails(HttpStatusCode.BadRequest, HttpMethod.Get, "settlements/2026-13");
    }

    [Fact]
    public async Task Members_are_read_only_and_see_only_their_own_money()
    {
        await using var api = await ApiFixture.StartAsync();
        var a = await AddMember(api, "Sakib");
        var b = await AddMember(api, "Rahim");
        await Meals(api, Nov10, (a.Id, 1, 1), (b.Id, 1, 0));
        await api.Owner.Post<DepositDto>("deposits", Deposit(a.Id, Nov10, 100));
        await api.Owner.Post<DepositDto>("deposits", Deposit(b.Id, Nov10, 200));
        await api.Owner.Post<PaymentDto>("payments", Payment(b.Id, Nov10, 700));
        var member = await api.SignInAsync("sakib", "member-password");

        (HttpMethod, string, object?)[] forbidden =
        [
            (HttpMethod.Get, "members", null), (HttpMethod.Get, "meals/day", null), (HttpMethod.Get, "bills?kind=Rent", null),
            (HttpMethod.Get, "settlements/2026-11", null), (HttpMethod.Get, $"settlements/2026-11/members/{b.Id}", null),
            (HttpMethod.Get, $"deposits?memberId={b.Id}", null), (HttpMethod.Get, $"payments?memberId={b.Id}", null), (HttpMethod.Get, $"meals/month?memberId={b.Id}", null),
            (HttpMethod.Put, "meals/day", new SaveMealDayRequest(Nov10, [new(a.Id, 2, 0)], null)),
            (HttpMethod.Post, "bazar", Food(Nov10, 1)), (HttpMethod.Post, "deposits", Deposit(a.Id, Nov10, 1)), (HttpMethod.Post, "payments", Payment(a.Id, Nov10, 1)),
            (HttpMethod.Post, "bills", Bill(BillKind.Rent, "2026-11", 1)), (HttpMethod.Post, "settlements/2026-11/close", null), (HttpMethod.Post, "files", null),
            (HttpMethod.Post, $"members/{a.Id}/reset-password", new ResetPasswordRequest("another-password")),
        ];
        foreach (var (method, path, body) in forbidden) await member.Fails(HttpStatusCode.Forbidden, method, path, body);

        Assert.Equal(100, (await member.Get<DepositListDto>("deposits?month=2026-11")).Deposited);
        Assert.Empty((await member.Get<PaymentListDto>("payments?month=2026-11")).Payments);
        var meals = await member.Get<MealMonthDto>("meals/month?month=2026-11");
        Assert.Equal(3, meals.Total);
        Assert.All(meals.Entries, e => Assert.Equal(a.Id, e.MemberId));
        var fund = await member.Get<FundDto>("deposits/fund?month=2026-11");
        Assert.Equal(300, fund.Fund.Remaining);
        Assert.Equal(a.Id, fund.Members.Single().MemberId);
        Assert.Equal(2, (await member.Get<StatementDto>($"settlements/2026-11/members/{a.Id}")).Member.Meals);

        // A password reset ends the member's session.
        await api.Owner.Raw(HttpMethod.Post, $"members/{a.Id}/reset-password", new ResetPasswordRequest("another-password"));
        await member.Fails(HttpStatusCode.Unauthorized, HttpMethod.Get, "auth/me");
    }
}
