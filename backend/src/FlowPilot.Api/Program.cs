// FlowPilot API — modüler monolit (ADR 0001). Kimlik doğrulama yok; yalnızca localhost (docs/security.md).
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails();
builder.Services.AddHealthChecks();

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();

app.MapHealthChecks("/health");

app.Run();

/// <summary>Entegrasyon testlerindeki <c>WebApplicationFactory</c> için giriş noktası.</summary>
public partial class Program;
