using FlowPilot.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace FlowPilot.Api.Modules.Projects;

/// <summary>Projeler modülü — salt okunur uç noktalar (spec 0002, AC-4…AC-7).</summary>
public static class ProjectsEndpoints
{
    public static IEndpointRouteBuilder MapProjectsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        var projects = endpoints.MapGroup("/api/projects");

        projects.MapGet("/", async (FlowPilotDbContext context, CancellationToken cancellationToken) =>
            TypedResults.Ok(await context.Projects
                .AsNoTracking()
                .OrderBy(project => project.Code)
                .ToListAsync(cancellationToken)));

        projects.MapGet("/{id}", async (string id, FlowPilotDbContext context, CancellationToken cancellationToken) =>
        {
            var project = await context.Projects
                .AsNoTracking()
                .SingleOrDefaultAsync(candidate => candidate.Id == id, cancellationToken);

            // Gövde yalnızca standart alanları taşır; kimlik, SQL veya tip adı yansıtılmaz (AC-6).
            return project is null
                ? Results.Problem(statusCode: StatusCodes.Status404NotFound, title: "Proje bulunamadı")
                : TypedResults.Ok(project);
        });

        return endpoints;
    }
}
