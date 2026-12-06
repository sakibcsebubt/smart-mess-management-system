using Microsoft.EntityFrameworkCore;
using SmartMess.Business.Common;
using SmartMess.Business.Contracts;
using SmartMess.Data;
using SmartMess.Data.Entities;

namespace SmartMess.Business.Services;

public class SettingsService(MessDbContext db, MessContext mess, Recorder recorder)
{
    private const string Module = "Settings";

    public async Task<SetupDto> GetAsync() => new(
        ToDto(await mess.SettingsAsync()),
        await db.ExpenseCategories.OrderBy(c => c.Id).Select(c => new CategoryDto(c.Id, c.Name, c.Group, c.IncludeInMealRate, c.IsActive)).ToListAsync(),
        await db.MealTypes.OrderBy(t => t.SortOrder).ThenBy(t => t.Id).Select(t => new MealTypeDto(t.Id, t.Name, t.SortOrder, t.IsActive)).ToListAsync(),
        await mess.TodayAsync(), (await mess.CurrentPeriodAsync()).ToString(), (await mess.LastClosedAsync())?.ToString());

    public async Task<SetupDto> UpdateAsync(SettingsDto request)
    {
        await recorder.WriteAsync(async () =>
        {
            var settings = await db.SystemSettings.SingleAsync();
            var before = ToDto(settings);
            if (request.MonthStartDay != settings.MonthStartDay && await mess.LastClosedAsync() is not null)
                throw AppException.Conflict("month_closed", "The month start day cannot change after a month has been closed.");

            settings.MessName = request.MessName.Trim();
            settings.MessAddress = request.MessAddress?.Trim();
            settings.Currency = request.Currency.ToUpperInvariant();
            settings.TimeZone = request.TimeZone;
            settings.MonthStartDay = request.MonthStartDay;
            settings.RentShareRule = request.RentShareRule;
            settings.KhalaShareRule = request.KhalaShareRule;
            settings.UtilityShareRule = request.UtilityShareRule;
            settings.KhalaInMealRate = request.KhalaInMealRate;
            settings.PaymentMethods = request.PaymentMethods.Select(p => p.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            recorder.Log(Module, LogAction.Updated, null, "Settings updated", before, ToDto(settings));
        });
        mess.ForgetSettings();
        return await GetAsync();
    }

    public Task<CategoryDto> SaveCategoryAsync(int? id, CategoryRequest request) => recorder.WriteAsync(async () =>
    {
        var name = request.Name.Trim();
        if (await db.ExpenseCategories.AnyAsync(c => c.Id != id && c.Group == request.Group && c.Name == name))
            throw AppException.Conflict("duplicate", "A category with this name already exists.");

        var category = id is null ? null : await db.ExpenseCategories.FindAsync(id) ?? throw AppException.NotFound("The category");
        var before = category is null ? null : ToDto(category);
        if (category is null) db.ExpenseCategories.Add(category = new ExpenseCategory { Name = name, Group = request.Group });
        else if (category.Group != request.Group) throw AppException.Invalid("The group of a category cannot change.");

        category.Name = name;
        category.IncludeInMealRate = request.IncludeInMealRate;
        category.IsActive = request.IsActive;
        await db.SaveChangesAsync();
        recorder.Log(Module, before is null ? LogAction.Created : LogAction.Updated, category.Id, $"Category {name} saved", before, ToDto(category));
        return ToDto(category);
    });

    public Task<MealTypeDto> SaveMealTypeAsync(int? id, MealTypeRequest request) => recorder.WriteAsync(async () =>
    {
        var name = request.Name.Trim();
        if (await db.MealTypes.AnyAsync(t => t.Id != id && t.Name == name))
            throw AppException.Conflict("duplicate", "A meal type with this name already exists.");
        if (!request.IsActive && !await db.MealTypes.AnyAsync(t => t.Id != id && t.IsActive))
            throw AppException.Invalid("At least one meal type must stay active.");

        var type = id is null ? null : await db.MealTypes.FindAsync(id) ?? throw AppException.NotFound("The meal type");
        var before = type is null ? null : ToDto(type);
        if (type is null) db.MealTypes.Add(type = new MealType { Name = name });
        type.Name = name;
        type.SortOrder = request.SortOrder;
        type.IsActive = request.IsActive;
        await db.SaveChangesAsync();
        recorder.Log(Module, before is null ? LogAction.Created : LogAction.Updated, type.Id, $"Meal type {name} saved", before, ToDto(type));
        return ToDto(type);
    });

    private static SettingsDto ToDto(SystemSettings s) => new(
        s.MessName, s.MessAddress, s.Currency, s.TimeZone, s.MonthStartDay,
        s.RentShareRule, s.KhalaShareRule, s.UtilityShareRule, s.KhalaInMealRate, s.PaymentMethods.ToList());

    private static CategoryDto ToDto(ExpenseCategory c) => new(c.Id, c.Name, c.Group, c.IncludeInMealRate, c.IsActive);
    private static MealTypeDto ToDto(MealType t) => new(t.Id, t.Name, t.SortOrder, t.IsActive);
}
