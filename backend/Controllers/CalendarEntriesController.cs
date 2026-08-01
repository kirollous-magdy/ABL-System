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
public class CalendarEntriesController(ApplicationDbContext context) : ControllerBase
{
    [HttpGet("{clientId}")]
    public async Task<ActionResult<IEnumerable<CalendarEntry>>> GetCalendarEntries(string clientId)
    {
        if (await ResourceAuthorization.GetAuthorizedClientAsync(context, User, clientId) is null)
            return Forbid();

        return Ok(await context.CalendarEntries
            .AsNoTracking()
            .Where(c => c.ClientId == clientId)
            .OrderBy(c => c.Date)
            .ToListAsync());
    }

    [HttpPost]
    [Authorize(Roles = AppRoles.ClientManagers)]
    public async Task<ActionResult<CalendarEntry>> PostCalendarEntry(CalendarEntryCreateDto dto)
    {
        var client = await ResourceAuthorization.GetAuthorizedClientAsync(context, User, dto.ClientId, managersOnly: true);
        if (client is null)
            return Forbid();
        if (!RequestValidation.IsDate(dto.Date))
        {
            return BadRequest(new { error = "Date must use YYYY-MM-DD format." });
        }

        var entry = new CalendarEntry
        {
            Id = dto.Id ?? $"cal_{Guid.NewGuid():N}"[..10],
            ClientId = client.Id,
            CompanyId = client.CompanyId,
            Date = dto.Date,
            Title = dto.Title.Trim(),
            Details = dto.Details.Trim(),
            Department = dto.Department?.Trim(),
            AddedBy = ResourceAuthorization.CurrentActorName(User),
            CreatedAt = DateTime.UtcNow
        };
        if (await context.CalendarEntries.AnyAsync(item => item.Id == entry.Id))
            return Conflict(new { error = "A calendar entry with this ID already exists." });
        context.CalendarEntries.Add(entry);
        await context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetCalendarEntries), new { clientId = entry.ClientId }, entry);
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = AppRoles.ClientManagers)]
    public async Task<IActionResult> DeleteCalendarEntry(string id)
    {
        var entry = await context.CalendarEntries.FindAsync(id);
        if (entry is null) return NotFound();
        if (!await ResourceAuthorization.BelongsToClientAsync(context, User, entry.ClientId, entry.CompanyId, managersOnly: true))
            return Forbid();

        context.CalendarEntries.Remove(entry);
        await context.SaveChangesAsync();
        return NoContent();
    }

    [HttpPut("{id}")]
    [Authorize(Roles = AppRoles.ClientManagers)]
    public async Task<ActionResult<CalendarEntry>> PutCalendarEntry(string id, CalendarEntryCreateDto dto)
    {
        var entry = await context.CalendarEntries.FindAsync(id);
        if (entry is null) return NotFound();
        if (dto.ClientId != entry.ClientId ||
            !await ResourceAuthorization.BelongsToClientAsync(context, User, entry.ClientId, entry.CompanyId, managersOnly: true))
            return Forbid();
        if (!RequestValidation.IsDate(dto.Date))
            return BadRequest(new { error = "Date must use YYYY-MM-DD format." });

        entry.Date = dto.Date;
        entry.Title = dto.Title.Trim();
        entry.Details = dto.Details.Trim();
        entry.Department = dto.Department?.Trim();
        await context.SaveChangesAsync();
        return Ok(entry);
    }
}
