using Microsoft.EntityFrameworkCore;
using Adzona.API.Data;
using Adzona.API.Models;
using Adzona.API.Security;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using System.Net;
using System.Security.Claims;
using System.Threading.RateLimiting;
using System.IO;
using Sentry;

var builder = WebApplication.CreateBuilder(args);

// CLI subcommand: generate-vapid-keys. Prints a fresh VAPID key pair (base64url) to stdout,
// ready to paste into appsettings.json under the "Vapid" section. Run before the host starts.
// Must run as the very first thing so database/connection validation never blocks a local tool run.
if (args.Contains("generate-vapid-keys"))
{
    var (publicKey, privateKey) = PushService.GenerateVapidKeys();
    Console.WriteLine("VAPID key pair generated. Paste the following into appsettings.json:");
    Console.WriteLine();
    Console.WriteLine("  \"Vapid\": {");
    Console.WriteLine($"    \"Subject\": \"mailto:admin@adzona.local\",");
    Console.WriteLine($"    \"PublicKey\": \"{publicKey}\",");
    Console.WriteLine($"    \"PrivateKey\": \"{privateKey}\"");
    Console.WriteLine("  }");
    return;
}

builder.WebHost.UseSentry(options =>
{
    // DSN comes from Sentry__Dsn env var (web.config), appsettings Sentry:Dsn, or other config providers.
    // appsettings.Production.json has the DSN, so no hardcoded fallback needed here.
    var configuredDsn = builder.Configuration["Sentry:Dsn"] ?? string.Empty;
    options.Dsn = configuredDsn;
    // Helpful while wiring things up; turn off in steady-state production.
    options.Debug = builder.Configuration.GetValue("Sentry:Debug", builder.Environment.IsDevelopment());
    // 1.0 captures 100% of transactions for tracing during initial debugging;
    // drop to 0.05 in production to control volume.
    options.TracesSampleRate = builder.Configuration.GetValue("Sentry:TracesSampleRate", builder.Environment.IsProduction() ? 0.05 : 1.0);
    options.SendDefaultPii = false;
    options.AttachStacktrace = true;
    // Forward logs (e.g. ILogger.LogWarning/Error) to Sentry as breadcrumbs/events.
    options.EnableLogs = true;
});

builder.Services.AddScoped<ValidateAntiforgeryTokenFilter>();
builder.Services.AddControllers(options => options.Filters.AddService<ValidateAntiforgeryTokenFilter>());
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
var dataProtectionKeysPath = builder.Configuration["DataProtection:KeysPath"];
if (string.IsNullOrWhiteSpace(dataProtectionKeysPath))
{
    dataProtectionKeysPath = Path.Combine(builder.Environment.ContentRootPath, "App_Data", "DataProtection-Keys");
}
try
{
    if (!Directory.Exists(dataProtectionKeysPath))
    {
        Directory.CreateDirectory(dataProtectionKeysPath);
    }
}
catch
{
    dataProtectionKeysPath = Path.Combine(Path.GetTempPath(), "Adzona-DataProtection-Keys");
    try
    {
        Directory.CreateDirectory(dataProtectionKeysPath);
    }
    catch
    {
        // Fallback to temp path
    }
}
var dataProtection = builder.Services.AddDataProtection()
    .SetApplicationName("Adzona.API")
    .PersistKeysToFileSystem(new DirectoryInfo(dataProtectionKeysPath));
// DPAPI requires a loaded user profile for the app pool identity, which shared IIS
// hosts often don't provide. ProtectKeysWithDpapi() only registers the encryptor here;
// the actual failure happens later when the key ring is built, so it can't be caught
// with a try/catch at registration time. Skip DPAPI and persist keys unprotected
// instead — App_Data/DataProtection-Keys is outside wwwroot and not web-accessible.
var requireHttpsCookies = builder.Configuration.GetValue(
    "Security:RequireHttpsCookies",
    builder.Environment.IsProduction());
builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = "X-CSRF-TOKEN";
    options.Cookie.Name = requireHttpsCookies ? "__Host-Adzona.Csrf" : "Adzona.Csrf";
    options.Cookie.HttpOnly = true;
    // API is hosted on a separate subdomain from the frontend, so the cookie must be
    // sent on cross-site fetch/XHR requests. SameSite=None requires Secure (HTTPS).
    options.Cookie.SameSite = requireHttpsCookies ? SameSiteMode.None : SameSiteMode.Lax;
    options.Cookie.SecurePolicy = requireHttpsCookies
        ? CookieSecurePolicy.Always
        : CookieSecurePolicy.SameAsRequest;
});
builder.Services.AddScoped<IPasswordHasher<TeamMember>, PasswordHasher<TeamMember>>();
builder.Services.AddScoped<IPasswordHasher<Client>, PasswordHasher<Client>>();
builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = requireHttpsCookies ? "__Host-Adzona.Auth" : "Adzona.Auth";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = requireHttpsCookies ? SameSiteMode.None : SameSiteMode.Lax;
        options.Cookie.SecurePolicy = requireHttpsCookies
            ? CookieSecurePolicy.Always
            : CookieSecurePolicy.SameAsRequest;
        options.SlidingExpiration = true;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return context.Response.WriteAsJsonAsync(new { error = "Authentication required." });
        };
        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return context.Response.WriteAsJsonAsync(new { error = "Access denied." });
        };
        options.Events.OnValidatePrincipal = async context =>
        {
            var id = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
            var accountType = context.Principal?.FindFirstValue(AuthClaims.AccountType);
            var securityStamp = context.Principal?.FindFirstValue(AuthClaims.SecurityStamp);
            var role = context.Principal?.FindFirstValue(ClaimTypes.Role);
            var dbContext = context.HttpContext.RequestServices.GetRequiredService<ApplicationDbContext>();
            var isActive = accountType switch
            {
                AuthClaims.MemberAccount when int.TryParse(id, out var memberId) =>
                    await dbContext.TeamMembers.AnyAsync(member =>
                        member.Id == memberId && !member.IsArchived &&
                        member.SecurityStamp == securityStamp && member.Role == role),
                AuthClaims.ClientAccount when id is not null =>
                    await dbContext.Clients.AnyAsync(client =>
                        client.Id == id && !client.IsArchived &&
                        client.SecurityStamp == securityStamp && role == AppRoles.Client),
                _ => false
            };

            if (!isActive)
            {
                context.RejectPrincipal();
                await context.HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            }
        };
    });
builder.Services.AddAuthorization(options =>
{
    options.FallbackPolicy = new AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .Build();
});
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("login", httpContext => RateLimitPartition.GetFixedWindowLimiter(
        httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 10,
            Window = TimeSpan.FromMinutes(5),
            QueueLimit = 0,
            AutoReplenishment = true
        }));
});

// Configure Entity Framework Core with SQL Server
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(connectionString) ||
    (builder.Environment.IsProduction() && connectionString.Contains("Server=localhost", StringComparison.OrdinalIgnoreCase)) ||
    new[] { "YOUR_", "PLACEHOLDER", "CHANGE_ME", "CHANGEME" }
        .Any(marker => connectionString.Contains(marker, StringComparison.OrdinalIgnoreCase)))
{
    throw new InvalidOperationException(
        "ConnectionStrings:DefaultConnection must be configured for this environment. Set ConnectionStrings__DefaultConnection in the host; production cannot use localhost.");
}

var dbOptionsBuilder = new DbContextOptionsBuilder<ApplicationDbContext>()
    .UseSqlServer(connectionString)
    .ConfigureWarnings(warnings => warnings.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.RelationalEventId.PendingModelChangesWarning));
builder.Services.AddSingleton(dbOptionsBuilder.Options);
// Expose a factory for singletons (PushService) to spin up isolated DbContexts without
// crossing the scoped lifetime boundary. The factory resolves DbContextOptions<ApplicationDbContext>
// which is registered as a singleton above.
builder.Services.AddDbContextFactory<ApplicationDbContext>(options =>
{
    options.UseSqlServer(connectionString);
    options.ConfigureWarnings(warnings => warnings.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.RelationalEventId.PendingModelChangesWarning));
});
builder.Services.AddDbContext<ApplicationDbContext>(options =>
{
    options.UseSqlServer(connectionString);
    options.ConfigureWarnings(warnings => warnings.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.RelationalEventId.PendingModelChangesWarning));
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("ConfiguredOrigins", corsBuilder =>
    {
        var allowedOrigins = builder.Configuration
            .GetSection("Cors:AllowedOrigins")
            .Get<string[]>() ?? Array.Empty<string>();

        if (allowedOrigins.Length > 0)
        {
            corsBuilder
                .WithOrigins(allowedOrigins)
                .AllowAnyMethod()
                .AllowAnyHeader()
                .AllowCredentials();
        }
    });
});

builder.Services.AddHealthChecks()
    .AddCheck<DatabaseHealthCheck>("database", tags: ["ready"], timeout: TimeSpan.FromSeconds(10));

// VAPID (Web Push) configuration + services.
// In development we tolerate missing keys (push features stay disabled). Production must
// provide them - ValidateOnStart fails fast so misconfigured deploys never silently degrade.
var isProduction = builder.Environment.IsProduction();
builder.Services.AddOptions<VapidOptions>()
    .Bind(builder.Configuration.GetSection(VapidOptions.SectionName))
    .Validate(options => !string.IsNullOrWhiteSpace(options.Subject), "Vapid:Subject is required.")
    .Validate(options => !isProduction || (!string.IsNullOrWhiteSpace(options.PublicKey) && !string.IsNullOrWhiteSpace(options.PrivateKey)),
        "Vapid:PublicKey and Vapid:PrivateKey must be configured in production. Generate them with: dotnet run --project backend -- generate-vapid-keys")
    .ValidateOnStart();

builder.Services.AddHttpClient("web-push", client =>
{
    client.Timeout = TimeSpan.FromSeconds(20);
    client.DefaultRequestHeaders.UserAgent.ParseAdd("Adzona-WebPush/1.0");
});
builder.Services.AddSingleton<PushService>();
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor |
        ForwardedHeaders.XForwardedProto |
        ForwardedHeaders.XForwardedHost;
    options.ForwardLimit = 1;
    // IIS/Plesk is the single reverse-proxy hop in front of the application.
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

var app = builder.Build();

// Send a single startup message to Sentry so we can confirm the SDK is wired up correctly.
// This also exercises the SDK early, surfacing any DSN/network issues before real traffic.
try
{
    SentrySdk.CaptureMessage($"Adzona.API started (env={app.Environment.EnvironmentName}, version={System.Reflection.Assembly.GetExecutingAssembly().GetName().Version})", SentryLevel.Info);
}
catch
{
    // Swallow: this must never break startup.
}

await using (var startupScope = app.Services.CreateAsyncScope())
{
    var context = startupScope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    var logger = startupScope.ServiceProvider.GetRequiredService<ILogger<Program>>();
    try
    {
        if (app.Environment.IsEnvironment("Testing"))
        {
            await context.Database.EnsureCreatedAsync();
        }
        else
        {
            await context.Database.MigrateAsync();
            await DevelopmentAdminBootstrap.CreateAsync(startupScope.ServiceProvider, builder.Configuration);
        }
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "Database startup migration failed. Halting application startup.");
        throw;
    }
}

app.UseForwardedHeaders();

// IIS sub-app hosting removes /api from Request.Path. Restore it for the existing API routes.
app.Use((context, next) =>
{
    var apiPath = new PathString("/api");
    if (context.Request.PathBase.HasValue && context.Request.PathBase.Value.Equals(apiPath, StringComparison.OrdinalIgnoreCase))
    {
        context.Request.PathBase = PathString.Empty;
    }

    if (!context.Request.Path.StartsWithSegments(apiPath, StringComparison.OrdinalIgnoreCase))
        context.Request.Path = apiPath.Add(context.Request.Path);

    return next(context);
});
app.UseRouting();

var useApiContentSecurityPolicy = !app.Environment.IsDevelopment();
app.Use(async (context, next) =>
{
    context.Response.OnStarting(() =>
    {
        context.Response.Headers.TryAdd("X-Content-Type-Options", "nosniff");
        context.Response.Headers.TryAdd("X-Frame-Options", "DENY");
        context.Response.Headers.TryAdd("Referrer-Policy", "no-referrer");
        context.Response.Headers.TryAdd("Permissions-Policy", "camera=(), geolocation=(), microphone=()");
        if (useApiContentSecurityPolicy)
        {
            context.Response.Headers.TryAdd("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
        }
        return Task.CompletedTask;
    });

    await next();
});

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    app.UseExceptionHandler("/api/error");
    app.UseHsts();
}

app.UseCors("ConfiguredOrigins");
app.UseRateLimiter();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.Map("/api/error", () => Results.Problem()).AllowAnonymous().ExcludeFromDescription();
app.MapHealthChecks("/api/health/live", new HealthCheckOptions
{
    Predicate = _ => false
}).AllowAnonymous();
app.MapHealthChecks("/api/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready")
}).AllowAnonymous();

app.Run();

sealed class DatabaseHealthCheck(IServiceScopeFactory scopeFactory) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        await using var scope = scopeFactory.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

        try
        {
            return await dbContext.Database.CanConnectAsync(cancellationToken)
                ? HealthCheckResult.Healthy()
                : HealthCheckResult.Unhealthy("The database is unavailable.");
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            return HealthCheckResult.Unhealthy("The database readiness check failed.", ex);
        }
    }
}

public partial class Program;
