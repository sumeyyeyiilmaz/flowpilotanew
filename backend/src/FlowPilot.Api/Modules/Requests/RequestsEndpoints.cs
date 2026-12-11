using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using FlowPilot.Api.Infrastructure;
using FlowPilot.Api.Modules.Projects;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace FlowPilot.Api.Modules.Requests;

/// <summary>API'nin döndürdüğü talep — alanlar frontend <c>WorkRequest</c> ile birebir.</summary>
public sealed record RequestResponse(
    string Id,
    string Code,
    string ProjectId,
    string Type,
    string Title,
    string Description,
    string Requester,
    string Priority,
    string Status,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] DateTimeOffset? DueDate,
    JsonObject Details)
{
    public static RequestResponse From(WorkRequest request) => new(
        request.Id, request.Code, request.ProjectId, request.Type, request.Title, request.Description,
        request.Requester, request.Priority, request.Status, request.CreatedAt, request.UpdatedAt,
        request.DueDate, RequestRules.ParseDetails(request.Details));
}

/// <summary>Talepler modülü uç noktaları (spec 0004). Kurallar <see cref="RequestRules"/>'ta; burası ince.</summary>
public static class RequestsEndpoints
{
    private const string NotFoundTitle = "Talep bulunamadı";
    private const string CodeIndex = "ix_requests_code";

    public static IEndpointRouteBuilder MapRequestsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var requests = endpoints.MapGroup("/api/requests");

        requests.MapGet("/", async (FlowPilotDbContext context, CancellationToken cancellationToken) =>
        {
            var rows = await context.Requests.AsNoTracking().OrderBy(request => request.Code).ToListAsync(cancellationToken);
            return TypedResults.Ok(rows.Select(RequestResponse.From));
        });

        requests.MapGet("/{id}", async (string id, FlowPilotDbContext context, CancellationToken cancellationToken) =>
        {
            var request = await context.Requests.AsNoTracking()
                .SingleOrDefaultAsync(candidate => candidate.Id == id, cancellationToken);

            // Gövde yalnızca standart alanları taşır; kimlik, SQL veya tip adı yansıtılmaz (AC-4).
            return request is null
                ? Results.Problem(statusCode: StatusCodes.Status404NotFound, title: NotFoundTitle)
                : TypedResults.Ok(RequestResponse.From(request));
        });

        requests.MapPost("/", async (
            HttpRequest http, FlowPilotDbContext context, ProjectLookup projects, CancellationToken cancellationToken) =>
        {
            var body = await ReadBodyAsync(http, cancellationToken);
            if (body is null) return InvalidBody();

            var input = RequestRules.FromCreate(body);
            var errors = await ValidateAsync(input, projects, projectChanged: true, cancellationToken);
            if (errors.Count > 0) return Invalid(errors);

            var codes = await context.Requests.Select(request => request.Code).ToListAsync(cancellationToken);
            var now = RequestRules.Now(TimeProvider.System);
            var created = new WorkRequest
            {
                Id = Guid.NewGuid().ToString("N"),
                Code = RequestRules.NextCode(codes),
                ProjectId = "",
                Type = "",
                Title = "",
                Description = "",
                Requester = "",
                Priority = "",
                Status = "",
                CreatedAt = now,
                UpdatedAt = now,
                Details = "{}",
            };
            RequestRules.ApplyTo(created, input.Values, now);
            context.Requests.Add(created);

            if (!await TrySaveAsync(context, cancellationToken)) return CodeConflict();
            return Results.Created($"/api/requests/{created.Id}", RequestResponse.From(created));
        });

        requests.MapPatch("/{id}", async (
            string id, HttpRequest http, FlowPilotDbContext context, ProjectLookup projects, CancellationToken cancellationToken) =>
        {
            var current = await context.Requests.SingleOrDefaultAsync(candidate => candidate.Id == id, cancellationToken);
            if (current is null) return NotFound();

            var body = await ReadBodyAsync(http, cancellationToken);
            if (body is null) return InvalidBody();

            var input = RequestRules.FromPatch(current, body);
            var errors = await ValidateAsync(input, projects, input.Values.ProjectId != current.ProjectId, cancellationToken);
            if (errors.Count > 0) return Invalid(errors);

            RequestRules.ApplyTo(current, input.Values, RequestRules.Now(TimeProvider.System));
            await context.SaveChangesAsync(cancellationToken);
            return Results.Ok(RequestResponse.From(current));
        });

        requests.MapPatch("/{id}/status", async (
            string id, HttpRequest http, FlowPilotDbContext context, CancellationToken cancellationToken) =>
        {
            var current = await context.Requests.SingleOrDefaultAsync(candidate => candidate.Id == id, cancellationToken);
            if (current is null) return NotFound();

            var body = await ReadBodyAsync(http, cancellationToken);
            if (body is null) return InvalidBody();

            var (status, errors) = RequestRules.FromStatus(body);
            if (errors.Count > 0) return Invalid(errors);

            current.Status = status!;
            current.UpdatedAt = RequestRules.Now(TimeProvider.System);
            await context.SaveChangesAsync(cancellationToken);
            return Results.Ok(RequestResponse.From(current));
        });

        return endpoints;
    }

    private static async Task<Dictionary<string, string>> ValidateAsync(
        RequestInput input, ProjectLookup projects, bool projectChanged, CancellationToken cancellationToken)
    {
        var errors = RequestRules.Validate(input.Values, input.Errors);
        if (projectChanged
            && !errors.ContainsKey("projectId")
            && !await projects.ExistsAsync(input.Values.ProjectId!, cancellationToken))
        {
            errors["projectId"] = "Seçilen proje bulunamadı.";
        }

        return errors;
    }

    private static readonly JsonDocumentOptions StrictBody = new() { AllowDuplicateProperties = false };

    /// <summary>
    /// Gövdeyi uç nokta kendisi okur (plan 0004, R3): Minimal API bağlaması Development'ta bozuk
    /// JSON'da istisna fırlatıp geliştirici hata sayfasına düşebilir. Bozuk, boş veya nesne olmayan
    /// gövde <c>null</c> döner. Yinelenen alanlar ayrıştırmada reddedilir: aksi halde <see cref="JsonObject"/>
    /// hatayı ilk alan erişiminde, yakalanmayan bir yerde fırlatır (500; review 1, M-1).
    /// Ayrıştırıcı alan adlarını ve metin değerlerini ancak okunurken UTF-16'ya çevirir: geçersiz UTF-8
    /// ya da tek başına surrogate kaçışı (<c>\uD800</c>) <see cref="JsonException"/> değil, ilk erişimde
    /// <see cref="InvalidOperationException"/> fırlatırdı (500; B-14). Bu yüzden ağaç burada, aynı yakalama
    /// bölgesinde bir kez baştan sona okunur; metne çevrilemeyen gövde de bozuk sayılır.
    /// </summary>
    private static async Task<JsonObject?> ReadBodyAsync(HttpRequest http, CancellationToken cancellationToken)
    {
        try
        {
            var body = await JsonNode.ParseAsync(http.Body, documentOptions: StrictBody, cancellationToken: cancellationToken) as JsonObject;
            if (body is not null) DecodeAll(body);
            return body;
        }
        catch (Exception exception) when (exception is JsonException or InvalidOperationException)
        {
            return null;
        }
    }

    /// <summary>Bütün alan adlarını ve metin değerlerini çevirir; çevrilemeyen metin burada fırlatır.</summary>
    private static void DecodeAll(JsonNode? node)
    {
        switch (node)
        {
            case JsonObject obj:
                foreach (var (_, child) in obj) DecodeAll(child);
                break;
            case JsonArray array:
                foreach (var item in array) DecodeAll(item);
                break;
            case JsonValue value when value.GetValueKind() == JsonValueKind.String:
                _ = value.GetValue<string>();
                break;
        }
    }

    /// <summary>Kod benzersizliği veritabanında; eşzamanlı oluşturmada çakışan istek kaydedilmez (G6).</summary>
    private static async Task<bool> TrySaveAsync(FlowPilotDbContext context, CancellationToken cancellationToken)
    {
        try
        {
            await context.SaveChangesAsync(cancellationToken);
            return true;
        }
        catch (DbUpdateException exception) when (
            exception.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: CodeIndex })
        {
            return false;
        }
    }

    private static IResult NotFound() =>
        Results.Problem(statusCode: StatusCodes.Status404NotFound, title: NotFoundTitle);

    private static IResult InvalidBody() =>
        Results.Problem(
            statusCode: StatusCodes.Status400BadRequest,
            title: "Geçersiz istek gövdesi",
            detail: "Gövde bir JSON nesnesi olmalıdır.");

    private static IResult Invalid(Dictionary<string, string> errors) =>
        Results.ValidationProblem(
            errors.ToDictionary(error => error.Key, error => new[] { error.Value }),
            title: "Talep doğrulanamadı");

    private static IResult CodeConflict() =>
        Results.Problem(
            statusCode: StatusCodes.Status409Conflict,
            title: "Talep kodu çakıştı",
            detail: "Aynı anda başka bir talep oluşturuldu; isteği yeniden gönderin.");
}
