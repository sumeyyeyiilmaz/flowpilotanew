using System.Text.Json;
using FlowPilot.Api.Modules.Projects;
using Microsoft.EntityFrameworkCore;

namespace FlowPilot.Api.Infrastructure.Seed;

/// <summary>
/// Geliştirme seed'i (spec 0002, AC-3): frontend seed'indeki projeler (<c>projects.json</c>,
/// derlemeye gömülü). Yalnızca Development'ta, migration'dan sonra çalışır. Kimliğe göre
/// "yoksa ekle" — tekrar çalıştırmak kopya oluşturmaz, var olan kaydı değiştirmez.
/// </summary>
public static class DevelopmentSeeder
{
    private const string ResourceName = "FlowPilot.Api.Infrastructure.Seed.projects.json";

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    /// <summary>Gömülü seed dosyasındaki projeler, dosyadaki sırayla.</summary>
    public static IReadOnlyList<Project> LoadProjects()
    {
        using var stream = typeof(DevelopmentSeeder).Assembly.GetManifestResourceStream(ResourceName)
            ?? throw new InvalidOperationException($"Gömülü seed dosyası yok: {ResourceName}");

        return JsonSerializer.Deserialize<List<Project>>(stream, JsonOptions)
            ?? throw new InvalidOperationException("Seed dosyası boş.");
    }

    /// <summary>Eksik projeleri ekler; eklenen proje sayısını döndürür.</summary>
    public static async Task<int> SeedAsync(FlowPilotDbContext context, CancellationToken cancellationToken = default)
    {
        var existingIds = await context.Projects.Select(project => project.Id).ToListAsync(cancellationToken);
        var missing = LoadProjects().Where(project => !existingIds.Contains(project.Id)).ToList();

        context.Projects.AddRange(missing);
        await context.SaveChangesAsync(cancellationToken);
        return missing.Count;
    }
}
