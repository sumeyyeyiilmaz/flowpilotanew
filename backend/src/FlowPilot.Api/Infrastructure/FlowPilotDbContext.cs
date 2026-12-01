using FlowPilot.Api.Modules.Projects;
using Microsoft.EntityFrameworkCore;

namespace FlowPilot.Api.Infrastructure;

/// <summary>
/// Uygulamanın tek EF Core bağlamı (modüler monolit, ADR 0001). Tablo ve sütun adları snake_case;
/// şema yalnızca migration'larla değişir (docs/domain.md, hassas alan).
/// </summary>
public sealed class FlowPilotDbContext(DbContextOptions<FlowPilotDbContext> options) : DbContext(options)
{
    public DbSet<Project> Projects => Set<Project>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Project>(project =>
        {
            var allowedStatuses = string.Join(", ", Project.Statuses.Select(status => $"'{status}'"));
            project.ToTable("projects", table =>
                table.HasCheckConstraint("ck_projects_status", $"status IN ({allowedStatuses})"));

            project.HasKey(p => p.Id).HasName("pk_projects");
            project.HasIndex(p => p.Code).IsUnique().HasDatabaseName("ix_projects_code");

            project.Property(p => p.Id).HasColumnName("id").HasMaxLength(64);
            project.Property(p => p.Code).HasColumnName("code").HasMaxLength(32);
            project.Property(p => p.Name).HasColumnName("name").HasMaxLength(200);
            project.Property(p => p.Description).HasColumnName("description");
            project.Property(p => p.Owner).HasColumnName("owner").HasMaxLength(200);
            project.Property(p => p.Status).HasColumnName("status").HasMaxLength(32);
            project.Property(p => p.StartDate).HasColumnName("start_date");
            project.Property(p => p.TargetDate).HasColumnName("target_date");
        });
    }
}
