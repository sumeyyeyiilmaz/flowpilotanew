using System.Text.Json;
using System.Text.Json.Nodes;
using FlowPilot.Api.Modules.Projects;
using FlowPilot.Api.Modules.Requests;
using Microsoft.EntityFrameworkCore;

namespace FlowPilot.Api.Infrastructure.Seed;

/// <summary>
/// Geliştirme seed'i: frontend seed'indeki projeler (<c>projects.json</c>, spec 0002 AC-3) ve
/// talepler (<c>requests.json</c>, spec 0004 AC-2); ikisi de derlemeye gömülü. Yalnızca Development'ta, migration'dan sonra çalışır. Kimliğe göre
/// "yoksa ekle" — tekrar çalıştırmak kopya oluşturmaz, var olan kaydı değiştirmez.
/// </summary>
public static class DevelopmentSeeder
{
    private const string ResourceName = "FlowPilot.Api.Infrastructure.Seed.projects.json";
    private const string RequestsResourceName = "FlowPilot.Api.Infrastructure.Seed.requests.json";

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    /// <summary>Gömülü seed dosyasındaki projeler, dosyadaki sırayla.</summary>
    public static IReadOnlyList<Project> LoadProjects()
    {
        using var stream = typeof(DevelopmentSeeder).Assembly.GetManifestResourceStream(ResourceName)
            ?? throw new InvalidOperationException($"Gömülü seed dosyası yok: {ResourceName}");

        return JsonSerializer.Deserialize<List<Project>>(stream, JsonOptions)
            ?? throw new InvalidOperationException("Seed dosyası boş.");
    }

    /// <summary>Gömülü seed dosyasındaki talepler, dosyadaki sırayla (ayrıntılar JSON metni olarak).</summary>
    public static IReadOnlyList<WorkRequest> LoadRequests()
    {
        using var stream = typeof(DevelopmentSeeder).Assembly.GetManifestResourceStream(RequestsResourceName)
            ?? throw new InvalidOperationException($"Gömülü seed dosyası yok: {RequestsResourceName}");

        var rows = JsonSerializer.Deserialize<List<SeedRequest>>(stream, JsonOptions)
            ?? throw new InvalidOperationException("Talep seed dosyası boş.");

        return rows.Select(row => new WorkRequest
        {
            Id = row.Id,
            Code = row.Code,
            ProjectId = row.ProjectId,
            Type = row.Type,
            Title = row.Title,
            Description = row.Description,
            Requester = row.Requester,
            Priority = row.Priority,
            Status = row.Status,
            CreatedAt = row.CreatedAt,
            UpdatedAt = row.UpdatedAt,
            DueDate = row.DueDate,
            Details = row.Details.ToJsonString(),
        }).ToList();
    }

    /// <summary>
    /// Eksik projeleri, ardından eksik talepleri ekler; eklenen <b>proje</b> sayısını döndürür
    /// (spec 0002 sözleşmesi). Talepler projelere bağlı olduğu için sıra sabittir.
    /// </summary>
    public static async Task<int> SeedAsync(FlowPilotDbContext context, CancellationToken cancellationToken = default)
    {
        var existingIds = await context.Projects.Select(project => project.Id).ToListAsync(cancellationToken);
        var missing = LoadProjects().Where(project => !existingIds.Contains(project.Id)).ToList();

        context.Projects.AddRange(missing);
        await context.SaveChangesAsync(cancellationToken);
        await SeedRequestsAsync(context, cancellationToken);
        return missing.Count;
    }

    /// <summary>Eksik talepleri kimliğe göre ekler; eklenen talep sayısını döndürür.</summary>
    public static async Task<int> SeedRequestsAsync(FlowPilotDbContext context, CancellationToken cancellationToken = default)
    {
        var existingIds = await context.Requests.Select(request => request.Id).ToListAsync(cancellationToken);
        var missing = LoadRequests().Where(request => !existingIds.Contains(request.Id)).ToList();

        context.Requests.AddRange(missing);
        await context.SaveChangesAsync(cancellationToken);
        return missing.Count;
    }

    private sealed record SeedRequest(
        string Id, string Code, string ProjectId, string Type, string Title, string Description, string Requester,
        string Priority, string Status, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt, DateTimeOffset? DueDate,
        JsonObject Details);
}
