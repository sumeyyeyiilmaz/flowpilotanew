using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace FlowPilot.IntegrationTests;

/// <summary>AC-1 — veritabanına erişilebiliyorken 200 "Healthy", erişilemiyorken 503 "Unhealthy".</summary>
[Trait("Category", "Integration")]
public sealed class HealthTests(PostgresFixture postgres)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Health_is_200_Healthy_when_database_is_reachable()
    {
        await using var database = await postgres.CreateDatabaseAsync();
        await using var factory = CreateFactory(database.ConnectionString);
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/health", Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Healthy", await response.Content.ReadAsStringAsync(Token));
    }

    [Fact]
    public async Task Health_is_503_Unhealthy_when_database_is_unreachable()
    {
        // Port 1'de PostgreSQL dinlemez: bağlantı hemen reddedilir.
        await using var factory = CreateFactory("Host=127.0.0.1;Port=1;Database=yok;Username=yok;Timeout=3");
        using var client = factory.CreateClient();

        using var response = await client.GetAsync("/health", Token);

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Equal("Unhealthy", await response.Content.ReadAsStringAsync(Token));
    }

    // "Testing" ortamı: açılışta migration yok, sağlık yalnızca bağlantıyı dener.
    private static WebApplicationFactory<Program> CreateFactory(string connectionString) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
        {
            host.UseEnvironment("Testing");
            host.UseSetting("ConnectionStrings:FlowPilot", connectionString);
        });
}
