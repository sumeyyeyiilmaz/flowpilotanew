using System.Text.Json.Nodes;
using FlowPilot.Api.Infrastructure;
using FlowPilot.Api.Infrastructure.Seed;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;

namespace FlowPilot.IntegrationTests;

/// <summary>
/// Spec 0002 AC-3 / spec 0004 AC-2 — seed sonrası veritabanı <c>projects.json</c> ile birebir aynı; ikinci yükleme sayıyı
/// değiştirmez. <c>projects.json</c> ≡ frontend seed'i ayrıca <c>src/lib/demo/seed-parity.test.ts</c>'te.
/// </summary>
[Trait("Category", "Integration")]
public sealed class SeedTests(PostgresFixture postgres)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Seeded_database_matches_seed_file_field_by_field()
    {
        await using var database = await postgres.CreateDatabaseAsync();
        await using (var context = await CreateMigratedContextAsync(database))
        {
            Assert.Equal(5, await DevelopmentSeeder.SeedAsync(context, Token));
        }

        await using var fresh = CreateContext(database);
        var stored = await fresh.Projects.AsNoTracking().OrderBy(p => p.Id).ToListAsync(Token);
        var expected = DevelopmentSeeder.LoadProjects().OrderBy(p => p.Id).ToList();

        Assert.Equal(expected.Count, stored.Count);
        Assert.Equal(expected.Select(Fields), stored.Select(Fields));
    }

    [Fact]
    public async Task Seeding_twice_does_not_duplicate()
    {
        await using var database = await postgres.CreateDatabaseAsync();
        await using var context = await CreateMigratedContextAsync(database);

        await DevelopmentSeeder.SeedAsync(context, Token);
        var added = await DevelopmentSeeder.SeedAsync(context, Token);

        Assert.Equal(0, added);
        Assert.Equal(5, await context.Projects.CountAsync(Token));
    }

    [Fact]
    public async Task Development_startup_migrates_then_seeds_and_restart_keeps_count()
    {
        await using var database = await postgres.CreateDatabaseAsync();
        for (var start = 0; start < 2; start++)
        {
            await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
            {
                host.UseEnvironment("Development");
                host.UseSetting("ConnectionStrings:FlowPilot", database.ConnectionString);
            });
            _ = factory.Services; // Açılış: migration + seed.
        }

        await using var context = CreateContext(database);
        Assert.Equal(5, await context.Projects.CountAsync(Token));
        Assert.Equal(6, await context.Requests.CountAsync(Token));
    }

    [Fact]
    public async Task Seeded_requests_match_seed_file_field_by_field()
    {
        await using var database = await postgres.CreateDatabaseAsync();
        await using (var context = await CreateMigratedContextAsync(database))
        {
            await DevelopmentSeeder.SeedAsync(context, Token);
        }

        await using var fresh = CreateContext(database);
        var stored = await fresh.Requests.AsNoTracking().OrderBy(r => r.Id).ToListAsync(Token);
        var expected = DevelopmentSeeder.LoadRequests().OrderBy(r => r.Id).ToList();

        Assert.Equal(6, stored.Count);
        Assert.Equal(expected.Select(RequestFields), stored.Select(RequestFields));
        // jsonb anahtar sırasını değiştirebilir; ayrıntılar değer olarak karşılaştırılır.
        Assert.All(expected.Zip(stored), pair =>
            Assert.True(JsonNode.DeepEquals(JsonNode.Parse(pair.First.Details), JsonNode.Parse(pair.Second.Details)), pair.First.Id));
    }

    [Fact]
    public async Task Seeding_twice_does_not_duplicate_requests()
    {
        await using var database = await postgres.CreateDatabaseAsync();
        await using var context = await CreateMigratedContextAsync(database);

        await DevelopmentSeeder.SeedAsync(context, Token);
        await DevelopmentSeeder.SeedAsync(context, Token);

        Assert.Equal(0, await DevelopmentSeeder.SeedRequestsAsync(context, Token));
        Assert.Equal(6, await context.Requests.CountAsync(Token));
    }

    private static string RequestFields(FlowPilot.Api.Modules.Requests.WorkRequest r) =>
        string.Join("|", r.Id, r.Code, r.ProjectId, r.Type, r.Title, r.Description, r.Requester, r.Priority, r.Status,
            r.CreatedAt.UtcDateTime.ToString("O"), r.UpdatedAt.UtcDateTime.ToString("O"),
            r.DueDate?.UtcDateTime.ToString("O") ?? "-");

    private static string Fields(FlowPilot.Api.Modules.Projects.Project p) =>
        string.Join("|", p.Id, p.Code, p.Name, p.Description, p.Owner, p.Status,
            p.StartDate.UtcDateTime.ToString("O"), p.TargetDate.UtcDateTime.ToString("O"));

    private static FlowPilotDbContext CreateContext(TestDatabase database) =>
        new(new DbContextOptionsBuilder<FlowPilotDbContext>().UseNpgsql(database.ConnectionString).Options);

    private static async Task<FlowPilotDbContext> CreateMigratedContextAsync(TestDatabase database)
    {
        var context = CreateContext(database);
        await context.Database.MigrateAsync(Token);
        return context;
    }
}
