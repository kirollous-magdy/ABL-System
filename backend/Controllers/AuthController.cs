using System.Security.Claims;
using Adzona.API.Data;
using Adzona.API.Models;
using Adzona.API.Security;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.RateLimiting;

namespace Adzona.API.Controllers;

[ApiController]
[Authorize]
[Route("api/auth")]
public class AuthController(
    ApplicationDbContext context,
    IAntiforgery antiforgery,
    IPasswordHasher<TeamMember> memberPasswordHasher,
    IPasswordHasher<Client> clientPasswordHasher) : ControllerBase
{
    [HttpGet("csrf")]
    [AllowAnonymous]
    public IActionResult Csrf()
    {
        var tokens = antiforgery.GetAndStoreTokens(HttpContext);
        return Ok(new { token = tokens.RequestToken, headerName = "X-CSRF-TOKEN" });
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("login")]
    public async Task<ActionResult<AuthUserDto>> Login(LoginRequest request)
    {
        var normalizedEmail = NormalizeEmail(request.Email);
        var member = await context.TeamMembers.SingleOrDefaultAsync(item => item.NormalizedEmail == normalizedEmail);
        if (member is not null)
        {
            var verification = memberPasswordHasher.VerifyHashedPassword(member, member.PasswordHash, request.Password);
            if (member.IsArchived || verification == PasswordVerificationResult.Failed)
            {
                return Unauthorized(new { error = "Invalid email or password." });
            }

            if (verification == PasswordVerificationResult.SuccessRehashNeeded)
            {
                member.PasswordHash = memberPasswordHasher.HashPassword(member, request.Password);
                await context.SaveChangesAsync();
            }

            var dto = ToAuthDto(member);
            await SignIn(dto);
            return Ok(dto);
        }

        var client = await context.Clients.SingleOrDefaultAsync(item => item.NormalizedEmail == normalizedEmail);
        if (client is null || client.IsArchived || string.IsNullOrEmpty(client.PasswordHash))
        {
            return Unauthorized(new { error = "Invalid email or password." });
        }

        var clientVerification = clientPasswordHasher.VerifyHashedPassword(client, client.PasswordHash, request.Password);
        if (clientVerification == PasswordVerificationResult.Failed)
        {
            return Unauthorized(new { error = "Invalid email or password." });
        }

        if (clientVerification == PasswordVerificationResult.SuccessRehashNeeded)
        {
            client.PasswordHash = clientPasswordHasher.HashPassword(client, request.Password);
            await context.SaveChangesAsync();
        }

        var clientDto = ToAuthDto(client);
        await SignIn(clientDto);
        return Ok(clientDto);
    }

    [HttpGet("me")]
    public async Task<ActionResult<AuthUserDto>> Me()
    {
        var account = await GetCurrentAccount();
        return account is null ? Unauthorized(new { error = "Account is unavailable." }) : Ok(account);
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return NoContent();
    }

    [HttpPut("profile/password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request)
    {
        var id = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var accountType = User.FindFirstValue(AuthClaims.AccountType);

        if (accountType == AuthClaims.MemberAccount && int.TryParse(id, out var memberId))
        {
            var member = await context.TeamMembers.FindAsync(memberId);
            if (member is null || memberPasswordHasher.VerifyHashedPassword(member, member.PasswordHash, request.CurrentPassword) == PasswordVerificationResult.Failed)
            {
                return BadRequest(new { error = "Current password is incorrect." });
            }

            member.PasswordHash = memberPasswordHasher.HashPassword(member, request.NewPassword);
            member.SecurityStamp = NewSecurityStamp();
            await context.SaveChangesAsync();
            await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return NoContent();
        }

        if (accountType == AuthClaims.ClientAccount && id is not null)
        {
            var client = await context.Clients.FindAsync(id);
            if (client is null || string.IsNullOrEmpty(client.PasswordHash) ||
                clientPasswordHasher.VerifyHashedPassword(client, client.PasswordHash, request.CurrentPassword) == PasswordVerificationResult.Failed)
            {
                return BadRequest(new { error = "Current password is incorrect." });
            }

            client.PasswordHash = clientPasswordHasher.HashPassword(client, request.NewPassword);
            client.SecurityStamp = NewSecurityStamp();
            await context.SaveChangesAsync();
            await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return NoContent();
        }

        return Unauthorized(new { error = "Account is unavailable." });
    }

    [HttpPut("profile")]
    public async Task<ActionResult<AuthUserDto>> UpdateProfile(UpdateOwnProfileRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name)) return BadRequest(new { error = "Name is required." });
        var id = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var accountType = User.FindFirstValue(AuthClaims.AccountType);

        if (accountType == AuthClaims.MemberAccount && int.TryParse(id, out var memberId))
        {
            var member = await context.TeamMembers.FindAsync(memberId);
            if (member is null) return Unauthorized();
            member.Name = request.Name.Trim();
            member.Avatar = request.Avatar ?? member.Avatar;
            await context.SaveChangesAsync();
            return Ok(ToAuthDto(member));
        }

        if (accountType == AuthClaims.ClientAccount && id is not null)
        {
            var client = await context.Clients.FindAsync(id);
            if (client is null) return Unauthorized();
            client.Name = request.Name.Trim();
            client.Avatar = request.Avatar;
            await context.SaveChangesAsync();
            return Ok(ToAuthDto(client));
        }

        return Unauthorized();
    }

    private async Task<AuthUserDto?> GetCurrentAccount()
    {
        var id = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var accountType = User.FindFirstValue(AuthClaims.AccountType);

        if (accountType == AuthClaims.MemberAccount && int.TryParse(id, out var memberId))
        {
            var member = await context.TeamMembers.AsNoTracking().SingleOrDefaultAsync(item => item.Id == memberId && !item.IsArchived);
            return member is null ? null : ToAuthDto(member);
        }

        if (accountType == AuthClaims.ClientAccount && id is not null)
        {
            var client = await context.Clients.AsNoTracking().SingleOrDefaultAsync(item => item.Id == id && !item.IsArchived);
            return client is null ? null : ToAuthDto(client);
        }

        return null;
    }

    private async Task SignIn(AuthUserDto account)
    {
        var claims = new List<Claim>
        {
            new Claim(ClaimTypes.NameIdentifier, account.Id),
            new Claim(ClaimTypes.Name, account.Name),
            new Claim(ClaimTypes.Email, account.Email),
            new Claim(ClaimTypes.Role, account.Role),
            new Claim(AuthClaims.AccountType, account.AccountType),
            new Claim(AuthClaims.SecurityStamp, await GetSecurityStamp(account))
        };
        if (!string.IsNullOrWhiteSpace(account.TeamId))
            claims.Add(new Claim(AuthClaims.TeamId, account.TeamId));
        var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme));
        await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal);
    }

    private static string NormalizeEmail(string email) => email.Trim().ToUpperInvariant();

    private async Task<string> GetSecurityStamp(AuthUserDto account)
    {
        if (account.AccountType == AuthClaims.MemberAccount && int.TryParse(account.Id, out var memberId))
        {
            return await context.TeamMembers
                .Where(member => member.Id == memberId)
                .Select(member => member.SecurityStamp)
                .SingleAsync();
        }

        return await context.Clients
            .Where(client => client.Id == account.Id)
            .Select(client => client.SecurityStamp)
            .SingleAsync() ?? throw new InvalidOperationException("Client account has no security stamp.");
    }

    private static string NewSecurityStamp() => Guid.NewGuid().ToString("N");

    private static AuthUserDto ToAuthDto(TeamMember member) => new(
        member.Id.ToString(), AuthClaims.MemberAccount, member.Name, member.Email, member.Role,
        member.Avatar, member.TeamId, member.TeamName, null, member.Workload, member.Status,
        member.IsArchived, member.CanViewTeamPage, member.CanCreateTeamAccounts, member.CanViewAllTeams,
        member.CanManageTeam, member.CanManageAllTeams, member.CanAccessSettingsTools);

    private static AuthUserDto ToAuthDto(Client client) => new(
        client.Id, AuthClaims.ClientAccount, client.Name, client.Email!, AppRoles.Client,
        client.Avatar, null, null, client.CompanyId, 0, "active", client.IsArchived,
        false, false, false, false, false, false);
}
