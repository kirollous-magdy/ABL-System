using System.ComponentModel.DataAnnotations;

namespace Adzona.API.Models;

public sealed record LoginRequest(
    [Required, StringLength(150)] string Email,
    [Required, StringLength(128, MinimumLength = 1)] string Password);

public sealed record ChangePasswordRequest(
    [Required, StringLength(128, MinimumLength = 1)] string CurrentPassword,
    [Required, StringLength(128, MinimumLength = 1)] string NewPassword);

public sealed record ResetPasswordRequest(
    [Required, StringLength(128, MinimumLength = 1)] string NewPassword);

public sealed record UpdateOwnProfileRequest(
    [Required, StringLength(150)] string Name,
    [StringLength(255)] string? Avatar);

public sealed record SetArchivedRequest([Required] bool? IsArchived);

public sealed record AuthUserDto(
    string Id,
    string AccountType,
    string Name,
    string Email,
    string Role,
    string? Avatar,
    string? TeamId,
    string? TeamName,
    string? CompanyId,
    int Workload,
    string Status,
    bool IsArchived,
    bool CanViewTeamPage,
    bool CanCreateTeamAccounts,
    bool CanViewAllTeams,
    bool CanManageTeam,
    bool CanManageAllTeams,
    bool CanAccessSettingsTools);

public sealed record MemberDto(
    int Id,
    string Name,
    string Role,
    string TeamId,
    string TeamName,
    string Email,
    int Workload,
    string Avatar,
    string Status,
    bool IsArchived,
    bool CanViewTeamPage,
    bool CanCreateTeamAccounts,
    bool CanViewAllTeams,
    bool CanManageTeam,
    bool CanManageAllTeams,
    bool CanAccessSettingsTools);

public sealed record CreateMemberRequest(
    [Required, StringLength(150)] string Name,
    [Required, StringLength(50)] string Role,
    [Required, StringLength(50)] string TeamId,
    [Required, StringLength(100)] string TeamName,
    [Required, StringLength(150)] string Email,
    [Required, StringLength(128, MinimumLength = 1)] string Password,
    int Workload,
    [Required, StringLength(100)] string Avatar,
    [Required, StringLength(50)] string Status,
    bool IsArchived,
    bool CanViewTeamPage = true,
    bool CanCreateTeamAccounts = false,
    bool CanViewAllTeams = false,
    bool CanManageTeam = false,
    bool CanManageAllTeams = false,
    bool CanAccessSettingsTools = false);

public sealed record UpdateMemberRequest(
    [Required, StringLength(150)] string Name,
    [Required, StringLength(50)] string Role,
    [Required, StringLength(50)] string TeamId,
    [Required, StringLength(100)] string TeamName,
    [Required, StringLength(150)] string Email,
    int Workload,
    [Required, StringLength(100)] string Avatar,
    [Required, StringLength(50)] string Status,
    bool IsArchived,
    bool CanViewTeamPage,
    bool CanCreateTeamAccounts,
    bool CanViewAllTeams,
    bool CanManageTeam,
    bool CanManageAllTeams,
    bool CanAccessSettingsTools);

public sealed record ClientDto(
    string Id,
    string Name,
    string CompanyId,
    string? Email,
    bool IsArchived,
    string? Avatar,
    bool AllowCalendarDownload,
    string? AssignedBriefIdsJson = null,
    string? PlainPassword = null);

public sealed record CreateClientRequest(
    [StringLength(50)] string? Id,
    [Required, StringLength(150)] string Name,
    [Required, StringLength(50)] string CompanyId,
    [Required, StringLength(150)] string Email,
    [Required, StringLength(128, MinimumLength = 1)] string Password,
    bool IsArchived = false,
    [StringLength(255)] string? Avatar = null,
    bool AllowCalendarDownload = false,
    [StringLength(4000)] string? AssignedBriefIdsJson = null);

public sealed record UpdateClientRequest(
    [Required, StringLength(150)] string Name,
    [Required, StringLength(50)] string CompanyId,
    [Required, StringLength(150)] string Email,
    bool IsArchived,
    [StringLength(255)] string? Avatar,
    bool AllowCalendarDownload,
    [StringLength(4000)] string? AssignedBriefIdsJson = null,
    [StringLength(255)] string? PlainPassword = null);
