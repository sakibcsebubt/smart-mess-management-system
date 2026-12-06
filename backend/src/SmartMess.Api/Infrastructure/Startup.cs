using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using SmartMess.Business.Services;
using SmartMess.Data;
using SmartMess.Data.Entities;

namespace SmartMess.Api.Infrastructure;

public static class Startup
{
    /// <summary>Applies migrations and creates the owner account from configuration if there is none.</summary>
    public static async Task PrepareDatabaseAsync(this WebApplication app)
    {
        await using var scope = app.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<MessDbContext>();
        await db.Database.MigrateAsync();

        if (await db.Users.AnyAsync(u => u.Role == UserRole.Owner)) return;
        var password = app.Configuration["Owner:Password"];
        if (string.IsNullOrEmpty(password) || password.Length < 8)
        {
            app.Logger.LogWarning("There is no owner account. Set Owner:Username and Owner:Password (at least 8 characters) and restart.");
            return;
        }
        var owner = new User
        {
            Username = AuthService.Normalize(app.Configuration["Owner:Username"] ?? "owner"),
            FullName = app.Configuration["Owner:Name"] ?? "Mess Owner",
            Role = UserRole.Owner,
        };
        AuthService.SetPassword(scope.ServiceProvider.GetRequiredService<IPasswordHasher<User>>(), owner, password);
        db.Users.Add(owner);
        await db.SaveChangesAsync();
        app.Logger.LogInformation("Created the owner account {Username}", owner.Username);
    }
}
