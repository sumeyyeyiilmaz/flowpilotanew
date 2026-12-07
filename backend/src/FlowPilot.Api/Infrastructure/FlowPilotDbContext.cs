using FlowPilot.Api.Modules.Projects;
using FlowPilot.Api.Modules.Requests;
using Microsoft.EntityFrameworkCore;

namespace FlowPilot.Api.Infrastructure;

/// <summary>
/// Uygulamanın tek EF Core bağlamı (modüler monolit, ADR 0001). Tablo ve sütun adları snake_case;
/// şema yalnızca migration'larla değişir (docs/domain.md, hassas alan).
/// </summary>
public sealed class FlowPilotDbContext(DbContextOptions<FlowPilotDbContext> options) : DbContext(options)
{
    public DbSet<Project> Projects => Set<Project>();
    public DbSet<WorkRequest> Requests => Set<WorkRequest>();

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

        modelBuilder.Entity<WorkRequest>(request =>
        {
            static string InList(IEnumerable<string> values) => string.Join(", ", values.Select(value => $"'{value}'"));
            request.ToTable("requests", table =>
            {
                table.HasCheckConstraint("ck_requests_type", $"type IN ({InList(WorkRequest.Types)})");
                table.HasCheckConstraint("ck_requests_priority", $"priority IN ({InList(WorkRequest.Priorities)})");
                table.HasCheckConstraint("ck_requests_status", $"status IN ({InList(WorkRequest.Statuses)})");
            });

            request.HasKey(r => r.Id).HasName("pk_requests");
            request.HasIndex(r => r.Code).IsUnique().HasDatabaseName("ix_requests_code");
            request.HasIndex(r => r.ProjectId).HasDatabaseName("ix_requests_project_id");
            // Yalnızca bütünlük için yabancı anahtar (BR-1; plan 0004, R2). Talepler modülü projeleri
            // bu ilişki üzerinden sorgulamaz; Projeler modülünün ProjectLookup arayüzünü kullanır.
            request.HasOne<Project>().WithMany().HasForeignKey(r => r.ProjectId)
                .HasConstraintName("fk_requests_projects").OnDelete(DeleteBehavior.Restrict);

            request.Property(r => r.Id).HasColumnName("id").HasMaxLength(64);
            request.Property(r => r.Code).HasColumnName("code").HasMaxLength(32);
            request.Property(r => r.ProjectId).HasColumnName("project_id").HasMaxLength(64);
            request.Property(r => r.Type).HasColumnName("type").HasMaxLength(16);
            request.Property(r => r.Title).HasColumnName("title").HasMaxLength(120);
            request.Property(r => r.Description).HasColumnName("description").HasMaxLength(2000);
            request.Property(r => r.Requester).HasColumnName("requester").HasMaxLength(120);
            request.Property(r => r.Priority).HasColumnName("priority").HasMaxLength(16);
            request.Property(r => r.Status).HasColumnName("status").HasMaxLength(32);
            request.Property(r => r.CreatedAt).HasColumnName("created_at");
            request.Property(r => r.UpdatedAt).HasColumnName("updated_at");
            request.Property(r => r.DueDate).HasColumnName("due_date");
            request.Property(r => r.Details).HasColumnName("details").HasColumnType("jsonb");
        });
    }
}
