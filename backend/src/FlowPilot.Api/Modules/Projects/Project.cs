namespace FlowPilot.Api.Modules.Projects;

/// <summary>
/// Proje (docs/domain.md). Alanlar frontend'in <c>Project</c> tipiyle birebir aynıdır
/// (<c>src/lib/domain/types.ts</c>); durum değerleri Türkçe metin olarak saklanır.
/// </summary>
public sealed class Project
{
    /// <summary>Geçerli durum değerleri — frontend <c>PROJECT_STATUSES</c> ile aynı sıra.</summary>
    public static readonly IReadOnlyList<string> Statuses = ["Planlandı", "Aktif", "Beklemede", "Tamamlandı"];

    public required string Id { get; init; }
    public required string Code { get; init; }
    public required string Name { get; init; }
    public required string Description { get; init; }
    public required string Owner { get; init; }
    public required string Status { get; init; }
    public required DateTimeOffset StartDate { get; init; }
    public required DateTimeOffset TargetDate { get; init; }
}
