namespace FlowPilot.Api.Modules.Requests;

/// <summary>
/// Talep (docs/domain.md, <c>WorkRequest</c>). Alanlar frontend'in <c>WorkRequest</c> tipiyle
/// birebir aynıdır (<c>src/lib/domain/types.ts</c>); değer kümeleri Türkçe metin olarak saklanır.
/// Türe özel ayrıntılar (<c>details</c>) tek bir jsonb sütununda JSON nesnesi olarak durur
/// (plan 0004, R1); içeriği <see cref="RequestRules"/> doğrular.
/// </summary>
public sealed class WorkRequest
{
    /// <summary>Talep türleri — frontend <c>REQUEST_TYPES</c> ile aynı sıra.</summary>
    public static readonly IReadOnlyList<string> Types = ["new", "change"];

    /// <summary>Öncelikler — frontend <c>PRIORITIES</c> ile aynı sıra.</summary>
    public static readonly IReadOnlyList<string> Priorities = ["Düşük", "Orta", "Yüksek", "Kritik"];

    /// <summary>Durumlar — frontend <c>REQUEST_STATUSES</c> ile aynı sıra.</summary>
    public static readonly IReadOnlyList<string> Statuses =
        ["Taslak", "Değerlendirmede", "Analizde", "Onaylandı", "Geliştirmede", "Testte", "Tamamlandı", "Reddedildi"];

    /// <summary>Etki düzeyleri (değişiklik talebi) — frontend <c>IMPACT_LEVELS</c> ile aynı sıra.</summary>
    public static readonly IReadOnlyList<string> ImpactLevels = ["Düşük", "Orta", "Yüksek"];

    public required string Id { get; set; }
    public required string Code { get; set; }
    public required string ProjectId { get; set; }
    public required string Type { get; set; }
    public required string Title { get; set; }
    public required string Description { get; set; }
    public required string Requester { get; set; }
    public required string Priority { get; set; }
    public required string Status { get; set; }
    public required DateTimeOffset CreatedAt { get; set; }
    public required DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DueDate { get; set; }

    /// <summary>Türe özel ayrıntılar, JSON nesnesi metni (jsonb).</summary>
    public required string Details { get; set; }
}
