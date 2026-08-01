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
public class BriefSubmissionsController(ApplicationDbContext context) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IEnumerable<BriefSubmission>>> GetSubmissions([FromQuery] string? clientId = null)
    {
        if (User.IsInRole(AppRoles.Client))
            clientId = ResourceAuthorization.CurrentClientId(User);
        else if (!User.IsInRole(AppRoles.Staff))
            return Forbid();

        var query = context.BriefSubmissions.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(clientId))
        {
            if (await ResourceAuthorization.GetAuthorizedClientAsync(context, User, clientId, staffAllowed: true) is null)
                return Forbid();
            query = query.Where(s => s.ClientId == clientId);
        }

        return Ok(await query.OrderByDescending(s => s.SubmittedAt).ToListAsync());
    }

    [HttpPost]
    public async Task<ActionResult<BriefSubmission>> PostSubmission(BriefSubmissionWriteDto dto)
    {
        var client = await ResourceAuthorization.GetAuthorizedClientAsync(context, User, dto.ClientId, staffAllowed: true);
        if (client is null)
            return Forbid();
        if (!RequestValidation.IsJson(dto.AnswersJson, System.Text.Json.JsonValueKind.Object) ||
            !RequestValidation.IsJson(dto.ForwardedToJson, System.Text.Json.JsonValueKind.Array, optional: true))
            return BadRequest(new { error = "Submission JSON fields have invalid formats." });
        var brief = await context.Briefs.AsNoTracking().SingleOrDefaultAsync(b => b.Id == dto.BriefId && b.CompanyId == client.CompanyId);
        if (brief is null) return BadRequest(new { error = "The brief does not belong to the client company." });

        if (!string.IsNullOrWhiteSpace(client.AssignedBriefIdsJson))
        {
            try
            {
                var assignedIds = System.Text.Json.JsonSerializer.Deserialize<string[]>(client.AssignedBriefIdsJson);
                if (assignedIds is not null && assignedIds.Length > 0 && !assignedIds.Contains(brief.Id))
                {
                    return BadRequest(new { error = "The brief is not assigned to this client." });
                }
            }
            catch (System.Text.Json.JsonException) { }
        }

        var submission = new BriefSubmission
        {
            Id = dto.Id ?? $"sub_{Guid.NewGuid():N}"[..10], BriefId = brief.Id, BriefTitle = brief.Title,
            ClientId = client.Id, ClientName = client.Name, CompanyId = client.CompanyId,
            SubmittedAt = DateTime.UtcNow, AnswersJson = dto.AnswersJson,
            ForwardedToJson = ResourceAuthorization.IsClient(User) ? null : dto.ForwardedToJson
        };
        if (await context.BriefSubmissions.AnyAsync(item => item.Id == submission.Id))
            return Conflict(new { error = "A submission with this ID already exists." });
        context.BriefSubmissions.Add(submission);
        await context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetSubmissions), new { clientId = submission.ClientId }, submission);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> PutSubmission(string id, BriefSubmissionWriteDto dto)
    {
        var existing = await context.BriefSubmissions.FindAsync(id);
        if (existing is null) return NotFound();
        if (!await ResourceAuthorization.BelongsToClientAsync(context, User, existing.ClientId, existing.CompanyId))
            return Forbid();
        if (dto.ClientId != existing.ClientId || !RequestValidation.IsJson(dto.AnswersJson, System.Text.Json.JsonValueKind.Object) ||
            !RequestValidation.IsJson(dto.ForwardedToJson, System.Text.Json.JsonValueKind.Array, optional: true))
            return BadRequest(new { error = "Invalid submission ownership or JSON format." });

        if (ResourceAuthorization.IsClient(User))
            existing.AnswersJson = dto.AnswersJson;
        else
            existing.ForwardedToJson = dto.ForwardedToJson;

        await context.SaveChangesAsync();
        return Ok(existing);
    }
}
