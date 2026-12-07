using System.Net;
using System.Text;
using System.Text.Json.Nodes;
using FlowPilot.Api.Infrastructure;
using FlowPilot.Api.Infrastructure.Seed;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;

namespace FlowPilot.IntegrationTests;

/// <summary>Spec 0004 — Talepler API'si, gerçek PostgreSQL'e karşı.</summary>
[Trait("Category", "Integration")]
public sealed class RequestsApiTests(PostgresFixture postgres)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static readonly string[] RequestFields =
    [
        "id", "code", "projectId", "type", "title", "description", "requester", "priority", "status",
        "createdAt", "updatedAt", "dueDate", "details",
    ];

    // ---------------------------------------------------------------- okuma (AC-3, AC-4)

    [Fact]
    public async Task List_returns_seed_requests_ordered_by_code_with_frontend_fields()
    {
        await using var api = await StartAsync(seed: true);
        // Kod sırası ile kimlik/ekleme sırasının ayrıştığını görmek için kodu küçük, kimliği büyük bir talep.
        await api.InsertRawRequestAsync("zzz-first-by-code", "TLP-000");

        using var response = await api.Client.GetAsync("/api/requests", Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var list = JsonNode.Parse(await response.Content.ReadAsStringAsync(Token))!.AsArray();
        Assert.Equal(
            ["TLP-000", "TLP-001", "TLP-002", "TLP-003", "TLP-004", "TLP-005", "TLP-006"],
            list.Select(item => (string)item!["code"]!));

        var expected = SeedRequestsJson().Single(item => (string)item!["id"]! == "tlp-001")!;
        var first = list.Single(item => (string)item!["id"]! == "tlp-001")!;
        Assert.Equal(RequestFields.Order(), first.AsObject().Select(pair => pair.Key).Order());
        Assert.True(JsonNode.DeepEquals(expected, first), first.ToJsonString());

        // dueDate olmayan talepte alan hiç yazılmaz (frontend tipinde isteğe bağlı).
        var noDue = list.Single(item => (string)item!["id"]! == "tlp-004")!.AsObject();
        Assert.False(noDue.ContainsKey("dueDate"));
    }

    [Fact]
    public async Task List_returns_empty_array_when_there_are_no_requests()
    {
        await using var api = await StartAsync(seed: false);

        using var response = await api.Client.GetAsync("/api/requests", Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("[]", await response.Content.ReadAsStringAsync(Token));
    }

    [Fact]
    public async Task Get_by_known_id_returns_that_request()
    {
        await using var api = await StartAsync(seed: true);

        using var response = await api.Client.GetAsync("/api/requests/tlp-002", Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = JsonNode.Parse(await response.Content.ReadAsStringAsync(Token));
        var expected = SeedRequestsJson().Single(item => (string)item!["id"]! == "tlp-002");
        Assert.True(JsonNode.DeepEquals(expected, body), body!.ToJsonString());
    }

    [Fact]
    public async Task Get_by_unknown_id_returns_404_problem_details_without_internals()
    {
        await using var api = await StartAsync(seed: true);

        using var response = await api.Client.GetAsync("/api/requests/olmayan-talep", Token);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var text = await response.Content.ReadAsStringAsync(Token);
        Assert.Equal("Talep bulunamadı", (string?)JsonNode.Parse(text)!["title"]);
        AssertNoInternals(text);
        Assert.DoesNotContain("olmayan-talep", text);
    }

    // ---------------------------------------------------------------- yardımcılar

    private static void AssertNoInternals(string text)
    {
        foreach (var marker in new[] { "   at ", "Exception", "SELECT", "Npgsql", "FlowPilot.", "requests\"", "stack" })
        {
            Assert.DoesNotContain(marker, text, StringComparison.OrdinalIgnoreCase);
        }
    }

    private static JsonArray SeedRequestsJson()
    {
        using var stream = typeof(DevelopmentSeeder).Assembly
            .GetManifestResourceStream("FlowPilot.Api.Infrastructure.Seed.requests.json")!;
        return JsonNode.Parse(stream)!.AsArray();
    }

    private async Task<Api> StartAsync(bool seed, string environment = "Testing")
    {
        var database = await postgres.CreateDatabaseAsync();
        await using (var context = Api.CreateContext(database))
        {
            await context.Database.MigrateAsync(Token);
            if (seed)
            {
                await DevelopmentSeeder.SeedAsync(context, Token);
            }
        }

        // "Testing": açılışta migration/seed yok; veri testin kurduğu veridir. "Development" yalnızca
        // geliştirici hata sayfası davranışını sınamak için (R3) — açılışta seed de çalışır.
        var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
        {
            host.UseEnvironment(environment);
            host.UseSetting("ConnectionStrings:FlowPilot", database.ConnectionString);
        });
        return new Api(database, factory, factory.CreateClient());
    }

    private sealed class Api(TestDatabase database, WebApplicationFactory<Program> factory, HttpClient client) : IAsyncDisposable
    {
        public HttpClient Client { get; } = client;

        public static FlowPilotDbContext CreateContext(TestDatabase database) =>
            new(new DbContextOptionsBuilder<FlowPilotDbContext>().UseNpgsql(database.ConnectionString).Options);

        public FlowPilotDbContext Context() => CreateContext(database);

        public async Task InsertRawRequestAsync(string id, string code)
        {
            await using var context = Context();
            await context.Database.ExecuteSqlRawAsync(
                """
                INSERT INTO requests (id, code, project_id, type, title, description, requester, priority, status, created_at, updated_at, details)
                VALUES ({0}, {1}, 'prj-101', 'new', 'Ham talep başlığı', 'Ham talep açıklaması', '', 'Orta', 'Taslak',
                        '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z',
                        '{{"businessGoal":"","targetUsers":"","expectedBenefit":""}}'::jsonb)
                """,
                [id, code],
                Token);
        }

        public async Task<HttpResponseMessage> SendJsonAsync(HttpMethod method, string url, string json)
        {
            using var request = new HttpRequestMessage(method, url)
            {
                Content = new StringContent(json, Encoding.UTF8, "application/json"),
            };
            return await Client.SendAsync(request, Token);
        }

        public async ValueTask DisposeAsync()
        {
            Client.Dispose();
            await factory.DisposeAsync();
            await database.DisposeAsync();
        }
    }
}
