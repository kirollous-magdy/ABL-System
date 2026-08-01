using Adzona.API.Data;
using Adzona.API.Models;
using Adzona.API.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Adzona.API.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class ClientAccountsController(ApplicationDbContext context) : ControllerBase
{
    [HttpGet("{clientId}")]
    public async Task<ActionResult<IEnumerable<ClientAccount>>> GetAccounts(string clientId)
    {
        if (await ResourceAuthorization.GetAuthorizedClientAsync(context, User, clientId) is null)
            return Forbid();

        return Ok(await context.ClientAccounts
            .AsNoTracking()
            .Where(a => a.ClientId == clientId)
            .OrderByDescending(a => a.CreatedAt)
            .ToListAsync());
    }

    [HttpPost]
    [Authorize(Roles = AppRoles.ClientManagers)]
    public async Task<ActionResult<ClientAccount>> PostAccount(ClientAccountCreateDto dto)
    {
        var client = await ResourceAuthorization.GetAuthorizedClientAsync(context, User, dto.ClientId, managersOnly: true);
        if (client is null)
            return Forbid();
        if (!RequestValidation.IsHttpUrl(dto.PlatformUrl))
            return BadRequest(new { error = "PlatformUrl must be an absolute HTTP or HTTPS URL." });

        var account = new ClientAccount
        {
            Id = dto.Id ?? $"acc_{Guid.NewGuid():N}"[..10],
            ClientId = client.Id,
            CompanyId = client.CompanyId,
            PlatformName = dto.PlatformName.Trim(),
            PlatformUrl = dto.PlatformUrl.Trim(),
            AddedBy = ResourceAuthorization.CurrentActorName(User),
            CreatedAt = DateTime.UtcNow
        };
        if (await context.ClientAccounts.AnyAsync(item => item.Id == account.Id))
            return Conflict(new { error = "An account with this ID already exists." });
        context.ClientAccounts.Add(account);
        await context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetAccounts), new { clientId = account.ClientId }, account);
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = AppRoles.ClientManagers)]
    public async Task<IActionResult> DeleteAccount(string id)
    {
        var account = await context.ClientAccounts.FindAsync(id);
        if (account is null) return NotFound();
        if (!await ResourceAuthorization.BelongsToClientAsync(context, User, account.ClientId, account.CompanyId, managersOnly: true))
            return Forbid();

        context.ClientAccounts.Remove(account);
        await context.SaveChangesAsync();
        return NoContent();
    }
}
