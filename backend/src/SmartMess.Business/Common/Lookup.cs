using Microsoft.EntityFrameworkCore;
using SmartMess.Data;

namespace SmartMess.Business.Common;

/// <summary>Small existence checks shared by the financial services.</summary>
public static class Lookup
{
    public static async Task<string> MemberNameAsync(this MessDbContext db, int id) =>
        await db.Members.Where(m => m.Id == id).Select(m => m.FullName).SingleOrDefaultAsync() ?? throw AppException.Invalid("The member was not found.");

    public static async Task<string> CheckMethodAsync(this MessContext mess, string method, string? unchanged = null) =>
        method == unchanged || (await mess.SettingsAsync()).PaymentMethods.Contains(method) ? method : throw AppException.Invalid("Unknown payment method.");

    public static void StopDuplicate(bool exists, string what)
    {
        if (exists) throw AppException.Conflict("possible_duplicate", $"The same {what} is already recorded. Save it again only if this is a second one.");
    }
}

public static class LedgerRange
{
    /// <summary>Explicit dates win over the month. Without either, the current month is used.</summary>
    public static async Task<(DateOnly From, DateOnly To)> RangeAsync(this MessContext mess, Contracts.LedgerQuery query) =>
        query.From is null && query.To is null
            ? await mess.RangeAsync(await mess.ParsePeriodAsync(query.Month))
            : (query.From ?? DateOnly.MinValue, query.To ?? DateOnly.MaxValue);
}
