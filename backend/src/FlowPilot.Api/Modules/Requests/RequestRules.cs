using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;

namespace FlowPilot.Api.Modules.Requests;

/// <summary>Bir talebin doğrulanacak ve yazılacak aday değerleri.</summary>
public sealed class RequestValues
{
    public string? ProjectId { get; set; }
    public string? Type { get; set; }
    public string? Title { get; set; }
    public string? Description { get; set; }
    public string? Requester { get; set; }
    public string? Priority { get; set; }
    public string? Status { get; set; }
    public DateTimeOffset? DueDate { get; set; }
    public JsonObject Details { get; set; } = [];
}

/// <summary>Gövdeden okunan değerler ve okuma sırasında bulunan alan hataları.</summary>
public sealed record RequestInput(RequestValues Values, Dictionary<string, string> Errors);

/// <summary>
/// Talep iş kuralları (spec 0004) — veritabanısız ve saf. Mesajlar ve sınırlar frontend formuyla
/// (<c>src/components/requests/request-form-validation.ts</c>) aynıdır. Projenin sunucuda var olup
/// olmadığı veritabanı gerektirdiği için uç noktada, Projeler modülünün arayüzüyle denetlenir.
/// </summary>
public static partial class RequestRules
{
    public const int TitleMin = 5;
    public const int TitleMax = 120;
    public const int DescriptionMin = 10;
    public const int DescriptionMax = 2000;
    public const int RequesterMax = 120;
    public const int DetailMax = 2000;
    public const string DefaultStatus = "Taslak";
    public const string DefaultImpactLevel = "Orta";
    public const string CodePrefix = "TLP-";

    /// <summary>Türe özel ayrıntı alanları — frontend <c>NewWorkDetails</c> / <c>ChangeDetails</c> sırasıyla.</summary>
    public static readonly IReadOnlyList<string> NewWorkDetailFields = ["businessGoal", "targetUsers", "expectedBenefit"];

    public static readonly IReadOnlyList<string> ChangeDetailFields =
        ["affectedSystem", "currentBehavior", "desiredBehavior", "changeReason", "impactLevel"];

    private static readonly Dictionary<string, string> Labels = new()
    {
        ["projectId"] = "Proje",
        ["type"] = "Talep türü",
        ["title"] = "Başlık",
        ["description"] = "Açıklama",
        ["requester"] = "Talep sahibi",
        ["priority"] = "Öncelik",
        ["status"] = "Durum",
        ["dueDate"] = "Bitiş tarihi",
    };

    /// <summary>Oluşturma gövdesi. Kimlik, kod ve zaman alanları okunmaz (sunucu belirler).</summary>
    public static RequestInput FromCreate(JsonObject body)
    {
        var errors = new Dictionary<string, string>();
        var values = new RequestValues
        {
            ProjectId = ReadString(body, "projectId", errors, nullIsError: false),
            Type = ReadString(body, "type", errors, nullIsError: false),
            Title = ReadString(body, "title", errors, nullIsError: false),
            Description = ReadString(body, "description", errors, nullIsError: false),
            Requester = ReadString(body, "requester", errors, nullIsError: false) ?? "",
            Priority = ReadString(body, "priority", errors, nullIsError: false),
            Status = ReadString(body, "status", errors, nullIsError: false) ?? DefaultStatus,
        };

        if (body.TryGetPropertyValue("dueDate", out var dueDate))
        {
            values.DueDate = ReadDueDate(dueDate, errors);
        }

        if (values.Type is not null && WorkRequest.Types.Contains(values.Type))
        {
            values.Details = ReadDetails(values.Type, body["details"], errors);
        }

        return new RequestInput(values, errors);
    }

    /// <summary>
    /// Kısmi düzenleme: yalnızca gövdede bulunan alanlar değişir (G2). <c>dueDate: null</c> bitiş
    /// tarihini kaldırır; diğer alanlarda <c>null</c> hatadır. Ayrıntılar düzenlenmez; tür değişirse
    /// yeni türün boş varsayılanlarına döner (spec 0004, gereksinim 5).
    /// </summary>
    public static RequestInput FromPatch(WorkRequest current, JsonObject body)
    {
        var errors = new Dictionary<string, string>();
        var values = new RequestValues
        {
            ProjectId = ReadString(body, "projectId", errors, nullIsError: true) ?? current.ProjectId,
            Type = ReadString(body, "type", errors, nullIsError: true) ?? current.Type,
            Title = ReadString(body, "title", errors, nullIsError: true) ?? current.Title,
            Description = ReadString(body, "description", errors, nullIsError: true) ?? current.Description,
            Requester = ReadString(body, "requester", errors, nullIsError: true) ?? current.Requester,
            Priority = ReadString(body, "priority", errors, nullIsError: true) ?? current.Priority,
            Status = ReadString(body, "status", errors, nullIsError: true) ?? current.Status,
            DueDate = current.DueDate,
            Details = ParseDetails(current.Details),
        };

        if (body.TryGetPropertyValue("dueDate", out var dueDate))
        {
            values.DueDate = dueDate is null ? null : ReadDueDate(dueDate, errors);
        }

        if (values.Type != current.Type && WorkRequest.Types.Contains(values.Type!))
        {
            values.Details = EmptyDetails(values.Type!);
        }

        return new RequestInput(values, errors);
    }

    /// <summary>Yalnızca durum değiştirme gövdesi: <c>{ "status": "…" }</c>.</summary>
    public static (string? Status, Dictionary<string, string> Errors) FromStatus(JsonObject body)
    {
        var errors = new Dictionary<string, string>();
        var status = ReadString(body, "status", errors, nullIsError: true);
        if (status is null && !errors.ContainsKey("status"))
        {
            errors["status"] = "Durum seçin.";
        }
        else if (status is not null && !WorkRequest.Statuses.Contains(status))
        {
            errors["status"] = "Geçersiz durum.";
        }

        return (status, errors);
    }

    /// <summary>Aday değerlerin alan kuralları; okuma hatası olan alan yeniden denetlenmez.</summary>
    public static Dictionary<string, string> Validate(RequestValues values, Dictionary<string, string>? readErrors = null)
    {
        var errors = new Dictionary<string, string>(readErrors ?? []);
        void Add(string field, string message) => errors.TryAdd(field, message);

        var title = values.Title?.Trim() ?? "";
        if (title.Length == 0) Add("title", "Başlık zorunludur.");
        else if (title.Length < TitleMin) Add("title", $"Başlık en az {TitleMin} karakter olmalıdır.");
        else if (title.Length > TitleMax) Add("title", $"Başlık en fazla {TitleMax} karakter olabilir.");

        var description = values.Description?.Trim() ?? "";
        if (description.Length == 0) Add("description", "Açıklama zorunludur.");
        else if (description.Length < DescriptionMin) Add("description", $"Açıklama en az {DescriptionMin} karakter olmalıdır.");
        else if (description.Length > DescriptionMax) Add("description", $"Açıklama en fazla {DescriptionMax} karakter olabilir.");

        if (string.IsNullOrEmpty(values.ProjectId)) Add("projectId", "Bir proje seçin.");

        if (string.IsNullOrEmpty(values.Type)) Add("type", "Talep türünü seçin.");
        else if (!WorkRequest.Types.Contains(values.Type)) Add("type", "Geçersiz talep türü.");

        if (string.IsNullOrEmpty(values.Priority)) Add("priority", "Öncelik seçin.");
        else if (!WorkRequest.Priorities.Contains(values.Priority)) Add("priority", "Geçersiz öncelik.");

        if (values.Status is null || !WorkRequest.Statuses.Contains(values.Status)) Add("status", "Geçersiz durum.");

        if ((values.Requester?.Trim().Length ?? 0) > RequesterMax)
            Add("requester", $"Talep sahibi en fazla {RequesterMax} karakter olabilir.");

        return errors;
    }

    /// <summary>Sıradaki kod: <c>TLP-</c> kodlarının sayısal kısmının en büyüğü + 1, en az üç hane.</summary>
    public static string NextCode(IEnumerable<string> existingCodes)
    {
        var max = 0;
        foreach (var code in existingCodes)
        {
            var match = CodePattern().Match(code);
            if (match.Success && int.TryParse(match.Groups[1].Value, NumberStyles.None, CultureInfo.InvariantCulture, out var number))
            {
                max = Math.Max(max, number);
            }
        }

        return CodePrefix + (max + 1).ToString("D3", CultureInfo.InvariantCulture);
    }

    /// <summary>Türün boş ayrıntıları — frontend <c>EMPTY_NEW_WORK_DETAILS</c> / <c>EMPTY_CHANGE_DETAILS</c>.</summary>
    public static JsonObject EmptyDetails(string type)
    {
        var details = new JsonObject();
        foreach (var field in DetailFields(type))
        {
            details[field] = field == "impactLevel" ? DefaultImpactLevel : "";
        }

        return details;
    }

    /// <summary>Doğrulanmış değerleri varlığa yazar (metinler kırpılır) ve güncelleme zamanını yeniler.</summary>
    public static void ApplyTo(WorkRequest request, RequestValues values, DateTimeOffset now)
    {
        request.ProjectId = values.ProjectId!;
        request.Type = values.Type!;
        request.Title = values.Title!.Trim();
        request.Description = values.Description!.Trim();
        request.Requester = (values.Requester ?? "").Trim();
        request.Priority = values.Priority!;
        request.Status = values.Status!;
        request.DueDate = values.DueDate;
        request.Details = values.Details.ToJsonString();
        request.UpdatedAt = now;
    }

    /// <summary>Sunucu zamanı, API biçimiyle aynı hassasiyette (milisaniye; plan 0004, R7).</summary>
    public static DateTimeOffset Now(TimeProvider clock)
    {
        var now = clock.GetUtcNow();
        return new DateTimeOffset(now.Ticks - (now.Ticks % TimeSpan.TicksPerMillisecond), TimeSpan.Zero);
    }

    public static JsonObject ParseDetails(string json) =>
        JsonNode.Parse(json) as JsonObject ?? throw new InvalidOperationException("Talep ayrıntıları JSON nesnesi değil.");

    private static IReadOnlyList<string> DetailFields(string type) =>
        type == "new" ? NewWorkDetailFields : ChangeDetailFields;

    private static string? ReadString(JsonObject body, string field, Dictionary<string, string> errors, bool nullIsError)
    {
        if (!body.TryGetPropertyValue(field, out var node))
        {
            return null;
        }

        if (node is null)
        {
            if (nullIsError) errors[field] = $"{Labels[field]} boş olamaz.";
            return null;
        }

        if (node is JsonValue value && value.GetValueKind() == JsonValueKind.String)
        {
            return value.GetValue<string>();
        }

        errors[field] = $"{Labels[field]} metin olmalıdır.";
        return null;
    }

    private static DateTimeOffset? ReadDueDate(JsonNode? node, Dictionary<string, string> errors)
    {
        if (node is JsonValue value
            && value.GetValueKind() == JsonValueKind.String
            && IsoDatePattern().IsMatch(value.GetValue<string>())
            && DateTimeOffset.TryParse(
                value.GetValue<string>(),
                CultureInfo.InvariantCulture,
                DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal,
                out var parsed))
        {
            return new DateTimeOffset(parsed.Ticks - (parsed.Ticks % TimeSpan.TicksPerMillisecond), TimeSpan.Zero);
        }

        errors["dueDate"] = "Bitiş tarihi geçerli bir ISO tarih olmalıdır.";
        return null;
    }

    private static JsonObject ReadDetails(string type, JsonNode? node, Dictionary<string, string> errors)
    {
        var details = EmptyDetails(type);
        if (node is null)
        {
            return details;
        }

        if (node is not JsonObject provided)
        {
            errors["details"] = "Ayrıntılar bir nesne olmalıdır.";
            return details;
        }

        foreach (var field in DetailFields(type))
        {
            if (!provided.TryGetPropertyValue(field, out var fieldNode) || fieldNode is null)
            {
                continue;
            }

            var key = $"details.{field}";
            if (fieldNode is not JsonValue value || value.GetValueKind() != JsonValueKind.String)
            {
                errors[key] = "Bu alan metin olmalıdır.";
                continue;
            }

            var text = value.GetValue<string>();
            if (field == "impactLevel")
            {
                if (WorkRequest.ImpactLevels.Contains(text)) details[field] = text;
                else errors[key] = "Geçersiz etki düzeyi.";
            }
            else if (text.Length > DetailMax)
            {
                errors[key] = $"Bu alan en fazla {DetailMax} karakter olabilir.";
            }
            else
            {
                details[field] = text;
            }
        }

        return details;
    }

    [GeneratedRegex(@"^TLP-(\d+)$")]
    private static partial Regex CodePattern();

    [GeneratedRegex(@"^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,7})?)?(Z|[+-]\d{2}:\d{2}))?$")]
    private static partial Regex IsoDatePattern();
}
