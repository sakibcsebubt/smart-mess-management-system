using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SmartMess.Business.Contracts;
using SmartMess.Data;

namespace SmartMess.Tests;

public class TestClock : TimeProvider
{
    // 10:00 in Dhaka.
    public DateTimeOffset Now { get; set; } = new(2026, 12, 6, 4, 0, 0, TimeSpan.Zero);
    public override DateTimeOffset GetUtcNow() => Now;
}

/// <summary>Runs the real API against a real SQL Server database that is dropped afterwards.</summary>
public sealed class ApiFixture : IAsyncDisposable
{
    public const string OwnerPassword = "owner-password";
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private readonly WebApplicationFactory<Program> _factory;
    private readonly string _files = Directory.CreateTempSubdirectory("smartmess").FullName;

    public TestClock Clock { get; } = new();
    public HttpClient Owner { get; private set; } = null!;

    private ApiFixture()
    {
        var server = Environment.GetEnvironmentVariable("TEST_SQL")
            ?? "Server=localhost\\SQLEXPRESS;Trusted_Connection=True;TrustServerCertificate=True";
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
        {
            host.UseSetting("ConnectionStrings:Default", $"{server};Database=smart_mess_test_{Guid.NewGuid():N}");
            host.UseSetting("Jwt:Secret", "test-only-secret-test-only-secret-test");
            host.UseSetting("Owner:Username", "owner");
            host.UseSetting("Owner:Password", OwnerPassword);
            host.UseSetting("Files:Path", _files);
            host.ConfigureTestServices(s => s.AddSingleton<TimeProvider>(Clock));
        });
    }

    public static async Task<ApiFixture> StartAsync()
    {
        var fixture = new ApiFixture();
        fixture.Owner = await fixture.SignInAsync("owner", OwnerPassword);
        return fixture;
    }

    public HttpClient Anonymous() => _factory.CreateClient();

    public async Task<HttpClient> SignInAsync(string username, string password)
    {
        var client = _factory.CreateClient();
        var login = await client.Send<LoginResponse>(HttpMethod.Post, "auth/login", new LoginRequest(username, password));
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", login.Token);
        return client;
    }

    public async ValueTask DisposeAsync()
    {
        await using (var scope = _factory.Services.CreateAsyncScope())
            await scope.ServiceProvider.GetRequiredService<MessDbContext>().Database.EnsureDeletedAsync();
        await _factory.DisposeAsync();
        Directory.Delete(_files, true);
    }
}

public static class HttpExtensions
{
    public static async Task<HttpResponseMessage> Raw(this HttpClient client, HttpMethod method, string path, object? body = null) =>
        await client.SendAsync(new HttpRequestMessage(method, "/api/" + path)
        {
            Content = body is null ? null : JsonContent.Create(body, body.GetType(), options: ApiFixture.Json),
        });

    public static async Task<T> Send<T>(this HttpClient client, HttpMethod method, string path, object? body = null)
    {
        var response = await client.Raw(method, path, body);
        var text = await response.Content.ReadAsStringAsync();
        Assert.True(response.IsSuccessStatusCode, $"{method} {path} returned {(int)response.StatusCode}: {text}");
        return text.Length == 0 ? default! : JsonSerializer.Deserialize<T>(text, ApiFixture.Json)!;
    }

    public static Task<T> Get<T>(this HttpClient client, string path) => client.Send<T>(HttpMethod.Get, path);
    public static Task<T> Post<T>(this HttpClient client, string path, object? body = null) => client.Send<T>(HttpMethod.Post, path, body);
    public static Task<T> Put<T>(this HttpClient client, string path, object body) => client.Send<T>(HttpMethod.Put, path, body);

    /// <summary>Expects a failure and returns its error code.</summary>
    public static async Task<string?> Fails(this HttpClient client, HttpStatusCode status, HttpMethod method, string path, object? body = null)
    {
        var response = await client.Raw(method, path, body);
        var text = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == status, $"{method} {path} returned {(int)response.StatusCode}, expected {(int)status}: {text}");
        if (text.Length == 0) return null;
        return JsonDocument.Parse(text).RootElement.TryGetProperty("code", out var code) ? code.GetString() : null;
    }
}
