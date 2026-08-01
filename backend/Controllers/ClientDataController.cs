using System.Security.Claims;
using System.Text.Json;
using Adzona.API.Data;
using Adzona.API.Models;
using Adzona.API.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Adzona.API.Controllers;

[ApiController]
[Authorize]
[Route("api/client-data")]
public class ClientDataController(ApplicationDbContext context, IDataProtectionProvider protectionProvider) : ControllerBase
{
    private static readonly HashSet<string> ClientReadableNamespaces = new(StringComparer.Ordinal)
    {
        "calendar.social-links", "calendar.report-links", "reports.share-config",
        "reports.daily", "reports.weekly-campaign", "reports.questionnaires"
    };

    private static readonly HashSet<string> ClientManagedNamespaces = new(StringComparer.Ordinal)
    {
        "calendar.social-links", "calendar.report-links", "reports.share-config",
        "reports.weekly-campaign", "reports.weekly-auto-gen", "reports.questionnaires",
        "reports.daily", "reports.budget"
    };

    private static readonly HashSet<string> TeamNamespaces = new(StringComparer.Ordinal)
    {
        "teams.chat"
    };

    private static readonly HashSet<string> GlobalNamespaces = new(StringComparer.Ordinal)
    {
        "teams.analysis", "teams.groups", "company.audit"
    };

    private readonly IDataProtector _protector = protectionProvider.CreateProtector("ClientDataRecord.Payload.v1");

    [HttpGet]
    public async Task<ActionResult<ClientDataRecordDto>> Get(
        [FromQuery] string @namespace,
        [FromQuery] string key = "default",
        [FromQuery] string? clientId = null,
        [FromQuery] string? teamId = null)
    {
        var scope = await AuthorizeScope(@namespace, clientId, teamId, write: false);
        if (scope is null) return ResourceAuthorization.IsClient(User) ? Forbid() : NotFound();

        var record = await context.ClientDataRecords.AsNoTracking()
            .OrderByDescending(item => item.UpdatedAt)
            .FirstOrDefaultAsync(item =>
                item.Namespace == @namespace && item.Key == key &&
                (scope.ClientId == null || item.ClientId == scope.ClientId) &&
                (scope.CompanyId == null || item.CompanyId == scope.CompanyId) &&
                (scope.TeamId == null || item.TeamId == scope.TeamId));
        if (record is null) return NotFound();

        return Ok(ToDto(record));
    }

    [HttpPut]
    public async Task<ActionResult<ClientDataRecordDto>> Put(ClientDataRecordWriteDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Namespace) || string.IsNullOrWhiteSpace(dto.Key))
            return BadRequest(new { error = "Namespace and key are required." });

        var scope = await AuthorizeScope(dto.Namespace, dto.ClientId, dto.TeamId, write: true);
        if (scope is null) return Forbid();

        var payload = dto.Payload.GetRawText();
        if (payload.Length > 8_000_000) return BadRequest(new { error = "Payload is too large." });
        var isProtected = dto.Namespace == "calendar.social-links";
        if (isProtected) payload = _protector.Protect(payload);

        var records = await context.ClientDataRecords
            .Where(item =>
                item.Namespace == dto.Namespace && item.Key == dto.Key && item.ClientId == scope.ClientId &&
                item.CompanyId == scope.CompanyId && item.TeamId == scope.TeamId)
            .OrderByDescending(item => item.UpdatedAt)
            .ToListAsync();

        var record = records.FirstOrDefault();
        if (records.Count > 1)
        {
            context.ClientDataRecords.RemoveRange(records.Skip(1));
        }

        if (record is null)
        {
            record = new ClientDataRecord
            {
                Namespace = dto.Namespace,
                Key = dto.Key,
                ClientId = scope.ClientId,
                CompanyId = scope.CompanyId,
                TeamId = scope.TeamId
            };
            context.ClientDataRecords.Add(record);
        }

        record.Payload = payload;
        record.IsProtected = isProtected;
        record.UpdatedAt = DateTime.UtcNow;
        await context.SaveChangesAsync();
        return Ok(ToDto(record));
    }

    [HttpDelete]
    public async Task<IActionResult> Delete(
        [FromQuery] string @namespace,
        [FromQuery] string key = "default",
        [FromQuery] string? clientId = null,
        [FromQuery] string? teamId = null)
    {
        var scope = await AuthorizeScope(@namespace, clientId, teamId, write: true);
        if (scope is null) return Forbid();
        var record = await context.ClientDataRecords
            .OrderByDescending(item => item.UpdatedAt)
            .FirstOrDefaultAsync(item =>
                item.Namespace == @namespace && item.Key == key && item.ClientId == scope.ClientId &&
                item.CompanyId == scope.CompanyId && item.TeamId == scope.TeamId);
        if (record is null) return NotFound();
        context.ClientDataRecords.Remove(record);
        await context.SaveChangesAsync();
        return NoContent();
    }

    private ClientDataRecordDto ToDto(ClientDataRecord record)
    {
        var json = record.IsProtected ? _protector.Unprotect(record.Payload) : record.Payload;
        return new(record.Key, record.ClientId, record.CompanyId, record.TeamId, record.Namespace,
            JsonSerializer.Deserialize<JsonElement>(json), record.UpdatedAt);
    }

    private async Task<DataScope?> AuthorizeScope(string ns, string? clientId, string? teamId, bool write)
    {
        if (ClientManagedNamespaces.Contains(ns))
        {
            var effectiveClientId = ResourceAuthorization.CurrentClientId(User) ?? clientId;
            if (string.IsNullOrWhiteSpace(effectiveClientId)) return null;
            var client = await ResourceAuthorization.GetAuthorizedClientAsync(context, User, effectiveClientId,
                staffAllowed: true);
            if (client is null) return null;
            if (ResourceAuthorization.IsClient(User))
            {
                if (!ClientReadableNamespaces.Contains(ns) || write) return null;
                if (!await IsSharedWithClient(ns, client.Id)) return null;
            }
            else if (!CanStaffAccessClientNamespace(ns, write)) return null;
            return new(client.Id, client.CompanyId, null);
        }

        if (TeamNamespaces.Contains(ns))
        {
            if (ResourceAuthorization.IsClient(User) || string.IsNullOrWhiteSpace(teamId)) return null;
            var ownTeam = User.FindFirstValue(AuthClaims.TeamId);
            var isManager = ResourceAuthorization.IsClientManager(User);
            if (!isManager && !string.Equals(ownTeam, teamId, StringComparison.Ordinal)) return null;
            return new(null, null, teamId);
        }

        if (!GlobalNamespaces.Contains(ns) || ResourceAuthorization.IsClient(User)) return null;
        if (ns == "company.audit" && !ResourceAuthorization.IsClientManager(User)) return null;
        if (ns == "teams.groups" && write && !ResourceAuthorization.IsClientManager(User) && !User.IsInRole(AppRoles.TeamLeader)) return null;
        if (ns == "teams.analysis" && write && !ResourceAuthorization.IsClientManager(User) &&
            !(User.IsInRole(AppRoles.TeamLeader) && User.FindFirstValue(AuthClaims.TeamId) == "data-analysis")) return null;
        return new(null, null, null);
    }

    private bool CanStaffAccessClientNamespace(string ns, bool write)
    {
        if (ResourceAuthorization.IsClientManager(User)) return true;
        if (!write) return true;
        var teamId = User.FindFirstValue(AuthClaims.TeamId);
        if (ns is "reports.daily" or "reports.weekly-campaign" or "reports.weekly-auto-gen" or "reports.budget")
            return teamId == "media-buyers";
        return ClientReadableNamespaces.Contains(ns);
    }

    private async Task<bool> IsSharedWithClient(string ns, string clientId)
    {
        if (ns is "calendar.social-links" or "calendar.report-links" or "reports.share-config") return true;
        var config = await context.ClientDataRecords.AsNoTracking().SingleOrDefaultAsync(item =>
            item.Namespace == "reports.share-config" && item.Key == "default" && item.ClientId == clientId);
        if (config is null) return false;
        try
        {
            var root = JsonDocument.Parse(config.Payload).RootElement;
            var property = ns switch
            {
                "reports.daily" => "shareDaily",
                "reports.weekly-campaign" => "shareWeekly",
                "reports.questionnaires" => "shareQualitative",
                _ => string.Empty
            };
            return property.Length > 0 && root.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.True;
        }
        catch (JsonException) { return false; }
    }

    private sealed record DataScope(string? ClientId, string? CompanyId, string? TeamId);
}

public sealed record ClientDataRecordWriteDto(
    string Key, string? ClientId, string? TeamId, string Namespace, JsonElement Payload);

public sealed record ClientDataRecordDto(
    string Key, string? ClientId, string? CompanyId, string? TeamId, string Namespace,
    JsonElement Payload, DateTime UpdatedAt);
