using System.Security.Claims;
using Adzona.API.Data;
using Adzona.API.Models;
using Microsoft.EntityFrameworkCore;

namespace Adzona.API.Security;

public static class ResourceAuthorization
{
    public static bool IsClient(ClaimsPrincipal user) => user.IsInRole(AppRoles.Client);

    public static bool IsClientManager(ClaimsPrincipal user) =>
        user.IsInRole(AppRoles.Ceo) || user.IsInRole(AppRoles.AccountManager);

    public static string? CurrentClientId(ClaimsPrincipal user) =>
        IsClient(user) ? user.FindFirstValue(ClaimTypes.NameIdentifier) : null;

    public static string CurrentActorName(ClaimsPrincipal user) =>
        user.FindFirstValue(ClaimTypes.Name) ?? user.Identity?.Name ?? "Unknown user";

    public static async Task<Client?> GetAuthorizedClientAsync(
        ApplicationDbContext context,
        ClaimsPrincipal user,
        string clientId,
        bool managersOnly = false,
        bool staffAllowed = true)
    {
        if (managersOnly && !IsClientManager(user)) return null;
        if (IsClient(user) && !string.Equals(CurrentClientId(user), clientId, StringComparison.Ordinal)) return null;
        if (!IsClient(user) && !IsClientManager(user) && !staffAllowed) return null;

        return await context.Clients.AsNoTracking().FirstOrDefaultAsync(client => client.Id == clientId);
    }

    public static async Task<bool> BelongsToClientAsync(
        ApplicationDbContext context,
        ClaimsPrincipal user,
        string clientId,
        string companyId,
        bool managersOnly = false,
        bool staffAllowed = false)
    {
        var client = await GetAuthorizedClientAsync(context, user, clientId, managersOnly, staffAllowed);
        return client is not null && string.Equals(client.CompanyId, companyId, StringComparison.Ordinal);
    }
}
