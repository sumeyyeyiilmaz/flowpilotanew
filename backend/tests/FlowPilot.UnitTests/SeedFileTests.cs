using FlowPilot.Api.Infrastructure.Seed;
using FlowPilot.Api.Modules.Projects;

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
}
