using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Adzona.API.Data;
using Adzona.API.Models;
using Adzona.API.Security;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Adzona.API.Tests;

public sealed class AuthorizationAndValidationTests : IClassFixture<TestWebApplicationFactory>
{
    private readonly TestWebApplicationFactory factory;

    public AuthorizationAndValidationTests(TestWebApplicationFactory factory) => this.factory = factory;

    public static TheoryData<string> OtherClientResources => new()
    {
        "/api/ClientRequests/c3",
        "/api/ClientAccounts/c3",
        "/api/CalendarEntries/c3",
        "/api/Timeframes/c3",
        "/api/ShootDays/c3",
        "/api/BriefSubmissions?clientId=c3"
    };

    [Theory]
    [MemberData(nameof(OtherClientResources))]
    public async Task Client_cannot_access_another_clients_resources(string path)
    {
        using var client = Client("c1");

        var response = await client.GetAsync(path);

        if (path.StartsWith("/api/BriefSubmissions", StringComparison.Ordinal))
        {
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var submissions = await response.Content.ReadFromJsonAsync<List<BriefSubmission>>();
            Assert.DoesNotContain(submissions ?? [], item => item.ClientId != "c1");
        }
        else
        {
            Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        }
    }

    [Fact]
    public async Task Client_submission_list_is_always_scoped_to_itself()
    {
        await factory.SeedAsync(
            Submission("scope-c1", "c1", "Al Marai", "adzonaa"),
            Submission("scope-c3", "c3", "Netflix", "brinkaa"));
        using var client = Client("c1");

        var submissions = await client.GetFromJsonAsync<List<BriefSubmission>>("/api/BriefSubmissions");

        Assert.Contains(submissions!, item => item.Id == "scope-c1");
        Assert.DoesNotContain(submissions!, item => item.Id == "scope-c3");
    }

    [Fact]
    public async Task Team_member_cannot_see_or_modify_unassigned_task()
    {
        await factory.SeedAsync(Member(101), Task("unassigned-task", "[202]"));
        using var client = MemberClient(101);

        var tasks = await client.GetFromJsonAsync<List<RequestTask>>("/api/Tasks");
        var response = await PutWithCsrfAsync(client, "/api/Tasks/unassigned-task/status", new { status = "IN_PROGRESS" });

        Assert.DoesNotContain(tasks!, task => task.Id == "unassigned-task");
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal("PENDING", await factory.WithDbContextAsync(context => context.RequestTasks
            .Where(task => task.Id == "unassigned-task").Select(task => task.Status).SingleAsync()));
    }

    [Fact]
    public async Task Account_manager_can_create_update_archive_and_delete_client()
    {
        await factory.SeedAsync(Member(102, AppRoles.AccountManager));
        using var client = MemberClient(102, AppRoles.AccountManager);
        var id = $"managed-{Guid.NewGuid():N}"[..18];

        var create = await PostWithCsrfAsync(client, "/api/Clients", new
        {
            id,
            name = "Managed Client",
            companyId = "adzonaa",
            email = $"{id}@example.test",
            password = "LongTestPassword!1"
        });
        var update = await PutWithCsrfAsync(client, $"/api/Clients/{id}", new
        {
            name = "Updated Client",
            companyId = "adzonaa",
            email = $"{id}@example.test",
            isArchived = false,
            avatar = (string?)null,
            allowCalendarDownload = true
        });
        var archive = await PutWithCsrfAsync(client, $"/api/Clients/{id}/archive", new { isArchived = true });
        var delete = await DeleteWithCsrfAsync(client, $"/api/Clients/{id}");

        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        Assert.Equal(HttpStatusCode.OK, update.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, archive.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
    }

    [Fact]
    public async Task Task_client_company_mismatch_is_rejected()
    {
        await factory.SeedAsync(Member(103, AppRoles.AccountManager));
        using var client = MemberClient(103, AppRoles.AccountManager);

        var response = await PostWithCsrfAsync(client, "/api/Tasks", new
        {
            id = "mismatched-task",
            title = "Mismatch",
            companyId = "brinkaa",
            clientId = "c1",
            status = "PENDING",
            priority = "High",
            team = "studio",
            teamId = "studio"
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.False(await factory.WithDbContextAsync(context => context.RequestTasks.AnyAsync(task => task.Id == "mismatched-task")));
    }

    [Fact]
    public async Task Assigned_member_can_patch_progress_but_not_manager_review_fields()
    {
        await factory.SeedAsync(Member(106), Task("patch-task", "[106]"));
        using var client = MemberClient(106);

        var progress = await SendWithCsrfAsync(client, HttpMethod.Patch, "/api/Tasks/patch-task", new
        {
            status = "IN_PROGRESS",
            checklistJson = "[]"
        });
        var review = await SendWithCsrfAsync(client, HttpMethod.Patch, "/api/Tasks/patch-task", new
        {
            amApproved = true
        });

        Assert.Equal(HttpStatusCode.OK, progress.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, review.StatusCode);
    }

    [Fact]
    public async Task Account_manager_can_update_calendar_entry()
    {
        await factory.SeedAsync(
            Member(107, AppRoles.AccountManager),
            new CalendarEntry
            {
                Id = "calendar-update", ClientId = "c1", CompanyId = "adzonaa",
                Date = "2026-07-22", Title = "Before", Details = "Details", AddedBy = "Test"
            });
        using var client = MemberClient(107, AppRoles.AccountManager);

        var response = await PutWithCsrfAsync(client, "/api/CalendarEntries/calendar-update", new
        {
            clientId = "c1", date = "2026-07-23", title = "After", details = "Details", department = "Studio"
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("After", await factory.WithDbContextAsync(context => context.CalendarEntries
            .Where(entry => entry.Id == "calendar-update").Select(entry => entry.Title).SingleAsync()));
    }

    [Fact]
    public async Task Arbitrary_cors_origin_is_not_allowed()
    {
        using var client = factory.CreateClient();
        using var request = new HttpRequestMessage(HttpMethod.Options, "/api/Clients");
        request.Headers.Add("Origin", "https://attacker.example");
        request.Headers.Add("Access-Control-Request-Method", "GET");

        var response = await client.SendAsync(request);

        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Fact]
    public async Task Iis_sub_application_path_reaches_api_routes()
    {
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/health/live");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Deleting_client_preserves_tasks_and_deletes_operational_records()
    {
        await factory.SeedAsync(
            Member(104, AppRoles.AccountManager),
            new Client { Id = "delete-me", Name = "Delete Me", CompanyId = "adzonaa", SecurityStamp = "delete-stamp" },
            Task("preserved-task", "[]", "delete-me"),
            new ClientRequest { Id = "delete-request", ClientId = "delete-me", CompanyId = "adzonaa", Title = "Request", Details = "Details", Status = "PENDING", MessagesJson = "[]" },
            new ClientAccount { Id = "delete-account", ClientId = "delete-me", CompanyId = "adzonaa", PlatformName = "Platform", PlatformUrl = "https://example.test", AddedBy = "Test" },
            new CalendarEntry { Id = "delete-calendar", ClientId = "delete-me", CompanyId = "adzonaa", Date = "2026-07-22", Title = "Entry", Details = "Details", AddedBy = "Test" },
            new TimeframeRecord { Id = "delete-timeframe", ClientId = "delete-me", CompanyId = "adzonaa", Type = "standard", StepsJson = "[]" },
            new ShootDayRecord { Id = "delete-shoot", ClientId = "delete-me", CompanyId = "adzonaa", Date = "2026-07-22", Title = "Shoot", AddedBy = "Test" },
            Submission("delete-submission", "delete-me", "Delete Me", "adzonaa"),
            new ClientDataRecord { ClientId = "delete-me", CompanyId = "adzonaa", Namespace = "reports.daily", Key = "default", Payload = "[]" });
        using var client = MemberClient(104, AppRoles.AccountManager);

        var response = await DeleteWithCsrfAsync(client, "/api/Clients/delete-me");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var counts = await factory.WithDbContextAsync(async context => new
        {
            Client = await context.Clients.CountAsync(item => item.Id == "delete-me"),
            Task = await context.RequestTasks.CountAsync(item => item.Id == "preserved-task"),
            Requests = await context.ClientRequests.CountAsync(item => item.ClientId == "delete-me"),
            Accounts = await context.ClientAccounts.CountAsync(item => item.ClientId == "delete-me"),
            Calendar = await context.CalendarEntries.CountAsync(item => item.ClientId == "delete-me"),
            Timeframes = await context.Timeframes.CountAsync(item => item.ClientId == "delete-me"),
            Shoots = await context.ShootDays.CountAsync(item => item.ClientId == "delete-me"),
            Submissions = await context.BriefSubmissions.CountAsync(item => item.ClientId == "delete-me"),
            ClientData = await context.ClientDataRecords.CountAsync(item => item.ClientId == "delete-me")
        });
        Assert.Equal(0, counts.Client);
        Assert.Equal(1, counts.Task);
        Assert.Equal(0, counts.Requests + counts.Accounts + counts.Calendar + counts.Timeframes + counts.Shoots + counts.Submissions + counts.ClientData);
    }

    [Fact]
    public async Task Operational_export_never_contains_authentication_material()
    {
        await factory.SeedAsync(Member(105, AppRoles.Ceo));
        using var client = MemberClient(105, AppRoles.Ceo);

        var response = await client.GetAsync("/api/admin/operational-data?includeAccounts=true");
        var json = await response.Content.ReadAsStringAsync();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.DoesNotContain("passwordHash", json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("securityStamp", json, StringComparison.OrdinalIgnoreCase);
    }

    private HttpClient Client(string id) => factory.CreateAuthenticatedClient(id, AppRoles.Client, AuthClaims.ClientAccount);

    private HttpClient MemberClient(int id, string role = AppRoles.TeamMember) =>
        factory.CreateAuthenticatedClient(id.ToString(), role, AuthClaims.MemberAccount, "studio");

    private static TeamMember Member(int id, string role = AppRoles.TeamMember) => new()
    {
        Id = id, Name = $"Member {id}", Role = role, TeamId = "studio", TeamName = "Studio",
        Email = $"member{id}@example.test", NormalizedEmail = $"MEMBER{id}@EXAMPLE.TEST",
        PasswordHash = "not-used", SecurityStamp = $"stamp-{id}", Avatar = "avatar", Status = "active"
    };

    private static RequestTask Task(string id, string assigneeIds, string clientId = "c1") => new()
    {
        Id = id, Title = id, CompanyId = "adzonaa", ClientId = clientId, Status = "PENDING",
        Priority = "High", Team = "studio", TeamId = "studio", AssigneeIdsJson = assigneeIds
    };

    private static BriefSubmission Submission(string id, string clientId, string clientName, string companyId) => new()
    {
        Id = id, BriefId = "brief", BriefTitle = "Brief", ClientId = clientId,
        ClientName = clientName, CompanyId = companyId, AnswersJson = "{}"
    };

    private static async Task<HttpResponseMessage> PostWithCsrfAsync(HttpClient client, string path, object body) =>
        await SendWithCsrfAsync(client, HttpMethod.Post, path, body);

    private static async Task<HttpResponseMessage> PutWithCsrfAsync(HttpClient client, string path, object body) =>
        await SendWithCsrfAsync(client, HttpMethod.Put, path, body);

    private static async Task<HttpResponseMessage> DeleteWithCsrfAsync(HttpClient client, string path) =>
        await SendWithCsrfAsync(client, HttpMethod.Delete, path);

    private static async Task<HttpResponseMessage> SendWithCsrfAsync(HttpClient client, HttpMethod method, string path, object? body = null)
    {
        var token = (await client.GetFromJsonAsync<CsrfResponse>("/api/auth/csrf"))!.Token;
        using var request = new HttpRequestMessage(method, path);
        request.Headers.Add("X-CSRF-TOKEN", token);
        if (body is not null) request.Content = JsonContent.Create(body);
        return await client.SendAsync(request);
    }

    private sealed record CsrfResponse(string Token);
}
