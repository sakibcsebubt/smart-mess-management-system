using System.Reflection;
using FluentValidation;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using SmartMess.Business.Common;
using SmartMess.Data.Entities;

namespace SmartMess.Business;

public static class DependencyInjection
{
    public static IServiceCollection AddBusiness(this IServiceCollection services)
    {
        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<IPasswordHasher<User>, PasswordHasher<User>>();
        services.AddScoped<MessContext>();
        services.AddScoped<Recorder>();
        services.AddValidatorsFromAssembly(Assembly.GetExecutingAssembly());

        // Every "*Service" class is one scoped business service.
        foreach (var type in Assembly.GetExecutingAssembly().GetTypes().Where(t => t is { IsClass: true, IsAbstract: false, IsPublic: true } && t.Name.EndsWith("Service")))
            services.AddScoped(type);
        return services;
    }
}
