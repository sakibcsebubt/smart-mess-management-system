using System.Net;
using System.Net.Http.Headers;
using SmartMess.Business.Contracts;
using SmartMess.Data.Entities;

namespace SmartMess.Tests;

public class AuthTests
{
    [Fact]
    public async Task Login_session_and_password_change()
    {
        await using var api = await ApiFixture.StartAsync();
        var me = await api.Owner.Get<UserDto>("auth/me");
        Assert.Equal(UserRole.Owner, me.Role);

        await api.Anonymous().Fails(HttpStatusCode.Unauthorized, HttpMethod.Get, "auth/me");

        var other = await api.SignInAsync("OWNER ", ApiFixture.OwnerPassword);
        var changed = await api.Owner.Post<LoginResponse>("auth/change-password", new ChangePasswordRequest(ApiFixture.OwnerPassword, "new-password-1"));
        await other.Fails(HttpStatusCode.Unauthorized, HttpMethod.Get, "auth/me");
        api.Owner.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", changed.Token);
        await api.Owner.Get<UserDto>("auth/me");
    }

    [Fact]
    public async Task Repeated_wrong_passwords_lock_the_account_for_a_while()
    {
        await using var api = await ApiFixture.StartAsync();
        var client = api.Anonymous();
        for (var i = 0; i < 5; i++)
            Assert.Equal("bad_credentials", await client.Fails(HttpStatusCode.Unauthorized, HttpMethod.Post, "auth/login", new LoginRequest("owner", "wrong")));
        Assert.Equal("locked", await client.Fails(HttpStatusCode.TooManyRequests, HttpMethod.Post, "auth/login", new LoginRequest("owner", ApiFixture.OwnerPassword)));

        api.Clock.Now = api.Clock.Now.AddMinutes(6);
        await api.SignInAsync("owner", ApiFixture.OwnerPassword);
    }
}
