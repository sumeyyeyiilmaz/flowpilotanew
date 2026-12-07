using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using FlowPilot.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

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

        return endpoints;
    }
}
