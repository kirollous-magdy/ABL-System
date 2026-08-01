using System.Security.Claims;
using System.Security.Cryptography;
using Adzona.API.Data;
using Adzona.API.Models;
using Adzona.API.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Adzona.API.Controllers;

/// <summary>
/// Manages Web Push subscriptions for the currently authenticated account.
/// The browser retrieves the VAPID public key here (GET /api/push/vapid-public-key),
/// subscribes itself via serviceWorker.pushManager.subscribe(...), and posts the
/// resulting PushSubscription to POST /api/push/subscribe. Deleting subscriptions
/// on logout / disable is done via DELETE /api/push/subscribe.
/// </summary>
[ApiController]
[Authorize]
[Route("api/push")]
public class PushSubscriptionsController(
    ApplicationDbContext context,
    IOptions<VapidOptions> vapidOptions) : ControllerBase
{
    [HttpGet("vapid-public-key")]
    [AllowAnonymous] // Public key is safe to share — it is meant for the browser.
    public IActionResult VapidPublicKey()
    {
        return Ok(new { publicKey = vapidOptions.Value.PublicKey });
    }

    [HttpPost("subscribe")]
    [Authorize(Roles = AppRoles.Staff)]
    public async Task<IActionResult> Subscribe(PushSubscribeRequest dto)
    {
        var (userId, accountType) = CurrentAccountId();
        if (userId is null) return Unauthorized();

        var companyId = await ResolveCompanyAsync(userId, accountType);

        var endpoint = dto.Endpoint.Trim();
        if (endpoint.Length > 500) return BadRequest(new { error = "Endpoint too long." });

        var endpointHash = EndpointHash(endpoint);
        var subscription = await context.PushSubscriptions
            .FirstOrDefaultAsync(sub => sub.Endpoint == endpoint);

        if (subscription is not null)
        {
            // Reattach the existing endpoint to the current account (handles re-login on the same device).
            subscription.UserId = userId;
            subscription.AccountType = accountType;
            subscription.CompanyId = companyId;
            subscription.P256Dh = dto.P256Dh;
            subscription.Auth = dto.Auth;
            subscription.Platform = string.IsNullOrWhiteSpace(dto.Platform) ? subscription.Platform : dto.Platform!;
            subscription.DeviceLabel = dto.DeviceLabel ?? subscription.DeviceLabel;
            subscription.EndpointHash = endpointHash;
            subscription.UpdatedAt = DateTime.UtcNow;
        }
        else
        {
            subscription = new PushSubscription
            {
                Id = $"push_{Guid.NewGuid():N}"[..16],
                UserId = userId,
                AccountType = accountType,
                CompanyId = companyId,
                Endpoint = endpoint,
                P256Dh = dto.P256Dh,
                Auth = dto.Auth,
                Platform = string.IsNullOrWhiteSpace(dto.Platform) ? "web" : dto.Platform!,
                DeviceLabel = dto.DeviceLabel,
                EndpointHash = endpointHash,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            };
            context.PushSubscriptions.Add(subscription);
        }

        await context.SaveChangesAsync();
        return Ok(new { id = subscription.Id });
    }

    [HttpDelete("subscribe")]
    [Authorize(Roles = AppRoles.Staff)]
    public async Task<IActionResult> Unsubscribe(PushUnsubscribeRequest dto)
    {
        var (userId, accountType) = CurrentAccountId();
        if (userId is null) return Unauthorized();

        var removed = await context.PushSubscriptions
            .Where(sub => sub.Endpoint == dto.Endpoint
                && sub.UserId == userId
                && sub.AccountType == accountType)
            .ExecuteDeleteAsync();

        return Ok(new { removed });
    }

    [HttpGet("subscriptions")]
    [Authorize(Roles = AppRoles.Staff)]
    public async Task<IActionResult> ListMySubscriptions()
    {
        var (userId, accountType) = CurrentAccountId();
        if (userId is null) return Unauthorized();

        var items = await context.PushSubscriptions
            .AsNoTracking()
            .Where(sub => sub.UserId == userId && sub.AccountType == accountType)
            .OrderByDescending(sub => sub.UpdatedAt)
            .Select(sub => new
            {
                sub.Id,
                sub.Platform,
                sub.DeviceLabel,
                sub.CreatedAt,
                sub.UpdatedAt,
            })
            .ToListAsync();
        return Ok(items);
    }

    [HttpDelete("subscriptions/{id}")]
    [Authorize(Roles = AppRoles.Staff)]
    public async Task<IActionResult> DeleteSubscription(string id)
    {
        var (userId, accountType) = CurrentAccountId();
        if (userId is null) return Unauthorized();

        var removed = await context.PushSubscriptions
            .Where(sub => sub.Id == id && sub.UserId == userId && sub.AccountType == accountType)
            .ExecuteDeleteAsync();
        return removed > 0 ? NoContent() : NotFound();
    }

    private (string? UserId, string AccountType) CurrentAccountId()
    {
        var id = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var accountType = User.FindFirstValue(AuthClaims.AccountType);
        if (string.IsNullOrEmpty(id) || string.IsNullOrEmpty(accountType)) return (null, "");
        return (id, accountType);
    }

    /// <summary>
    /// Returns the client's CompanyId (for client accounts) or null for staff.
    /// Members are not tied to a single company in the data model.
    /// </summary>
    private async Task<string?> ResolveCompanyAsync(string userId, string accountType)
    {
        if (accountType != AuthClaims.ClientAccount) return null;
        var client = await context.Clients.AsNoTracking().FirstOrDefaultAsync(item => item.Id == userId);
        return client?.CompanyId;
    }

    private static string EndpointHash(string endpoint)
    {
        var bytes = SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(endpoint));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }
}
