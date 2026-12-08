using FlowPilot.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace FlowPilot.Api.Modules.Projects;

/// <summary>
/// Projeler modülünün diğer modüllere açık arayüzü (docs/architecture.md, kural 7). Başka modüller
/// proje tablosunu veya <see cref="Project"/> varlığını doğrudan sorgulamaz.
/// </summary>
public sealed class ProjectLookup(FlowPilotDbContext context)
{
    /// <summary>Bu kimlikte bir proje var mı (talep → proje bağlantısı, BR-1).</summary>
    public Task<bool> ExistsAsync(string id, CancellationToken cancellationToken) =>
        context.Projects.AsNoTracking().AnyAsync(project => project.Id == id, cancellationToken);
}
