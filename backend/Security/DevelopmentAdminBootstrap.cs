using System.ComponentModel.DataAnnotations;
using Adzona.API.Data;
using Adzona.API.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Adzona.API.Security;

public sealed class BootstrapAdminOptions
{
    [Required, StringLength(150)]
    public string Name { get; init; } = string.Empty;

    [EmailAddress, StringLength(150)]
    public string? Email { get; init; }

    [StringLength(128, MinimumLength = 12)]
    public string? Password { get; init; }

    [Required, StringLength(50)]
    public string TeamId { get; init; } = string.Empty;

    [Required, StringLength(100)]
    public string TeamName { get; init; } = string.Empty;

    [StringLength(100)]
    public string Avatar { get; init; } = string.Empty;
}

public static class DevelopmentAdminBootstrap
{
    public static async Task CreateAsync(IServiceProvider services, IConfiguration configuration)
    {
        var section = configuration.GetSection("BootstrapAdmin");
        if (!section.Exists())
        {
            return;
        }

        var options = section.Get<BootstrapAdminOptions>() ?? new BootstrapAdminOptions();

        // Skip entirely if no password is configured — nothing to do
        if (string.IsNullOrWhiteSpace(options.Password))
        {
            return;
        }

        Validator.ValidateObject(options, new ValidationContext(options), validateAllProperties: true);

        var context = services.GetRequiredService<ApplicationDbContext>();
        var email = string.IsNullOrWhiteSpace(options.Email)
            ? $"{Slug(options.Name)}@{Slug(options.TeamName)}.com"
            : options.Email.Trim();
        var normalizedEmail = email.ToUpperInvariant();
        var existingMember = await context.TeamMembers.SingleOrDefaultAsync(member => member.NormalizedEmail == normalizedEmail);
        var passwordHasher = services.GetRequiredService<IPasswordHasher<TeamMember>>();
        if (existingMember is not null)
        {
            // Always reset password when a Password is configured in appsettings
            existingMember.PasswordHash = passwordHasher.HashPassword(existingMember, options.Password);
            existingMember.SecurityStamp = Guid.NewGuid().ToString("N");
            await context.SaveChangesAsync();
            return;
        }

        if (await context.Clients.AnyAsync(client => client.NormalizedEmail == normalizedEmail))
        {
            throw new InvalidOperationException("BootstrapAdmin email belongs to a client account.");
        }

        var admin = new TeamMember
        {
            Name = options.Name.Trim(),
            Email = email,
            NormalizedEmail = normalizedEmail,
            Role = AppRoles.Ceo,
            TeamId = AppTeamIds.Ceo,
            TeamName = options.TeamName,
            Avatar = options.Avatar,
            Status = "active",
            CanViewTeamPage = true,
            CanCreateTeamAccounts = true,
            CanViewAllTeams = true,
            CanManageTeam = true,
            CanManageAllTeams = true,
            CanAccessSettingsTools = true
        };
        admin.PasswordHash = passwordHasher.HashPassword(admin, options.Password);

        context.TeamMembers.Add(admin);
        await context.SaveChangesAsync();
    }

    private static string Slug(string value) =>
        new(value.Trim().ToLowerInvariant().Where(char.IsLetterOrDigit).ToArray());
}
