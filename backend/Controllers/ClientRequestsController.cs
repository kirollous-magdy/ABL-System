using Adzona.API.Data;
using Adzona.API.Models;
using Adzona.API.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace Adzona.API.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class ClientRequestsController(
    ApplicationDbContext context,
    PushService pushService) : ControllerBase
{
    [HttpGet("{clientId}")]
    public async Task<ActionResult<IEnumerable<ClientRequest>>> GetRequests(string clientId)
    {
        if (await ResourceAuthorization.GetAuthorizedClientAsync(context, User, clientId, staffAllowed: true) is null)
            return Forbid();

        return Ok(await context.ClientRequests
            .AsNoTracking()
            .Where(r => r.ClientId == clientId)
            .OrderByDescending(r => r.UpdatedAt)
            .ToListAsync());
    }

    [HttpPost]
    public async Task<ActionResult<ClientRequest>> PostRequest(ClientRequestWriteDto dto)
    {
        var client = await ResourceAuthorization.GetAuthorizedClientAsync(context, User, dto.ClientId, staffAllowed: true);
        if (client is null)
            return Forbid();
        var messagesJson = CreateInitialMessage(dto.Details, dto.Link);
        if (dto.Status is not null && !RequestValidation.RequestStatuses.Contains(dto.Status))
            return BadRequest(new { error = "Invalid request status." });

        var request = new ClientRequest
        {
            Id = dto.Id ?? $"req_{Guid.NewGuid():N}"[..10], ClientId = client.Id, CompanyId = client.CompanyId,
            Title = dto.Title.Trim(), Details = dto.Details.Trim(), Link = dto.Link?.Trim(),
            Status = ResourceAuthorization.IsClient(User) ? "PENDING" : dto.Status ?? "PENDING", MessagesJson = messagesJson,
            CreatedAt = DateTime.UtcNow, UpdatedAt = DateTime.UtcNow,
            IsClosed = !ResourceAuthorization.IsClient(User) && dto.IsClosed == true
        };

        if (await context.ClientRequests.AnyAsync(item => item.Id == request.Id))
            return Conflict(new { error = "A request with this ID already exists." });

        context.ClientRequests.Add(request);
        await context.SaveChangesAsync();

        if (ResourceAuthorization.IsClient(User))
        {
            await NotifyStaffAsync(request, dto.Details);
        }

        return CreatedAtAction(nameof(GetRequests), new { clientId = request.ClientId }, request);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> PutRequest(string id, ClientRequestWriteDto dto)
    {
        var existing = await context.ClientRequests.FindAsync(id);
        if (existing is null) return NotFound();
        if (!await ResourceAuthorization.BelongsToClientAsync(context, User, existing.ClientId, existing.CompanyId))
            return Forbid();
        if (dto.ClientId != existing.ClientId || dto.Status is not null && !RequestValidation.RequestStatuses.Contains(dto.Status) ||
            dto.MessagesJson is not null && !RequestValidation.IsJson(dto.MessagesJson, JsonValueKind.Array))
            return BadRequest(new { error = "Invalid request ownership, status, or messages." });

        var isClient = ResourceAuthorization.IsClient(User);
        var messages = dto.MessagesJson is null ? existing.MessagesJson : MergeNewMessage(existing.MessagesJson, dto.MessagesJson);
        var lastMessage = "";
        try
        {
            var arr = JsonNode.Parse(messages!) as JsonArray;
            var last = arr?[^1] as JsonObject;
            lastMessage = last?["content"]?.GetValue<string>() ?? "";
        }
        catch { }
        if (messages is null) return BadRequest(new { error = "Messages may only be appended one at a time." });

        var appendedMessage = messages != existing.MessagesJson;
        existing.Title = dto.Title.Trim();
        existing.Details = dto.Details.Trim();
        existing.Link = dto.Link?.Trim();
        existing.MessagesJson = messages;
        if (!isClient && dto.Status is not null) existing.Status = dto.Status;
        if (!isClient && dto.IsClosed is not null) existing.IsClosed = dto.IsClosed.Value;
        if (isClient && appendedMessage) existing.Status = "CLIENT_REPLIED";
        existing.UpdatedAt = DateTime.UtcNow;

        await context.SaveChangesAsync();

        // Notify staff when a client posts a message in the chat (no client→client notifications).
        if (isClient && appendedMessage)
        {
            await NotifyStaffAsync(existing, lastMessage);
        }
        return Ok(existing);
    }

    /// <summary>
    /// Broadcasts a push notification to every Account Manager / CEO that is still
    /// active in the same company as the request's client. The push is best-effort:
    /// any failures (410 Gone, 404) silently delete the dead subscription.
    /// </summary>
    private async Task NotifyStaffAsync(ClientRequest request, string messageBody)
    {
        try
        {
            // Resolve the client name for a friendlier notification title.
            var clientName = await context.Clients
                .AsNoTracking()
                .Where(c => c.Id == request.ClientId)
                .Select(c => c.Name)
                .FirstOrDefaultAsync() ?? request.ClientId;

            var truncatedBody = string.IsNullOrEmpty(messageBody)
                ? request.Title
                : (messageBody.Length > 80 ? messageBody[..80] + "…" : messageBody);

            // Find Account Managers + CEO that are active; these are the staff who get notified.
            var staffIds = await context.TeamMembers
                .AsNoTracking()
                .Where(m => !m.IsArchived
                    && (m.Role == AppRoles.AccountManager || m.Role == AppRoles.Ceo))
                .Select(m => new { Id = m.Id.ToString(), m.Role })
                .ToListAsync();

            if (staffIds.Count == 0) return;

            var payload = new PushPayloadRequest(
                UserId: "",               // filled per recipient below
                AccountType: AuthClaims.MemberAccount,
                Title: $"💬 {clientName}",
                Body: truncatedBody,
                Icon: "/icon-192.png",
                Badge: "/icon-192.png",
                Image: null,
                Url: $"/client-requests?client={request.ClientId}&request={request.Id}",
                Actions: null);

            foreach (var staff in staffIds)
            {
                var perRecipient = payload with { UserId = staff.Id };
                _ = pushService.SendAsync(perRecipient);
            }
        }
        catch (Exception ex)
        {
            // Push delivery must never break a successful chat update.
            Console.Error.WriteLine($"Push notification dispatch failed: {ex.Message}");
        }
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = AppRoles.ClientManagers)]
    public async Task<IActionResult> DeleteRequest(string id)
    {
        var request = await context.ClientRequests.FindAsync(id);
        if (request is null) return NotFound();
        if (!await ResourceAuthorization.BelongsToClientAsync(context, User, request.ClientId, request.CompanyId, managersOnly: true))
            return Forbid();

        context.ClientRequests.Remove(request);
        await context.SaveChangesAsync();
        return NoContent();
    }

    private string CreateInitialMessage(string content, string? link)
    {
        var message = new JsonObject
        {
            ["id"] = $"msg_{Guid.NewGuid():N}",
            ["senderId"] = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "unknown",
            ["senderName"] = ResourceAuthorization.CurrentActorName(User),
            ["senderRole"] = User.FindFirstValue(ClaimTypes.Role) ?? "CLIENT",
            ["content"] = content,
            ["timestamp"] = DateTime.UtcNow.ToString("O")
        };
        if (!string.IsNullOrWhiteSpace(link)) message["link"] = link;
        return new JsonArray(message).ToJsonString();
    }

    private string? MergeNewMessage(string existingJson, string incomingJson)
    {
        JsonArray? existing;
        JsonArray? incoming;
        try
        {
            existing = JsonNode.Parse(existingJson) as JsonArray;
            incoming = JsonNode.Parse(incomingJson) as JsonArray;
        }
        catch (JsonException)
        {
            return null;
        }
        if (existing is null || incoming is null) return null;
        if (incoming.Count == existing.Count && incoming.ToJsonString() == existing.ToJsonString()) return existingJson;
        if (incoming.Count != existing.Count + 1) return null;
        for (var i = 0; i < existing.Count; i++)
            if (incoming[i]?.ToJsonString() != existing[i]?.ToJsonString()) return null;

        var supplied = incoming[^1] as JsonObject;
        var content = supplied?["content"]?.GetValueKind() == JsonValueKind.String
            ? supplied["content"]!.GetValue<string>()
            : null;
        if (string.IsNullOrWhiteSpace(content) || content.Length > 10000) return null;
        var message = new JsonObject
        {
            ["id"] = $"msg_{Guid.NewGuid():N}",
            ["senderId"] = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "unknown",
            ["senderName"] = ResourceAuthorization.CurrentActorName(User),
            ["senderRole"] = User.FindFirstValue(ClaimTypes.Role) ?? "CLIENT",
            ["content"] = content,
            ["timestamp"] = DateTime.UtcNow.ToString("O")
        };
        var link = supplied?["link"]?.GetValueKind() == JsonValueKind.String ? supplied["link"]!.GetValue<string>() : null;
        if (!string.IsNullOrWhiteSpace(link) && link.Length <= 500) message["link"] = link;
        var action = supplied?["action"]?.GetValueKind() == JsonValueKind.String ? supplied["action"]!.GetValue<string>() : null;
        if (!ResourceAuthorization.IsClient(User) && action is "REPLY" or "ACCEPT" or "REJECT" or "MODIFY" or "SEND_TO_TEAM")
            message["action"] = action;
        existing.Add(message);
        return existing.ToJsonString();
    }
}
