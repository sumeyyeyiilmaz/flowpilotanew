using System.Globalization;
using FlowPilot.Api.Infrastructure;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace FlowPilot.IntegrationTests;

/// <summary>AC-2 — migration'lar boş veritabanında şemayı kurar; ikinci uygulama bir şey değiştirmez.</summary>
[Trait("Category", "Integration")]
public sealed class MigrationTests(PostgresFixture postgres)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Migrate_on_empty_database_creates_projects_schema()
    {
        await using var database = await postgres.CreateDatabaseAsync();
        await using var context = CreateContext(database);

        Assert.False(await TableExistsAsync(database, "projects"));

        await context.Database.MigrateAsync(Token);

        Assert.Empty(await context.Database.GetPendingMigrationsAsync(Token));
        Assert.Equal(
            ["InitialProjects"],
            (await context.Database.GetAppliedMigrationsAsync(Token)).Select(StripTimestamp));
        Assert.Equal(
            [
                "code:character varying:32:NO",
                "description:text::NO",
                "id:character varying:64:NO",
                "name:character varying:200:NO",
                "owner:character varying:200:NO",
                "start_date:timestamp with time zone::NO",
                "status:character varying:32:NO",
                "target_date:timestamp with time zone::NO",
            ],
            await QueryAsync(database, """
                SELECT column_name || ':' || data_type || ':' || coalesce(character_maximum_length::text, '') || ':' || is_nullable
                FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'projects'
                ORDER BY column_name
                """));
        Assert.Equal(
            [
                "ix_projects_code:CREATE UNIQUE INDEX ix_projects_code ON public.projects USING btree (code)",
                "pk_projects:CREATE UNIQUE INDEX pk_projects ON public.projects USING btree (id)",
            ],
            await QueryAsync(database, """
                SELECT indexname || ':' || indexdef FROM pg_indexes
                WHERE schemaname = 'public' AND tablename = 'projects'
                ORDER BY indexname
                """));
    }

    [Fact]
    public async Task Migrate_twice_changes_nothing_and_does_not_fail()
    {
        await using var database = await postgres.CreateDatabaseAsync();
        await using var context = CreateContext(database);
        await context.Database.MigrateAsync(Token);
        var before = await SchemaFingerprintAsync(database);

        await context.Database.MigrateAsync(Token);

        Assert.Equal(before, await SchemaFingerprintAsync(database));
        Assert.Single(await context.Database.GetAppliedMigrationsAsync(Token));
    }

    [Fact]
    public async Task Status_check_constraint_accepts_known_values_and_rejects_others()
    {
        await using var database = await postgres.CreateDatabaseAsync();
        await using (var context = CreateContext(database))
        {
            await context.Database.MigrateAsync(Token);
        }

        string[] statuses = ["Planlandı", "Aktif", "Beklemede", "Tamamlandı"];
        for (var index = 0; index < statuses.Length; index++)
        {
            await InsertProjectAsync(database, $"prj-{index}", $"PRJ-{index}", statuses[index]);
        }

        var error = await Assert.ThrowsAsync<PostgresException>(
            () => InsertProjectAsync(database, "prj-x", "PRJ-X", "Bilinmiyor"));
        Assert.Equal(PostgresErrorCodes.CheckViolation, error.SqlState);
        Assert.Equal("ck_projects_status", error.ConstraintName);
    }

    [Fact]
    public async Task Development_startup_applies_migrations()
    {
        await using var database = await postgres.CreateDatabaseAsync();
        await using var factory = CreateFactory(database, "Development");

        _ = factory.Services; // Uygulama açılışı: migration bu sırada çalışır.

        Assert.True(await TableExistsAsync(database, "projects"));
    }

    [Fact]
    public async Task Non_development_startup_does_not_migrate()
    {
        await using var database = await postgres.CreateDatabaseAsync();
        await using var factory = CreateFactory(database, "Production");

        _ = factory.Services;

        Assert.False(await TableExistsAsync(database, "projects"));
        Assert.False(await TableExistsAsync(database, "__EFMigrationsHistory"));
    }

    private static FlowPilotDbContext CreateContext(TestDatabase database) =>
        new(new DbContextOptionsBuilder<FlowPilotDbContext>().UseNpgsql(database.ConnectionString).Options);

    private static WebApplicationFactory<Program> CreateFactory(TestDatabase database, string environment) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
        {
            host.UseEnvironment(environment);
            host.UseSetting("ConnectionStrings:FlowPilot", database.ConnectionString);
        });

    private static string StripTimestamp(string migrationId) => migrationId[(migrationId.IndexOf('_') + 1)..];

    private static async Task<bool> TableExistsAsync(TestDatabase database, string table) =>
        (await QueryAsync(database, $"SELECT (to_regclass('public.\"{table}\"') IS NOT NULL)::text")).Single() == "true";

    private static Task<IReadOnlyList<string>> SchemaFingerprintAsync(TestDatabase database) =>
        QueryAsync(database, """
            SELECT x FROM (
                SELECT 'col:' || table_name || '.' || column_name || ':' || data_type || ':' || is_nullable AS x
                FROM information_schema.columns WHERE table_schema = 'public'
                UNION ALL
                SELECT 'con:' || conname || ':' || pg_get_constraintdef(oid)
                FROM pg_constraint WHERE connamespace = 'public'::regnamespace
                UNION ALL
                SELECT 'idx:' || indexdef FROM pg_indexes WHERE schemaname = 'public'
                UNION ALL
                SELECT 'mig:' || "MigrationId" || ':' || "ProductVersion" FROM "__EFMigrationsHistory"
            ) schema ORDER BY x
            """);

    private static async Task InsertProjectAsync(TestDatabase database, string id, string code, string status)
    {
        await using var connection = new NpgsqlConnection(database.ConnectionString);
        await connection.OpenAsync(Token);
        await using var command = new NpgsqlCommand("""
            INSERT INTO projects (id, code, name, description, owner, status, start_date, target_date)
            VALUES (@id, @code, 'Ad', 'Açıklama', 'Sorumlu', @status, '2026-08-04T00:00:00Z', '2026-12-31T00:00:00Z')
            """, connection);
        command.Parameters.AddWithValue("id", id);
        command.Parameters.AddWithValue("code", code);
        command.Parameters.AddWithValue("status", status);
        await command.ExecuteNonQueryAsync(Token);
    }

    private static async Task<IReadOnlyList<string>> QueryAsync(TestDatabase database, string sql)
    {
        await using var connection = new NpgsqlConnection(database.ConnectionString);
        await connection.OpenAsync(Token);
        await using var command = new NpgsqlCommand(sql, connection);
        await using var reader = await command.ExecuteReaderAsync(Token);
        var rows = new List<string>();
        while (await reader.ReadAsync(Token))
        {
            rows.Add(Convert.ToString(reader.GetValue(0), CultureInfo.InvariantCulture)!);
        }

        return rows;
    }
}
