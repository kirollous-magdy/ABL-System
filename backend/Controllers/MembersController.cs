using Adzona.API.Data;
using Adzona.API.Models;
using Adzona.API.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Adzona.API.Controllers;

[ApiController]
[Authorize]
[Route("api/[controller]")]
public class MembersController(
    ApplicationDbContext context,
    IPasswordHasher<TeamMember> passwordHasher) : ControllerBase
{
    [HttpGet]
    [Authorize(Roles = AppRoles.Staff)]
    public async Task<ActionResult<IEnumerable<MemberDto>>> GetMembers()
    {
        return Ok(await context.TeamMembers
            .AsNoTracking()
            .Select(member => ToDto(member))
            .ToListAsync());
    }

    [HttpPost]
    [Authorize(Roles = AppRoles.MemberManagers)]
    public async Task<ActionResult<MemberDto>> PostMember(CreateMemberRequest request)
    {
        if (!AppRoles.MemberRoles.Contains(request.Role))
        {
            return BadRequest(new { error = "Invalid member role." });
        }

        var normalizedEmail = NormalizeEmail(request.Email);
        if (await EmailExists(normalizedEmail))
        {
            return Conflict(new { error = "An account with this email already exists." });
        }

        var member = new TeamMember
        {
            Name = request.Name.Trim(),
            Role = request.Role,
            TeamId = request.TeamId,
            TeamName = request.TeamName,
            Email = request.Email.Trim(),
            NormalizedEmail = normalizedEmail,
            Workload = request.Workload,
            Avatar = request.Avatar,
            Status = request.Status,
            IsArchived = request.IsArchived,
            CanViewTeamPage = request.CanViewTeamPage,
            CanCreateTeamAccounts = request.CanCreateTeamAccounts,
            CanViewAllTeams = request.CanViewAllTeams,
            CanManageTeam = request.CanManageTeam,
            CanManageAllTeams = request.CanManageAllTeams,
            CanAccessSettingsTools = request.CanAccessSettingsTools
        };
        member.PasswordHash = passwordHasher.HashPassword(member, request.Password);

        context.TeamMembers.Add(member);
        await context.SaveChangesAsync();

        return CreatedAtAction(nameof(GetMembers), new { id = member.Id }, ToDto(member));
    }

    [HttpPut("{id:int}")]
    [Authorize(Roles = AppRoles.MemberManagers)]
    public async Task<IActionResult> PutMember(int id, UpdateMemberRequest request)
    {
        var callerId = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        if (callerId == id.ToString())
        {
            return BadRequest(new { error = "Use the profile endpoint for your own account." });
        }
        if (!AppRoles.MemberRoles.Contains(request.Role))
        {
            return BadRequest(new { error = "Invalid member role." });
        }

        var member = await context.TeamMembers.FindAsync(id);
        if (member is null)
        {
            return NotFound();
        }

        var normalizedEmail = NormalizeEmail(request.Email);
        if (!string.Equals(member.NormalizedEmail, normalizedEmail, StringComparison.Ordinal) &&
            await EmailExists(normalizedEmail))
        {
            return Conflict(new { error = "An account with this email already exists." });
        }

        member.Name = request.Name.Trim();
        member.Role = request.Role;
        member.TeamId = request.TeamId;
        member.TeamName = request.TeamName;
        member.Email = request.Email.Trim();
        member.NormalizedEmail = normalizedEmail;
        member.Workload = request.Workload;
        member.Avatar = request.Avatar;
        member.Status = request.Status;
        member.IsArchived = request.IsArchived;
        member.CanViewTeamPage = request.CanViewTeamPage;
        member.CanCreateTeamAccounts = request.CanCreateTeamAccounts;
        member.CanViewAllTeams = request.CanViewAllTeams;
        member.CanManageTeam = request.CanManageTeam;
        member.CanManageAllTeams = request.CanManageAllTeams;
        member.CanAccessSettingsTools = request.CanAccessSettingsTools;
        member.SecurityStamp = Guid.NewGuid().ToString("N");

        await context.SaveChangesAsync();
        return Ok(ToDto(member));
    }

    [HttpPut("{id:int}/password")]
    [Authorize(Roles = AppRoles.MemberManagers)]
    public async Task<IActionResult> ResetPassword(int id, ResetPasswordRequest request)
    {
        if (User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value == id.ToString())
        {
            return BadRequest(new { error = "Use the profile password endpoint for your own account." });
        }
        var member = await context.TeamMembers.FindAsync(id);
        if (member is null)
        {
            return NotFound();
        }

        member.PasswordHash = passwordHasher.HashPassword(member, request.NewPassword);
        member.SecurityStamp = Guid.NewGuid().ToString("N");
        await context.SaveChangesAsync();
        return NoContent();
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = AppRoles.MemberManagers)]
    public async Task<IActionResult> DeleteMember(int id)
    {
        if (User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value == id.ToString())
        {
            return BadRequest(new { error = "You cannot delete your own account." });
        }
        var member = await context.TeamMembers.FindAsync(id);
        if (member is null) return NotFound();
        context.TeamMembers.Remove(member);
        await context.SaveChangesAsync();
        return NoContent();
    }

    private async Task<bool> EmailExists(string normalizedEmail) =>
        await context.TeamMembers.AnyAsync(member => member.NormalizedEmail == normalizedEmail) ||
        await context.Clients.AnyAsync(client => client.NormalizedEmail == normalizedEmail);

    private static string NormalizeEmail(string email) => email.Trim().ToUpperInvariant();

    private static MemberDto ToDto(TeamMember member) => new(
        member.Id,
        member.Name,
        member.Role,
        member.TeamId,
        member.TeamName,
        member.Email,
        member.Workload,
        member.Avatar,
        member.Status,
        member.IsArchived,
        member.CanViewTeamPage,
        member.CanCreateTeamAccounts,
        member.CanViewAllTeams,
        member.CanManageTeam,
        member.CanManageAllTeams,
        member.CanAccessSettingsTools);
}
