using Adzona.API.Data;
using Adzona.API.Models;
using Adzona.API.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Data.SqlClient;

namespace Adzona.API.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class TimeframesController(ApplicationDbContext context) : ControllerBase
{
    [HttpGet("{clientId}")]
    public async Task<ActionResult<TimeframeRecord>> GetTimeframe(string clientId)
    {
        if (await ResourceAuthorization.GetAuthorizedClientAsync(context, User, clientId) is null)
            return Forbid();

        var targetId = $"tf_{clientId}";
        var tf = await context.Timeframes
            .AsNoTracking()
            .OrderByDescending(t => t.UpdatedAt)
            .FirstOrDefaultAsync(t => t.ClientId == clientId || t.Id == targetId);
        return tf is null ? NotFound() : Ok(tf);
    }

    [HttpPost]
    [Authorize(Roles = AppRoles.ClientManagers)]
    public async Task<ActionResult<TimeframeRecord>> SaveTimeframe(TimeframeWriteDto dto)
    {
        var client = await ResourceAuthorization.GetAuthorizedClientAsync(context, User, dto.ClientId, managersOnly: true);
        if (client is null)
            return Forbid();
        if (dto.Type is not ("standard" or "identity"))
            return BadRequest(new { error = "Type must be standard or identity." });
        if (dto.PaymentCount is < 1 or > 3)
            return BadRequest(new { error = "PaymentCount must be between 1 and 3." });
        if (!RequestValidation.IsJson(dto.StepsJson, System.Text.Json.JsonValueKind.Array) ||
            !RequestValidation.IsJson(dto.ShootDaysJson, System.Text.Json.JsonValueKind.Array, optional: true))
            return BadRequest(new { error = "Timeline JSON fields must be arrays." });

        var targetId = $"tf_{client.Id}";
        var existing = await context.Timeframes.FindAsync(targetId)
            ?? await context.Timeframes.FirstOrDefaultAsync(t => t.ClientId == client.Id);

        if (existing is null)
        {
            var timeframe = new TimeframeRecord
            {
                Id = targetId, ClientId = client.Id, CompanyId = client.CompanyId,
                Type = dto.Type, StepsJson = dto.StepsJson, ShootDaysJson = dto.ShootDaysJson,
                IsApprovedByAM = dto.IsApprovedByAM, IsSentToClient = dto.IsSentToClient,
                PaymentCount = dto.PaymentCount, CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow
            };
            context.Timeframes.Add(timeframe);
            try
            {
                await context.SaveChangesAsync();
            }
            catch (DbUpdateException exception) when (
                exception.InnerException is SqlException { Number: 2601 or 2627 })
            {
                // Another request created this client's deterministic record first.
                context.Entry(timeframe).State = EntityState.Detached;
                existing = await context.Timeframes.SingleAsync(t => t.Id == targetId);
                Apply(dto, client, existing);
                await context.SaveChangesAsync();
                return Ok(existing);
            }
            return Ok(timeframe);
        }

        Apply(dto, client, existing);

        await context.SaveChangesAsync();
        return Ok(existing);
    }

    private static void Apply(TimeframeWriteDto dto, Client client, TimeframeRecord timeframe)
    {
        timeframe.ClientId = client.Id;
        timeframe.CompanyId = client.CompanyId;
        timeframe.Type = dto.Type;
        timeframe.StepsJson = dto.StepsJson;
        timeframe.ShootDaysJson = dto.ShootDaysJson;
        timeframe.IsApprovedByAM = dto.IsApprovedByAM;
        timeframe.IsSentToClient = dto.IsSentToClient;
        timeframe.PaymentCount = dto.PaymentCount;
        timeframe.UpdatedAt = DateTime.UtcNow;
    }
}
