// FlowPilot API — modüler monolit (ADR 0001). Kimlik doğrulama yok; yalnızca localhost (docs/security.md).
using FlowPilot.Api.Infrastructure;
using FlowPilot.Api.Infrastructure.Seed;
using FlowPilot.Api.Modules.Projects;
using FlowPilot.Api.Modules.Requests;
using Microsoft.EntityFrameworkCore;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails();
// Tarihler frontend'in toISOString() biçiminde: yyyy-MM-ddTHH:mm:ss.fffZ (AC-4). Alanlar camelCase (varsayılan).
builder.Services.ConfigureHttpJsonOptions(json =>
    json.SerializerOptions.Converters.Add(new IsoDateTimeOffsetConverter()));
// Sağlık: veritabanına bağlanılabiliyor mu (AC-1). Yanıt gövdesi yalnızca "Healthy"/"Unhealthy".
builder.Services.AddHealthChecks().AddDbContextCheck<FlowPilotDbContext>("database");
// Bağlantı dizesi çalışma anında okunur: testler ve ortam değişkenleri yapılandırmayı sonradan ekler.
builder.Services.AddDbContext<FlowPilotDbContext>((services, options) =>
    options.UseNpgsql(BuildConnectionString(services.GetRequiredService<IConfiguration>())));

// Modüller arası açık arayüzler (docs/architecture.md, kural 7).
builder.Services.AddScoped<ProjectLookup>();

var app = builder.Build();

// Yalnızca Development'ta açılışta önce migration, sonra seed (spec 0002); diğer ortamlarda ikisi de yok.
if (app.Environment.IsDevelopment())
{
    using var scope = app.Services.CreateScope();
    var context = scope.ServiceProvider.GetRequiredService<FlowPilotDbContext>();
    await context.Database.MigrateAsync();
    await DevelopmentSeeder.SeedAsync(context);
}

app.UseExceptionHandler();
app.UseStatusCodePages();

app.MapHealthChecks("/health");
app.MapProjectsEndpoints();
app.MapRequestsEndpoints();

app.Run();

// Repodaki bağlantı dizesi parola taşımaz (docs/security.md); parola ayrı anahtardan gelir:
// Database:Password — ortam değişkeni Database__Password veya user-secrets.
static string BuildConnectionString(IConfiguration configuration)
{
    var connectionString = configuration.GetConnectionString("FlowPilot")
        ?? throw new InvalidOperationException(
            "Bağlantı dizesi yok: ConnectionStrings:FlowPilot (ortam değişkeni ConnectionStrings__FlowPilot).");

    var connection = new NpgsqlConnectionStringBuilder(connectionString);
    var password = configuration["Database:Password"];
    if (!string.IsNullOrEmpty(password))
    {
        connection.Password = password;
    }

    return connection.ConnectionString;
}

/// <summary>Entegrasyon testlerindeki <c>WebApplicationFactory</c> için giriş noktası.</summary>
public partial class Program;
