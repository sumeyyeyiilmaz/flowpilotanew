using FlowPilot.Api.Infrastructure.Seed;
using System.Text.Json.Nodes;
using FlowPilot.Api.Modules.Projects;
using FlowPilot.Api.Modules.Requests;

namespace FlowPilot.UnitTests;

/// <summary>Gömülü seed dosyası (AC-3, veritabanısız kısım): okunur ve şema kurallarına uyar.</summary>
public sealed class SeedFileTests
{
    [Fact]
    public void Seed_file_loads_the_five_frontend_projects_in_file_order()
    {
        var projects = DevelopmentSeeder.LoadProjects();

        Assert.Equal(["prj-101", "prj-104", "prj-107", "prj-112", "prj-115"], projects.Select(p => p.Id));
        var first = projects[0];
        Assert.Equal("PRJ-101", first.Code);
        Assert.Equal("Müşteri Portalı v2", first.Name);
        Assert.Equal("Elif A.", first.Owner);
        Assert.Equal("Aktif", first.Status);
        Assert.Equal(new DateTimeOffset(2026, 8, 4, 0, 0, 0, TimeSpan.Zero), first.StartDate);
        Assert.Equal(new DateTimeOffset(2026, 11, 28, 0, 0, 0, TimeSpan.Zero), first.TargetDate);
    }

    [Fact]
    public void Seed_projects_satisfy_schema_rules()
    {
        var projects = DevelopmentSeeder.LoadProjects();

        Assert.Equal(projects.Count, projects.Select(p => p.Id).Distinct().Count());
        Assert.Equal(projects.Count, projects.Select(p => p.Code).Distinct().Count());
        Assert.All(projects, project =>
        {
            Assert.Contains(project.Status, Project.Statuses);
            Assert.Equal(TimeSpan.Zero, project.StartDate.Offset);
            Assert.Equal(TimeSpan.Zero, project.TargetDate.Offset);
            Assert.False(string.IsNullOrWhiteSpace(project.Description));
        });
    }

    [Fact]
    public void Seed_file_loads_the_six_frontend_requests_in_file_order()
    {
        var requests = DevelopmentSeeder.LoadRequests();

        Assert.Equal(["tlp-001", "tlp-002", "tlp-003", "tlp-004", "tlp-005", "tlp-006"], requests.Select(r => r.Id));
        var first = requests[0];
        Assert.Equal("TLP-001", first.Code);
        Assert.Equal("prj-101", first.ProjectId);
        Assert.Equal("new", first.Type);
        Assert.Equal("Self-servis fatura görüntüleme", first.Title);
        Assert.Equal("Müşteri Hizmetleri Birimi", first.Requester);
        Assert.Equal("Yüksek", first.Priority);
        Assert.Equal("Analizde", first.Status);
        Assert.Equal(new DateTimeOffset(2026, 10, 6, 8, 0, 0, TimeSpan.Zero), first.CreatedAt);
        Assert.Equal(new DateTimeOffset(2026, 11, 25, 0, 0, 0, TimeSpan.Zero), first.DueDate);
        Assert.Equal("Fatura kaynaklı destek çağrılarını azaltmak.", (string?)RequestRules.ParseDetails(first.Details)["businessGoal"]);
        Assert.Null(requests.Single(r => r.Id == "tlp-004").DueDate);
    }

    [Fact]
    public void Seed_requests_satisfy_request_rules_and_reference_seed_projects()
    {
        var projectIds = DevelopmentSeeder.LoadProjects().Select(p => p.Id).ToHashSet();
        var requests = DevelopmentSeeder.LoadRequests();

        Assert.Equal(requests.Count, requests.Select(r => r.Code).Distinct().Count());
        Assert.All(requests, request =>
        {
            Assert.Contains(request.ProjectId, projectIds);
            var values = new RequestValues
            {
                ProjectId = request.ProjectId, Type = request.Type, Title = request.Title,
                Description = request.Description, Requester = request.Requester,
                Priority = request.Priority, Status = request.Status,
            };
            Assert.Empty(RequestRules.Validate(values));
            var details = RequestRules.ParseDetails(request.Details);
            var expectedFields = request.Type == "new" ? RequestRules.NewWorkDetailFields : RequestRules.ChangeDetailFields;
            Assert.Equal(expectedFields.Order(), details.Select(pair => pair.Key).Order());
            if (request.Type == "change") Assert.Contains((string?)details["impactLevel"], WorkRequest.ImpactLevels);
            Assert.Equal(TimeSpan.Zero, request.CreatedAt.Offset);
        });
    }
}
