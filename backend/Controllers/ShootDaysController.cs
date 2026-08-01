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
public class ShootDaysController(ApplicationDbContext context) : ControllerBase
{
    [HttpGet("{clientId}")]
    public async Task<ActionResult<IEnumerable<ShootDayRecord>>> GetShootDays(string clientId)
    {
        if (await ResourceAuthorization.GetAuthorizedClientAsync(context, User, clientId) is null)
            return Forbid();

        return Ok(await context.ShootDays
            .AsNoTracking()
            .Where(s => s.ClientId == clientId)
            .OrderBy(s => s.Date)
            .ToListAsync());
    }

    [HttpPost]
    [Authorize(Roles = AppRoles.ClientManagers)]
    public async Task<ActionResult<ShootDayRecord>> PostShootDay(ShootDayCreateDto dto)
    {
        var client = await ResourceAuthorization.GetAuthorizedClientAsync(context, User, dto.ClientId, managersOnly: true);
        if (client is null)
            return Forbid();
        if (!RequestValidation.IsDate(dto.Date))
            return BadRequest(new { error = "Date must use YYYY-MM-DD format." });
        if (!RequestValidation.IsJson(dto.AssigneeIdsJson, System.Text.Json.JsonValueKind.Array, optional: true))
            return BadRequest(new { error = "AssigneeIdsJson must be a JSON array." });

        var shoot = new ShootDayRecord
        {
            Id = dto.Id ?? $"shoot_{Guid.NewGuid():N}"[..10],
            ClientId = client.Id,
            CompanyId = client.CompanyId,
            Date = dto.Date,
            Title = dto.Title.Trim(),
            Details = dto.Details?.Trim(),
            AddedBy = ResourceAuthorization.CurrentActorName(User),
            AssigneeIdsJson = dto.AssigneeIdsJson,
            CreatedAt = DateTime.UtcNow
        };
        if (await context.ShootDays.AnyAsync(item => item.Id == shoot.Id))
            return Conflict(new { error = "A shoot day with this ID already exists." });
        context.ShootDays.Add(shoot);
        await context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetShootDays), new { clientId = shoot.ClientId }, shoot);
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = AppRoles.ClientManagers)]
    public async Task<IActionResult> DeleteShootDay(string id)
    {
        var rawId = id.StartsWith("shoot_") ? id.Split('_').Length > 2 ? string.Join('_', id.Split('_').Take(2)) : id : id;
        var shoot = await context.ShootDays.FindAsync(rawId) ?? await context.ShootDays.FindAsync(id);
        if (shoot is null) return NotFound();
        if (!await ResourceAuthorization.BelongsToClientAsync(context, User, shoot.ClientId, shoot.CompanyId, managersOnly: true))
            return Forbid();

        context.ShootDays.Remove(shoot);
        await context.SaveChangesAsync();
        return NoContent();
    }
}
