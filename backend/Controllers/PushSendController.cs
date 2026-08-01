using Adzona.API.Models;
using Adzona.API.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Adzona.API.Controllers;

/// <summary>
/// Internal endpoint that broadcasts a push notification to a user's subscriptions.
/// Used by the staff dashboard / admin "test push" + by server-side hooks (chat, tasks).
///
///   POST /api/push/send { userId, accountType, title, body, url, ... }
///
/// Only staff (CEO/AM/TeamLeader/TeamMember) may call this directly. Programmatic
/// server-side callers (e.g. ClientRequestsController) inject PushService and call
/// PushService.SendAsync directly — no need to round-trip through HTTP.
/// </summary>
[ApiController]
[Authorize(Roles = AppRoles.Staff)]
[Route("api/push/send")]
public class PushSendController(PushService pushService) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<PushSendResult>> Send(PushPayloadRequest payload)
    {
        if (!ModelState.IsValid) return BadRequest(ModelState);
        try
        {
            var result = await pushService.SendAsync(payload, HttpContext.RequestAborted);
            return Ok(result);
        }
        catch (InvalidOperationException ex) when (ex.Message.Contains("Vapid"))
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new
            {
                error = "VAPID keys are not configured. Run: dotnet run --project backend -- generate-vapid-keys",
            });
        }
    }
}
