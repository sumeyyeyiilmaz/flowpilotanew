using System.Collections.Concurrent;
using Npgsql;

[assembly: AssemblyFixture(typeof(FlowPilot.IntegrationTests.PostgresFixture))]

namespace FlowPilot.IntegrationTests;

/// <summary>
/// Gerçek PostgreSQL'e karşı geçici veritabanları (docs/testing.md, Resource hygiene kural 5).
/// Yönetici bağlantısı <c>FLOWPILOT_TEST_PG</c> ortam değişkeninden gelir; tanımsızsa testler
/// atlanmaz, açık bir hatayla kırmızı olur. Koşu başında yarıda kesilmiş koşulardan kalan
/// <c>flowpilot_test_*</c> veritabanları silinir; koşu sonunda bu koşunun açtıkları silinir.
/// </summary>
public sealed class PostgresFixture : IAsyncLifetime
{
    public const string EnvironmentVariable = "FLOWPILOT_TEST_PG";
    public const string DatabasePrefix = "flowpilot_test_";

    private readonly ConcurrentDictionary<string, byte> _created = new();
    private readonly string _adminConnectionString;

    public PostgresFixture()
    {
        var value = Environment.GetEnvironmentVariable(EnvironmentVariable);
        if (string.IsNullOrWhiteSpace(value))
        {
            throw new InvalidOperationException(
                $"{EnvironmentVariable} tanımlı değil: entegrasyon testleri gerçek PostgreSQL ister (docs/testing.md).");
        }

        _adminConnectionString = value;
    }

    public async ValueTask InitializeAsync()
    {
        foreach (var name in await ListTestDatabasesAsync())
        {
            await DropAsync(name);
        }
    }

    /// <summary>Boş, yeni bir veritabanı açar; dönen nesne dispose edilince veritabanı silinir.</summary>
    public async Task<TestDatabase> CreateDatabaseAsync()
    {
        var name = DatabasePrefix + Guid.NewGuid().ToString("N");
        _created[name] = 0;
        await ExecuteAdminAsync($"CREATE DATABASE \"{name}\"");

        var connection = new NpgsqlConnectionStringBuilder(_adminConnectionString) { Database = name };
        return new TestDatabase(name, connection.ConnectionString, this);
    }

    /// <summary>Sunucudaki tüm <c>flowpilot_test_*</c> veritabanları.</summary>
    public async Task<IReadOnlyList<string>> ListTestDatabasesAsync()
    {
        await using var connection = new NpgsqlConnection(_adminConnectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(
            "SELECT datname FROM pg_database WHERE starts_with(datname, @prefix) ORDER BY datname", connection);
        command.Parameters.AddWithValue("prefix", DatabasePrefix);

        var names = new List<string>();
        await using var reader = await command.ExecuteReaderAsync();
        while (await reader.ReadAsync())
        {
            names.Add(reader.GetString(0));
        }

        return names;
    }

    internal async Task DropAsync(string name)
    {
        // Yalnızca öneki taşıyan, tırnak içermeyen adlar silinir (SQL'e tanımlayıcı olarak girer).
        if (!name.StartsWith(DatabasePrefix, StringComparison.Ordinal) || name.Contains('"'))
        {
            throw new ArgumentException($"Test veritabanı adı değil: {name}", nameof(name));
        }

        NpgsqlConnection.ClearAllPools();
        await ExecuteAdminAsync($"DROP DATABASE IF EXISTS \"{name}\" WITH (FORCE)");
        _created.TryRemove(name, out _);
    }

    public async ValueTask DisposeAsync()
    {
        foreach (var name in _created.Keys)
        {
            await DropAsync(name);
        }
    }

    private async Task ExecuteAdminAsync(string sql)
    {
        await using var connection = new NpgsqlConnection(_adminConnectionString);
        await connection.OpenAsync();
        await using var command = new NpgsqlCommand(sql, connection);
        await command.ExecuteNonQueryAsync();
    }
}

/// <summary>Bir testin geçici veritabanı; dispose edilince silinir.</summary>
public sealed class TestDatabase(string name, string connectionString, PostgresFixture owner) : IAsyncDisposable
{
    public string Name { get; } = name;
    public string ConnectionString { get; } = connectionString;

    public ValueTask DisposeAsync() => new(owner.DropAsync(Name));
}
