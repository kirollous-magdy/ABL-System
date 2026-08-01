using Adzona.API.Data;
using Adzona.API.Models;
using Adzona.API.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace Adzona.API.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class ClientsController(
    ApplicationDbContext context,
    IPasswordHasher<Client> passwordHasher) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<ClientDto>>> GetClients()
    {
        if (User.IsInRole(AppRoles.Client))
        {
            var clientId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var ownClient = await context.Clients.AsNoTracking().SingleOrDefaultAsync(client => client.Id == clientId);
            return ownClient is null ? NotFound() : Ok(new[] { ToDto(ownClient) });
        }
        return Ok(await context.Clients
            .AsNoTracking()
            .Select(client => ToDto(client))
            .ToListAsync());
    }

    [HttpPost]
    [Authorize(Roles = AppRoles.ClientManagers)]
    public async Task<ActionResult<ClientDto>> PostClient(CreateClientRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name)) return BadRequest(new { error = "Name is required." });
        var normalizedEmail = NormalizeEmail(request.Email);
        if (await EmailExists(normalizedEmail))
        {
            return Conflict(new { error = "An account with this email already exists." });
        }

        var client = new Client
        {
            Id = string.IsNullOrWhiteSpace(request.Id) ? $"c_{Guid.NewGuid():N}"[..10] : request.Id,
            Name = request.Name.Trim(),
            CompanyId = request.CompanyId,
            Email = CleanEmail(request.Email),
            NormalizedEmail = normalizedEmail,
            IsArchived = request.IsArchived,
            Avatar = request.Avatar,
            AllowCalendarDownload = request.AllowCalendarDownload,
            AssignedBriefIdsJson = request.AssignedBriefIdsJson,
            PlainPassword = request.Password
        };
        client.PasswordHash = passwordHasher.HashPassword(client, request.Password);

        context.Clients.Add(client);
        await context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetClients), new { id = client.Id }, ToDto(client));
    }

    [HttpPut("{id}")]
    [Authorize(Roles = AppRoles.ClientManagers)]
    public async Task<IActionResult> PutClient(string id, UpdateClientRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name)) return BadRequest(new { error = "Name is required." });
        var client = await context.Clients.FindAsync(id);
        if (client is null)
        {
            return NotFound();
        }

        var normalizedEmail = NormalizeEmail(request.Email);
        if (!string.Equals(client.NormalizedEmail, normalizedEmail, StringComparison.Ordinal) &&
            await EmailExists(normalizedEmail))
        {
            return Conflict(new { error = "An account with this email already exists." });
        }

        client.Name = request.Name.Trim();
        client.CompanyId = request.CompanyId;
        client.Email = CleanEmail(request.Email);
        client.NormalizedEmail = normalizedEmail;
        client.IsArchived = request.IsArchived;
        client.Avatar = request.Avatar;
        client.AllowCalendarDownload = request.AllowCalendarDownload;
        client.AssignedBriefIdsJson = request.AssignedBriefIdsJson;
        if (!string.IsNullOrWhiteSpace(request.PlainPassword))
        {
            client.PlainPassword = request.PlainPassword;
            client.PasswordHash = passwordHasher.HashPassword(client, request.PlainPassword);
        }
        client.SecurityStamp = Guid.NewGuid().ToString("N");

        await context.SaveChangesAsync();
        return Ok(ToDto(client));
    }

    [HttpPut("{id}/password")]
    [Authorize(Roles = AppRoles.ClientManagers)]
    public async Task<IActionResult> ResetPassword(string id, ResetPasswordRequest request)
    {
        var client = await context.Clients.FindAsync(id);
        if (client is null)
        {
            return NotFound();
        }

        client.PasswordHash = passwordHasher.HashPassword(client, request.NewPassword);
        client.PlainPassword = request.NewPassword;
        client.SecurityStamp = Guid.NewGuid().ToString("N");
        await context.SaveChangesAsync();
        return NoContent();
    }

    [HttpPut("{id}/archive")]
    [Authorize(Roles = AppRoles.ClientManagers)]
    public async Task<IActionResult> SetArchived(string id, SetArchivedRequest request)
    {
        var client = await context.Clients.FindAsync(id);
        if (client is null) return NotFound();

        client.IsArchived = request.IsArchived!.Value;
        client.SecurityStamp = Guid.NewGuid().ToString("N");
        await context.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = AppRoles.ClientManagers)]
    public async Task<IActionResult> DeleteClient(string id)
    {
        var client = await context.Clients.FindAsync(id);
        if (client is null) return NotFound();

        await using var transaction = await context.Database.BeginTransactionAsync();
        await context.ClientRequests.Where(item => item.ClientId == id).ExecuteDeleteAsync();
        await context.ClientAccounts.Where(item => item.ClientId == id).ExecuteDeleteAsync();
        await context.CalendarEntries.Where(item => item.ClientId == id).ExecuteDeleteAsync();
        await context.Timeframes.Where(item => item.ClientId == id).ExecuteDeleteAsync();
        await context.ShootDays.Where(item => item.ClientId == id).ExecuteDeleteAsync();
        await context.BriefSubmissions.Where(item => item.ClientId == id).ExecuteDeleteAsync();
        await context.ClientDataRecords.Where(item => item.ClientId == id).ExecuteDeleteAsync();

        // Tasks remain as the historical record of work performed for the client.
        context.Clients.Remove(client);
        await context.SaveChangesAsync();
        await transaction.CommitAsync();
        return NoContent();
    }

    private async Task<bool> EmailExists(string normalizedEmail) =>
        await context.TeamMembers.AnyAsync(member => member.NormalizedEmail == normalizedEmail) ||
        await context.Clients.AnyAsync(client => client.NormalizedEmail == normalizedEmail);

    private static string CleanEmail(string email) => email.Trim().Replace(" ", "").ToLowerInvariant();
    private static string NormalizeEmail(string email) => CleanEmail(email).ToUpperInvariant();

    private static ClientDto ToDto(Client client) => new(
        client.Id,
        client.Name,
        client.CompanyId,
        client.Email,
        client.IsArchived,
        client.Avatar,
        client.AllowCalendarDownload,
        client.AssignedBriefIdsJson,
        client.PlainPassword);
}
