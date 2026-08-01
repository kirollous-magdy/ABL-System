using Adzona.API.Data;
using Adzona.API.Models;
using Adzona.API.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;

namespace Adzona.API.Controllers;

[ApiController]
[Authorize(Roles = AppRoles.Ceo)]
[Route("api/admin/operational-data")]
public sealed class OperationalDataController(
    ApplicationDbContext context,
    IPasswordHasher<TeamMember> memberPasswordHasher,
    IPasswordHasher<Client> clientPasswordHasher) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<OperationalDataDto>> Export([FromQuery] bool includeAccounts = true)
    {
        var teamAccounts = includeAccounts
            ? await context.TeamMembers.AsNoTracking().Select(member => new TeamAccountBackupDto(
                member.Id, member.Name, member.Role, member.TeamId, member.TeamName, member.Email,
                member.NormalizedEmail, member.Workload,
                member.Avatar, member.Status, member.IsArchived, member.CanViewTeamPage,
                member.CanCreateTeamAccounts, member.CanViewAllTeams, member.CanManageTeam,
                member.CanManageAllTeams, member.CanAccessSettingsTools)).ToListAsync()
            : [];
        var clientAccounts = includeAccounts
            ? await context.Clients.AsNoTracking().Select(client => new ClientAccountBackupDto(
                client.Id, client.Name, client.CompanyId, client.Email, client.NormalizedEmail,
                client.IsArchived, client.Avatar,
                client.AllowCalendarDownload)).ToListAsync()
            : [];

        return Ok(new OperationalDataDto(
            await context.RequestTasks.AsNoTracking().ToListAsync(),
            await context.Briefs.AsNoTracking().ToListAsync(),
            await context.ActivityLogs.AsNoTracking().ToListAsync(),
            await context.ClientRequests.AsNoTracking().ToListAsync(),
            await context.ClientAccounts.AsNoTracking().ToListAsync(),
            await context.CalendarEntries.AsNoTracking().ToListAsync(),
            await context.Timeframes.AsNoTracking().ToListAsync(),
            await context.ShootDays.AsNoTracking().ToListAsync(),
            await context.BriefSubmissions.AsNoTracking().ToListAsync(),
            await context.ClientDataRecords.AsNoTracking().ToListAsync(),
            teamAccounts,
            clientAccounts));
    }

    [HttpPost("import")]
    public async Task<ActionResult<OperationalImportResult>> Import(OperationalDataDto data)
    {
        await using var transaction = await context.Database.BeginTransactionAsync();
        var result = new ImportCounter();
        var companyIds = await context.Companies.Select(company => company.Id).ToHashSetAsync();

        await ImportTeamAccounts(data.TeamAccounts ?? [], result);
        await ImportClientAccounts(data.ClientAccounts ?? [], companyIds, result);
        await ImportOperationalRecords(data, companyIds, result);

        await transaction.CommitAsync();
        return Ok(new OperationalImportResult(result.Added, result.Skipped));
    }

    [HttpDelete]
    public async Task<IActionResult> Delete()
    {
        await using var transaction = await context.Database.BeginTransactionAsync();
        await context.ActivityLogs.ExecuteDeleteAsync();
        await context.Briefs.ExecuteDeleteAsync();
        await context.RequestTasks.ExecuteDeleteAsync();
        await context.ClientRequests.ExecuteDeleteAsync();
        await context.ClientAccounts.ExecuteDeleteAsync();
        await context.CalendarEntries.ExecuteDeleteAsync();
        await context.Timeframes.ExecuteDeleteAsync();
        await context.ShootDays.ExecuteDeleteAsync();
        await context.BriefSubmissions.ExecuteDeleteAsync();
        await context.ClientDataRecords.ExecuteDeleteAsync();
        await transaction.CommitAsync();
        return NoContent();
    }

    private async Task ImportTeamAccounts(IEnumerable<TeamAccountBackupDto> accounts, ImportCounter result)
    {
        var existingIds = await context.TeamMembers.Select(member => member.Id).ToHashSetAsync();
        var existingEmails = await context.TeamMembers.Select(member => member.NormalizedEmail).ToHashSetAsync();
        existingEmails.UnionWith(await context.Clients.Where(client => client.NormalizedEmail != null).Select(client => client.NormalizedEmail!).ToListAsync());
        var additions = new List<TeamMember>();

        foreach (var account in accounts)
        {
            var normalizedEmail = (account.NormalizedEmail ?? account.Email).Trim().ToUpperInvariant();
            // Smart Conflict Resolution: If account exists on website, DO NOT overwrite password or details
            if (existingIds.Contains(account.Id) || existingEmails.Contains(normalizedEmail))
            {
                result.Skipped++;
                continue;
            }
            var member = new TeamMember
            {
                Id = account.Id,
                Name = account.Name,
                Role = account.Role == "SUPER_ADMIN" ? AppRoles.Ceo : account.Role,
                TeamId = account.TeamId,
                TeamName = account.TeamName,
                Email = account.Email,
                NormalizedEmail = normalizedEmail,
                SecurityStamp = Guid.NewGuid().ToString("N"),
                Workload = account.Workload,
                Avatar = account.Avatar,
                Status = account.Status,
                IsArchived = true,
                CanViewTeamPage = account.CanViewTeamPage,
                CanCreateTeamAccounts = account.CanCreateTeamAccounts,
                CanViewAllTeams = account.CanViewAllTeams,
                CanManageTeam = account.CanManageTeam,
                CanManageAllTeams = account.CanManageAllTeams,
                CanAccessSettingsTools = account.CanAccessSettingsTools
            };
            member.PasswordHash = memberPasswordHasher.HashPassword(member, Convert.ToBase64String(Guid.NewGuid().ToByteArray()));
            additions.Add(member);
            existingIds.Add(account.Id);
            existingEmails.Add(normalizedEmail);
            result.Added++;
        }

        if (additions.Count == 0) return;
        await context.Database.ExecuteSqlRawAsync("SET IDENTITY_INSERT [TeamMembers] ON;");
        try
        {
            context.TeamMembers.AddRange(additions);
            await context.SaveChangesAsync();
        }
        finally
        {
            await context.Database.ExecuteSqlRawAsync("SET IDENTITY_INSERT [TeamMembers] OFF;");
        }
    }

    private async Task ImportClientAccounts(IEnumerable<ClientAccountBackupDto> accounts, HashSet<string> companyIds, ImportCounter result)
    {
        var existingIds = await context.Clients.Select(client => client.Id).ToHashSetAsync();
        var existingEmails = await context.TeamMembers.Select(member => member.NormalizedEmail).ToHashSetAsync();
        existingEmails.UnionWith(await context.Clients.Where(client => client.NormalizedEmail != null).Select(client => client.NormalizedEmail!).ToListAsync());

        foreach (var account in accounts)
        {
            var normalizedEmail = account.NormalizedEmail?.Trim().ToUpperInvariant();
            // Smart Conflict Resolution: Keep current platform credentials/data if already present
            if (existingIds.Contains(account.Id) || !companyIds.Contains(account.CompanyId) ||
                (normalizedEmail is not null && existingEmails.Contains(normalizedEmail)))
            {
                result.Skipped++;
                continue;
            }
            var client = new Client
            {
                Id = account.Id,
                Name = account.Name,
                CompanyId = account.CompanyId,
                Email = account.Email,
                NormalizedEmail = normalizedEmail,
                SecurityStamp = Guid.NewGuid().ToString("N"),
                IsArchived = true,
                Avatar = account.Avatar,
                AllowCalendarDownload = account.AllowCalendarDownload
            };
            client.PasswordHash = clientPasswordHasher.HashPassword(client, Convert.ToBase64String(Guid.NewGuid().ToByteArray()));
            context.Clients.Add(client);
            existingIds.Add(account.Id);
            if (normalizedEmail is not null) existingEmails.Add(normalizedEmail);
            result.Added++;
        }
        await context.SaveChangesAsync();
    }

    private async Task ImportOperationalRecords(OperationalDataDto data, HashSet<string> companyIds, ImportCounter result)
    {
        var taskIds = await context.RequestTasks.Select(task => task.Id).ToHashSetAsync();
        foreach (var task in data.Tasks ?? [])
        {
            if (!taskIds.Add(task.Id) || !companyIds.Contains(task.CompanyId)) { result.Skipped++; continue; }
            task.Company = null;
            context.RequestTasks.Add(task);
            result.Added++;
        }

        var briefIds = await context.Briefs.Select(brief => brief.Id).ToHashSetAsync();
        foreach (var brief in data.Briefs ?? [])
        {
            if (!briefIds.Add(brief.Id) || !companyIds.Contains(brief.CompanyId)) { result.Skipped++; continue; }
            brief.Company = null;
            context.Briefs.Add(brief);
            result.Added++;
        }

        var activityIds = await context.ActivityLogs.Select(activity => activity.Id).ToHashSetAsync();
        foreach (var activity in data.Activities ?? [])
        {
            if (!activityIds.Add(activity.Id) || !companyIds.Contains(activity.CompanyId)) { result.Skipped++; continue; }
            activity.Company = null;
            context.ActivityLogs.Add(activity);
            result.Added++;
        }

        var requestIds = await context.ClientRequests.Select(r => r.Id).ToHashSetAsync();
        foreach (var req in data.ClientRequests ?? [])
        {
            if (!requestIds.Add(req.Id) || !companyIds.Contains(req.CompanyId)) { result.Skipped++; continue; }
            req.Company = null;
            context.ClientRequests.Add(req);
            result.Added++;
        }

        var clientAccIds = await context.ClientAccounts.Select(a => a.Id).ToHashSetAsync();
        foreach (var acc in data.SocialAccounts ?? [])
        {
            if (!clientAccIds.Add(acc.Id) || !companyIds.Contains(acc.CompanyId)) { result.Skipped++; continue; }
            acc.Company = null;
            context.ClientAccounts.Add(acc);
            result.Added++;
        }

        var calIds = await context.CalendarEntries.Select(c => c.Id).ToHashSetAsync();
        foreach (var cal in data.CalendarEntries ?? [])
        {
            if (!calIds.Add(cal.Id) || !companyIds.Contains(cal.CompanyId)) { result.Skipped++; continue; }
            cal.Company = null;
            context.CalendarEntries.Add(cal);
            result.Added++;
        }

        var tfIds = await context.Timeframes.Select(t => t.Id).ToHashSetAsync();
        foreach (var tf in data.Timeframes ?? [])
        {
            if (!tfIds.Add(tf.Id) || !companyIds.Contains(tf.CompanyId)) { result.Skipped++; continue; }
            tf.Company = null;
            context.Timeframes.Add(tf);
            result.Added++;
        }

        var shootIds = await context.ShootDays.Select(s => s.Id).ToHashSetAsync();
        foreach (var shoot in data.ShootDays ?? [])
        {
            if (!shootIds.Add(shoot.Id) || !companyIds.Contains(shoot.CompanyId)) { result.Skipped++; continue; }
            shoot.Company = null;
            context.ShootDays.Add(shoot);
            result.Added++;
        }

        var subIds = await context.BriefSubmissions.Select(s => s.Id).ToHashSetAsync();
        foreach (var sub in data.BriefSubmissions ?? [])
        {
            if (!subIds.Add(sub.Id) || !companyIds.Contains(sub.CompanyId)) { result.Skipped++; continue; }
            sub.Company = null;
            context.BriefSubmissions.Add(sub);
            result.Added++;
        }

        var clientDataKeys = await context.ClientDataRecords
            .Select(record => new { record.Namespace, record.Key, record.ClientId, record.CompanyId, record.TeamId })
            .ToListAsync();
        foreach (var record in data.ClientDataRecords ?? [])
        {
            var exists = clientDataKeys.Any(key => key.Namespace == record.Namespace && key.Key == record.Key &&
                key.ClientId == record.ClientId && key.CompanyId == record.CompanyId && key.TeamId == record.TeamId);
            var hasValidCompany = record.CompanyId is null || companyIds.Contains(record.CompanyId);
            if (exists || !hasValidCompany) { result.Skipped++; continue; }
            record.Id = 0;
            context.ClientDataRecords.Add(record);
            clientDataKeys.Add(new { record.Namespace, record.Key, record.ClientId, record.CompanyId, record.TeamId });
            result.Added++;
        }

        await context.SaveChangesAsync();
    }

    private sealed class ImportCounter
    {
        public int Added { get; set; }
        public int Skipped { get; set; }
    }
}

public sealed record OperationalDataDto(
    List<RequestTask>? Tasks = null,
    List<Brief>? Briefs = null,
    List<ActivityLog>? Activities = null,
    List<ClientRequest>? ClientRequests = null,
    List<ClientAccount>? SocialAccounts = null,
    List<CalendarEntry>? CalendarEntries = null,
    List<TimeframeRecord>? Timeframes = null,
    List<ShootDayRecord>? ShootDays = null,
    List<BriefSubmission>? BriefSubmissions = null,
    List<ClientDataRecord>? ClientDataRecords = null,
    List<TeamAccountBackupDto>? TeamAccounts = null,
    List<ClientAccountBackupDto>? ClientAccounts = null);

public sealed record OperationalImportResult(int Added, int Skipped);

public sealed record TeamAccountBackupDto(
    int Id, string Name, string Role, string TeamId, string TeamName, string Email,
    string? NormalizedEmail, int Workload,
    string Avatar, string Status, bool IsArchived, bool CanViewTeamPage,
    bool CanCreateTeamAccounts, bool CanViewAllTeams, bool CanManageTeam,
    bool CanManageAllTeams, bool CanAccessSettingsTools);

public sealed record ClientAccountBackupDto(
    string Id, string Name, string CompanyId, string? Email, string? NormalizedEmail,
    bool IsArchived, string? Avatar,
    bool AllowCalendarDownload);
