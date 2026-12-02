using System.Net;
using System.Text.Json.Nodes;
using FlowPilot.Api.Infrastructure;
using FlowPilot.Api.Infrastructure.Seed;
using FlowPilot.Api.Modules.Projects;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;

namespace FlowPilot.IntegrationTests;

/// <summary>AC-4…AC-7 — salt okunur Projeler API'si, gerçek PostgreSQL'e karşı.</summary>
[Trait("Category", "Integration")]
public sealed class ProjectsApiTests(PostgresFixture postgres)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static readonly string[] ProjectFields =
        ["id", "code", "name", "description", "owner", "status", "startDate", "targetDate"];

    [Fact]
    public async Task List_returns_all_seed_projects_with_frontend_field_names_and_date_text()
    {
        await using var database = await CreateDatabaseAsync(seed: true);
        using var client = CreateClient(database, out var factory);
        await using var _ = factory;

        using var response = await client.GetAsync("/api/projects", Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("application/json", response.Content.Headers.ContentType?.MediaType);
        var body = JsonNode.Parse(await response.Content.ReadAsStringAsync(Token))!.AsArray();
        Assert.All(body, item => Assert.Equal(ProjectFields, item!.AsObject().Select(pair => pair.Key)));
        // Seed dosyası frontend seed'inin birebir kopyası (seed-parity.test.ts) ve koda göre sıralı.
        Assert.True(JsonNode.DeepEquals(SeedFileJson(), body), body.ToJsonString());
        Assert.Equal("2026-08-04T00:00:00.000Z", body[0]!["startDate"]!.GetValue<string>());
    }

    [Fact]
    public async Task List_is_ordered_by_code_ascending_regardless_of_insert_order()
    {
        await using var database = await CreateDatabaseAsync(seed: false);
        await using (var context = CreateContext(database))
        {
            // Kimlik sırası (a, b, c) kod sırasının tersi, ekleme sırası ikisinden de farklı:
            // kimliğe ya da ekleme sırasına göre sıralama bu testi kırmızıya çevirir (VERIFY 1, Bulgu 1).
            context.Projects.AddRange(NewProject("b", "PRJ-200"), NewProject("a", "PRJ-300"), NewProject("c", "PRJ-100"));
            await context.SaveChangesAsync(Token);
        }

        using var client = CreateClient(database, out var factory);
        await using var _ = factory;

        var body = JsonNode.Parse(await client.GetStringAsync("/api/projects", Token))!.AsArray();

        Assert.Equal(["PRJ-100", "PRJ-200", "PRJ-300"], body.Select(item => item!["code"]!.GetValue<string>()));
    }

    [Fact]
    public async Task Get_by_known_id_returns_that_project()
    {
        await using var database = await CreateDatabaseAsync(seed: true);
        using var client = CreateClient(database, out var factory);
        await using var _ = factory;

        using var response = await client.GetAsync("/api/projects/prj-107", Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = JsonNode.Parse(await response.Content.ReadAsStringAsync(Token));
        var expected = SeedFileJson().Single(item => item!["id"]!.GetValue<string>() == "prj-107");
        Assert.True(JsonNode.DeepEquals(expected, body), body?.ToJsonString());
    }

    [Fact]
    public async Task Get_by_unknown_id_returns_404_problem_details_without_internals()
    {
        await using var database = await CreateDatabaseAsync(seed: true);
        using var client = CreateClient(database, out var factory);
        await using var _ = factory;

        using var response = await client.GetAsync("/api/projects/prj-999", Token);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var text = await response.Content.ReadAsStringAsync(Token);
        var body = JsonNode.Parse(text)!;
        Assert.Equal("Proje bulunamadı", body["title"]!.GetValue<string>());
        Assert.Equal(404, body["status"]!.GetValue<int>());
        foreach (var leak in new[] { "Exception", "   at ", "SELECT", "projects", "FlowPilot", "Npgsql", "prj-999" })
        {
            Assert.DoesNotContain(leak, text, StringComparison.OrdinalIgnoreCase);
        }
    }

    [Fact]
    public async Task List_returns_empty_array_when_there_are_no_projects()
    {
        await using var database = await CreateDatabaseAsync(seed: false);
        using var client = CreateClient(database, out var factory);
        await using var _ = factory;

        using var response = await client.GetAsync("/api/projects", Token);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("[]", await response.Content.ReadAsStringAsync(Token));
    }

    private async Task<TestDatabase> CreateDatabaseAsync(bool seed)
    {
        var database = await postgres.CreateDatabaseAsync();
        await using var context = CreateContext(database);
        await context.Database.MigrateAsync(Token);
        if (seed)
        {
            await DevelopmentSeeder.SeedAsync(context, Token);
        }

        return database;
    }

    // "Testing" ortamı: açılışta migration/seed yok; veri testin kendi kurduğu veridir.
    private static HttpClient CreateClient(TestDatabase database, out WebApplicationFactory<Program> factory)
    {
        factory = new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
        {
            host.UseEnvironment("Testing");
            host.UseSetting("ConnectionStrings:FlowPilot", database.ConnectionString);
        });
        return factory.CreateClient();
    }

    private static FlowPilotDbContext CreateContext(TestDatabase database) =>
        new(new DbContextOptionsBuilder<FlowPilotDbContext>().UseNpgsql(database.ConnectionString).Options);

    private static JsonArray SeedFileJson()
    {
        using var stream = typeof(DevelopmentSeeder).Assembly
            .GetManifestResourceStream("FlowPilot.Api.Infrastructure.Seed.projects.json")!;
        return JsonNode.Parse(stream)!.AsArray();
    }

    private static Project NewProject(string id, string code) => new()
    {
        Id = id,
        Code = code,
        Name = $"Proje {code}",
        Description = "Açıklama",
        Owner = "Sorumlu",
        Status = "Aktif",
        StartDate = new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero),
        TargetDate = new DateTimeOffset(2026, 6, 30, 0, 0, 0, TimeSpan.Zero),
    };
}
