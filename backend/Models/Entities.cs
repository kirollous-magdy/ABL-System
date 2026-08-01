using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace Adzona.API.Models
{
    public class Company
    {
        [Key]
        [StringLength(50)]
        public string Id { get; set; } = null!;

        [Required]
        [StringLength(100)]
        public string Name { get; set; } = null!;

        [StringLength(20)]
        public string Color { get; set; } = null!;

        [StringLength(20)]
        public string Highlight { get; set; } = null!;

        [StringLength(255)]
        public string? Logo { get; set; }
    }

    public class Team
    {
        [Key]
        [StringLength(50)]
        public string Id { get; set; } = null!;

        [Required]
        [StringLength(100)]
        public string Name { get; set; } = null!;

        [StringLength(50)]
        public string Icon { get; set; } = null!;
    }

    public class Client
    {
        [Key]
        [StringLength(50)]
        public string Id { get; set; } = null!;

        [Required]
        [StringLength(150)]
        public string Name { get; set; } = null!;

        [StringLength(150)]
        public string? Email { get; set; }

        [StringLength(150)]
        [JsonIgnore]
        public string? NormalizedEmail { get; set; }

        [StringLength(500)]
        [JsonIgnore]
        public string? PasswordHash { get; set; }

        [StringLength(255)]
        public string? PlainPassword { get; set; }

        [StringLength(64)]
        [JsonIgnore]
        public string? SecurityStamp { get; set; } = Guid.NewGuid().ToString("N");

        public bool IsArchived { get; set; }

        [StringLength(255)]
        public string? Avatar { get; set; }

        public bool AllowCalendarDownload { get; set; }

        [Required]
        [StringLength(50)]
        public string CompanyId { get; set; } = null!;

        [StringLength(4000)]
        public string? AssignedBriefIdsJson { get; set; }

        [ForeignKey(nameof(CompanyId))]
        [JsonIgnore]
        public Company? Company { get; set; }
    }

    public class RequestTask
    {
        [Key]
        [StringLength(50)]
        public string Id { get; set; } = null!;

        [Required]
        [StringLength(255)]
        public string Title { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string CompanyId { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string Status { get; set; } = null!; // PENDING, IN_PROGRESS, etc.

        [Required]
        [StringLength(50)]
        public string Priority { get; set; } = null!; // High, Medium, Low

        [Required]
        [StringLength(50)]
        public string Team { get; set; } = null!;

        [StringLength(50)]
        public string? TeamId { get; set; }

        public string? AssigneesJson { get; set; } // Stored as comma-separated or JSON list of initials/IDs

        public string? AssigneeIdsJson { get; set; }

        public int Comments { get; set; } = 0;

        public int Links { get; set; } = 0;

        [StringLength(50)]
        public string? Deadline { get; set; }

        [StringLength(50)]
        public string? ClientId { get; set; }

        [StringLength(50)]
        public string? RequestId { get; set; }

        public int? PostponedHours { get; set; }

        [StringLength(50)]
        public string? OriginalDeadline { get; set; }

        [StringLength(150)]
        public string? PostponedBy { get; set; }

        public int? Quantity { get; set; }

        public string? DeliveriesJson { get; set; }

        public string? ChecklistJson { get; set; }

        [StringLength(50)]
        public string TaskType { get; set; } = "normal"; // normal, custom

        public string? ProgressNote { get; set; }

        public bool? IncludeLogo { get; set; }

        public string? AssigneeProgressJson { get; set; }

        [StringLength(100)]
        public string? CreatedAt { get; set; }

        [StringLength(100)]
        public string? AssignedAt { get; set; }

        [StringLength(100)]
        public string? StartDate { get; set; }

        [StringLength(100)]
        public string? ReceiveDate { get; set; }

        [StringLength(100)]
        public string? CompletedAt { get; set; }

        public int? AccountManagerId { get; set; }

        [StringLength(50)]
        public string? AMReceiveStatus { get; set; }

        public bool? AMApproved { get; set; }

        [StringLength(100)]
        public string? ReviewedAt { get; set; }

        [StringLength(50)]
        public string? ReviewAction { get; set; }

        public bool? NeedsEdit { get; set; }

        public string? EditDetails { get; set; }

        [StringLength(50)]
        public string? RevisionOfTaskId { get; set; }

        [StringLength(50)]
        public string? RequestNumber { get; set; }

        [StringLength(50)]
        public string? ShootId { get; set; }

        [ForeignKey(nameof(CompanyId))]
        [JsonIgnore]
        public Company? Company { get; set; }
    }

    public class ClientRequest
    {
        [Key]
        [StringLength(50)]
        public string Id { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string ClientId { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string CompanyId { get; set; } = null!;

        [Required]
        [StringLength(255)]
        public string Title { get; set; } = null!;

        [Required]
        public string Details { get; set; } = null!;

        [StringLength(500)]
        public string? Link { get; set; }

        [Required]
        [StringLength(50)]
        public string Status { get; set; } = null!;

        [Required]
        public string MessagesJson { get; set; } = null!; // JSON array of RequestMessage

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

        public bool IsClosed { get; set; }

        [ForeignKey(nameof(CompanyId))]
        [JsonIgnore]
        public Company? Company { get; set; }
    }

    public class ClientAccount
    {
        [Key]
        [StringLength(50)]
        public string Id { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string ClientId { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string CompanyId { get; set; } = null!;

        [Required]
        [StringLength(100)]
        public string PlatformName { get; set; } = null!;

        [Required]
        [StringLength(500)]
        public string PlatformUrl { get; set; } = null!;

        [Required]
        [StringLength(150)]
        public string AddedBy { get; set; } = null!;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [ForeignKey(nameof(CompanyId))]
        [JsonIgnore]
        public Company? Company { get; set; }
    }

    public class CalendarEntry
    {
        [Key]
        [StringLength(50)]
        public string Id { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string ClientId { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string CompanyId { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string Date { get; set; } = null!; // YYYY-MM-DD

        [Required]
        [StringLength(255)]
        public string Title { get; set; } = null!;

        [Required]
        public string Details { get; set; } = null!;

        [StringLength(50)]
        public string? Department { get; set; }

        [Required]
        [StringLength(150)]
        public string AddedBy { get; set; } = null!;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [ForeignKey(nameof(CompanyId))]
        [JsonIgnore]
        public Company? Company { get; set; }
    }

    public class TimeframeRecord
    {
        [Key]
        [StringLength(50)]
        public string Id { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string ClientId { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string CompanyId { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string Type { get; set; } = "standard"; // standard or identity

        [Required]
        public string StepsJson { get; set; } = null!;

        public string? ShootDaysJson { get; set; }

        public bool IsApprovedByAM { get; set; }

        public bool IsSentToClient { get; set; }

        public int PaymentCount { get; set; } = 2;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

        [ForeignKey(nameof(CompanyId))]
        [JsonIgnore]
        public Company? Company { get; set; }
    }

    public class ShootDayRecord
    {
        [Key]
        [StringLength(50)]
        public string Id { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string ClientId { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string CompanyId { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string Date { get; set; } = null!;

        [Required]
        [StringLength(255)]
        public string Title { get; set; } = null!;

        public string? Details { get; set; }

        [Required]
        [StringLength(150)]
        public string AddedBy { get; set; } = null!;

        public string? AssigneeIdsJson { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [ForeignKey(nameof(CompanyId))]
        [JsonIgnore]
        public Company? Company { get; set; }
    }

    public class BriefSubmission
    {
        [Key]
        [StringLength(50)]
        public string Id { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string BriefId { get; set; } = null!;

        [Required]
        [StringLength(255)]
        public string BriefTitle { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string ClientId { get; set; } = null!;

        [Required]
        [StringLength(150)]
        public string ClientName { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string CompanyId { get; set; } = null!;

        public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;

        [Required]
        public string AnswersJson { get; set; } = null!;

        public string? ForwardedToJson { get; set; }

        [ForeignKey(nameof(CompanyId))]
        [JsonIgnore]
        public Company? Company { get; set; }
    }

    public class Brief
    {
        [Key]
        [StringLength(50)]
        public string Id { get; set; } = null!;

        [Required]
        [StringLength(255)]
        public string Title { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string CompanyId { get; set; } = null!;

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

        [Required]
        public string PagesJson { get; set; } = null!; // Stores serialized page details

        [ForeignKey(nameof(CompanyId))]
        [JsonIgnore]
        public Company? Company { get; set; }
    }

    public class ActivityLog
    {
        [Key]
        [StringLength(50)]
        public string Id { get; set; } = null!;

        [Required]
        [StringLength(150)]
        public string User { get; set; } = null!;

        [Required]
        [StringLength(100)]
        public string Action { get; set; } = null!;

        [Required]
        public string Details { get; set; } = null!;

        [Required]
        [StringLength(100)]
        public string Time { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string Type { get; set; } = null!; // create, edit, etc.

        [Required]
        [StringLength(50)]
        public string CompanyId { get; set; } = null!;

        [ForeignKey(nameof(CompanyId))]
        [JsonIgnore]
        public Company? Company { get; set; }
    }

    public class TeamMember
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [StringLength(150)]
        public string Name { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string Role { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string TeamId { get; set; } = null!;

        [Required]
        [StringLength(100)]
        public string TeamName { get; set; } = null!;

        [Required]
        [StringLength(150)]
        public string Email { get; set; } = null!;

        public int Workload { get; set; }

        [Required]
        [StringLength(100)]
        public string Avatar { get; set; } = null!;

        [Required]
        [StringLength(50)]
        public string Status { get; set; } = null!; // active, busy, etc.

        [Required]
        [StringLength(150)]
        [JsonIgnore]
        public string NormalizedEmail { get; set; } = null!;

        [Required]
        [StringLength(500)]
        [JsonIgnore]
        public string PasswordHash { get; set; } = null!;

        [Required]
        [StringLength(64)]
        [JsonIgnore]
        public string SecurityStamp { get; set; } = Guid.NewGuid().ToString("N");

        public bool IsArchived { get; set; }

        public bool CanViewTeamPage { get; set; } = true;

        public bool CanCreateTeamAccounts { get; set; } = false;

        public bool CanViewAllTeams { get; set; } = false;

        public bool CanManageTeam { get; set; }

        public bool CanManageAllTeams { get; set; }

        public bool CanAccessSettingsTools { get; set; }
    }

    public class ClientDataRecord
    {
        [Key]
        public long Id { get; set; }

        [Required]
        [StringLength(100)]
        public string Key { get; set; } = "default";

        [StringLength(50)]
        public string? ClientId { get; set; }

        [StringLength(50)]
        public string? CompanyId { get; set; }

        [StringLength(50)]
        public string? TeamId { get; set; }

        [Required]
        [StringLength(100)]
        public string Namespace { get; set; } = null!;

        [Required]
        public string Payload { get; set; } = null!;

        public bool IsProtected { get; set; }

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }

    /// <summary>
    /// A Web Push subscription (Push API) associated with an authenticated account.
    /// One account can have multiple subscriptions across devices/browsers.
    /// Expired entries (410 Gone / 404) are removed automatically by PushService.
    /// </summary>
    public class PushSubscription
    {
        [Key]
        [StringLength(50)]
        public string Id { get; set; } = null!;

        /// <summary>
        /// Authenticated account identifier. For members it is their int Id as string;
        /// for clients it is the client Id.
        /// </summary>
        [Required]
        [StringLength(50)]
        public string UserId { get; set; } = null!;

        /// <summary>
        /// Either AuthClaims.MemberAccount or AuthClaims.ClientAccount.
        /// Disambiguates the UserId namespace (int members vs string client ids).
        /// </summary>
        [Required]
        [StringLength(20)]
        public string AccountType { get; set; } = null!;

        /// <summary>
        /// Company the subscription belongs to (only set for client accounts; null for staff).
        /// Used for audit only - delivery routing is by UserId.
        /// </summary>
        [StringLength(50)]
        public string? CompanyId { get; set; }

        /// <summary>
        /// Full PushSubscription.endpoint URL from the browser. Unique per device/install.
        /// </summary>
        [Required]
        [StringLength(500)]
        public string Endpoint { get; set; } = null!;

        /// <summary>
        /// Base64url p256dh key from subscription.keys.
        /// </summary>
        [Required]
        [StringLength(200)]
        public string P256Dh { get; set; } = null!;

        /// <summary>
        /// Base64url auth key from subscription.keys.
        /// </summary>
        [Required]
        [StringLength(50)]
        public string Auth { get; set; } = null!;

        /// <summary>
        /// User-supplied or detected platform hint: ios/android/web.
        /// </summary>
        [StringLength(20)]
        public string Platform { get; set; } = "web";

        [StringLength(150)]
        public string? DeviceLabel { get; set; }

        /// <summary>
        /// Hash of the endpoint used for fast duplicate lookups within an account.
        /// </summary>
        [StringLength(64)]
        public string EndpointHash { get; set; } = null!;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
