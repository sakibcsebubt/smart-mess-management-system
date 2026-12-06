using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using SmartMess.Business.Common;
using SmartMess.Business.Services;
using SmartMess.Data.Entities;

namespace SmartMess.Api.Infrastructure;

/// <summary>Lets members use an endpoint. Everything without it is owner only.</summary>
public sealed class MembersAllowedAttribute() : AuthorizeAttribute(Auth.SignedInPolicy);

public class HttpCurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    private ClaimsPrincipal? Principal => accessor.HttpContext?.User;

    public int Id => int.Parse(Principal?.FindFirstValue(JwtRegisteredClaimNames.Sub) ?? throw new InvalidOperationException("No signed-in user."));
    public string Name => Principal?.FindFirstValue(JwtRegisteredClaimNames.Name) ?? "System";
    public bool IsOwner => Principal?.IsInRole(nameof(UserRole.Owner)) ?? false;
    public int? MemberId => int.TryParse(Principal?.FindFirstValue(Auth.MemberClaim), out var id) ? id : null;
}

public class JwtTokenIssuer(IConfiguration config, TimeProvider time) : ITokenIssuer
{
    public (string Token, DateTimeOffset ExpiresAt) Issue(User user)
    {
        var now = time.GetUtcNow();
        var expires = now.AddDays(config.GetValue("Jwt:Days", 30));
        var claims = new Dictionary<string, object>
        {
            [JwtRegisteredClaimNames.Sub] = user.Id.ToString(),
            [JwtRegisteredClaimNames.Name] = user.FullName,
            [Auth.RoleClaim] = user.Role.ToString(),
            [Auth.StampClaim] = user.SecurityStamp.ToString(),
        };
        if (user.MemberId is { } memberId) claims[Auth.MemberClaim] = memberId.ToString();
        var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Auth.Issuer,
            Audience = Auth.Issuer,
            Claims = claims,
            IssuedAt = now.UtcDateTime,
            NotBefore = now.UtcDateTime,
            Expires = expires.UtcDateTime,
            SigningCredentials = new SigningCredentials(Auth.Key(config), SecurityAlgorithms.HmacSha256),
        });
        return (token, expires);
    }
}

public static class Auth
{
    public const string Issuer = "smart-mess";
    public const string SignedInPolicy = "SignedIn";
    public const string RoleClaim = "role";
    public const string StampClaim = "stamp";
    public const string MemberClaim = "member";

    public static SymmetricSecurityKey Key(IConfiguration config)
    {
        var secret = config["Jwt:Secret"];
        if (string.IsNullOrEmpty(secret) || Encoding.UTF8.GetByteCount(secret) < 32)
            throw new InvalidOperationException("Set Jwt:Secret (Jwt__Secret) to a random value of at least 32 characters.");
        return new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
    }

    public static void AddMessAuth(this IServiceCollection services)
    {
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, HttpCurrentUser>();
        services.AddSingleton<ITokenIssuer, JwtTokenIssuer>();
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme).Configure<IConfiguration>((options, config) =>
        {
            options.MapInboundClaims = false;
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidIssuer = Issuer,
                ValidAudience = Issuer,
                IssuerSigningKey = Key(config),
                ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                RoleClaimType = RoleClaim,
                NameClaimType = JwtRegisteredClaimNames.Name,
                ClockSkew = TimeSpan.FromMinutes(1),
            };
            options.Events = new JwtBearerEvents
            {
                // Checked on every request, so a reset password or deactivated account takes effect at once.
                OnTokenValidated = async context =>
                {
                    var auth = context.HttpContext.RequestServices.GetRequiredService<AuthService>();
                    if (!int.TryParse(context.Principal!.FindFirstValue(JwtRegisteredClaimNames.Sub), out var id)
                        || !Guid.TryParse(context.Principal!.FindFirstValue(StampClaim), out var stamp)
                        || !await auth.IsSessionValidAsync(id, stamp))
                        context.Fail("The session has ended.");
                },
            };
        });
        services.AddAuthorizationBuilder()
            .AddPolicy(SignedInPolicy, p => p.RequireAuthenticatedUser())
            .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().RequireRole(nameof(UserRole.Owner)).Build());
    }
}
