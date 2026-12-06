using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using ClosedXML.Excel;
using SmartMess.Business.Contracts;
using SmartMess.Business.Services;
using SmartMess.Data.Entities;

namespace SmartMess.Tests;

public class OverviewTests
{
    private static readonly DateOnly Today = new(2026, 12, 6);

    [Fact]
    public async Task Dashboards_reports_logs_and_notifications()
    {
        await using var api = await ApiFixture.StartAsync();
        var a = await api.Owner.Post<MemberDto>("members", new CreateMemberRequest("সাকিব হাসান", "01700000000", null, null, null, new DateOnly(2026, 11, 1), "sakib", "member-password"));
        var b = await api.Owner.Post<MemberDto>("members", new CreateMemberRequest("=1+1", "01700000001", null, null, null, new DateOnly(2026, 11, 1), "rahim", "member-password"));
        await api.Owner.Put<MealDayDto>("meals/day", new SaveMealDayRequest(Today, [new(a.Id, 1, 0.5m), new(a.Id, 2, 1), new(b.Id, 2, 1)], null));
        await api.Owner.Put<MealDayDto>("meals/day", new SaveMealDayRequest(Today, [new(a.Id, 1, 1)], "Forgot half"));
        await api.Owner.Post<DepositDto>("deposits", new DepositRequest(a.Id, Today, 1000, "Cash", null));
        await api.Owner.Post<BazarDto>("bazar", new BazarRequest(Today, a.Id, null, "Cash", null, null, [new("Rice", 1, 2.5m, "KG", 100), new("Egg", 5, 1, "Dozen", 50)]));
        await api.Owner.Post<PaymentDto>("payments", new PaymentRequest(b.Id, Today, PaymentType.RentPayment, 500, "bKash", null));
        var rent = new BillRequest(BillKind.Rent, "2026-12", Today, null, null, null, 4000, 100, ShareRule.ByDays, null, null, null);
        var bill = await api.Owner.Post<BillDto>("bills", rent);
        await api.Owner.Put<BillDto>($"bills/{bill.Id}", rent with { BaseAmount = 5000, Reason = "Rent increased" });

        var owner = await api.Owner.Get<OwnerDashboardDto>("dashboard");
        Assert.Equal((2, 3, 3, 100, 700), (owner.ActiveMembers, owner.TodayMeals, owner.MonthMeals, owner.MealRate, owner.Fund.Remaining));
        Assert.Equal((5100, 5400, 500), (owner.Rent, owner.TotalExpenses, owner.Payments));
        Assert.Equal((1500, 5400), (owner.Trend[^1].Income, owner.Trend[^1].Expense));

        var member = await api.SignInAsync("sakib", "member-password");
        var mine = await member.Get<MemberDashboardDto>("dashboard/me");
        Assert.Equal((2, 2750), (mine.TodayMeals, mine.Statement.Member.Balance));
        await member.Fails(HttpStatusCode.Forbidden, HttpMethod.Get, "dashboard");
        await member.Fails(HttpStatusCode.Forbidden, HttpMethod.Get, "activity");
        await member.Fails(HttpStatusCode.Forbidden, HttpMethod.Get, "reports/settlement");
        await member.Fails(HttpStatusCode.Forbidden, HttpMethod.Get, $"reports/statement/2026-12/{b.Id}");

        // Every report works in every format.
        foreach (var report in await api.Owner.Get<List<ReportInfo>>("reports"))
        {
            var json = await api.Owner.Get<JsonElement>($"reports/{report.Key}?month=2026-12");
            var columns = json.GetProperty("columns").GetArrayLength();
            Assert.All(json.GetProperty("rows").EnumerateArray(), r => Assert.Equal(columns, r.GetArrayLength()));
            Assert.Equal(columns, json.GetProperty("totals").GetArrayLength());
            var pdf = await api.Owner.GetByteArrayAsync($"/api/reports/{report.Key}?month=2026-12&format=pdf");
            Assert.Equal("%PDF"u8.ToArray(), pdf[..4]);
            using var book = new XLWorkbook(new MemoryStream(await api.Owner.GetByteArrayAsync($"/api/reports/{report.Key}?month=2026-12&format=xlsx")));
            Assert.DoesNotContain(book.Worksheet(1).CellsUsed(), c => c.HasFormula);
        }
        var statement = await member.GetByteArrayAsync($"/api/reports/statement/2026-12/{a.Id}");
        Assert.Equal("%PDF"u8.ToArray(), statement[..4]);
        if (Environment.GetEnvironmentVariable("SAMPLES") is { Length: > 0 } folder)
        {
            Directory.CreateDirectory(folder);
            await File.WriteAllBytesAsync(Path.Combine(folder, "statement.pdf"), statement);
            await File.WriteAllBytesAsync(Path.Combine(folder, "settlement.pdf"), await api.Owner.GetByteArrayAsync("/api/reports/settlement?month=2026-12&format=pdf"));
        }

        // The log keeps old and new values and the reason.
        var log = await api.Owner.Get<PageDto<ActivityDto>>("activity?action=Updated");
        var rentChange = log.Items.Single(l => l.Module == "House Rent");
        Assert.Equal("Rent increased", rentChange.Reason);
        Assert.Contains("4100", rentChange.OldValues);
        Assert.Contains("5100", rentChange.NewValues);
        Assert.Contains("\"quantity\":0.5", log.Items.Single(l => l.Module == "Meals").OldValues);
        Assert.DoesNotContain("password", JsonSerializer.Serialize(await api.Owner.Get<PageDto<ActivityDto>>("activity")), StringComparison.OrdinalIgnoreCase);

        var inbox = await member.Get<NotificationListDto>("notifications");
        Assert.Contains(inbox.Items, n => n.Type == NotificationType.ExpenseUpdated);
        Assert.Contains(inbox.Items, n => n.Type == NotificationType.Payment);
        await member.Raw(HttpMethod.Post, "notifications/read");
        Assert.Equal(0, (await member.Get<NotificationListDto>("notifications")).Unread);
    }

    [Fact]
    public async Task Files_are_checked_by_content()
    {
        await using var api = await ApiFixture.StartAsync();
        async Task<HttpResponseMessage> Upload(byte[] bytes, string name, string type)
        {
            var part = new ByteArrayContent(bytes);
            part.Headers.ContentType = new MediaTypeHeaderValue(type);
            return await api.Owner.PostAsync("/api/files", new MultipartFormDataContent { { part, "file", name } });
        }

        Assert.Equal(HttpStatusCode.BadRequest, (await Upload("<script>"u8.ToArray(), "receipt.png", "image/png")).StatusCode);
        var saved = await Upload([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3], "../../receipt.png", "text/html");
        var file = JsonSerializer.Deserialize<FileDto>(await saved.Content.ReadAsStringAsync(), ApiFixture.Json)!;
        Assert.Equal("receipt.png", file.FileName);
        var read = await api.Owner.GetAsync($"/api/files/{file.Id}");
        Assert.Equal("image/png", read.Content.Headers.ContentType!.MediaType);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Anonymous().GetAsync($"/api/files/{file.Id}")).StatusCode);
    }
}
