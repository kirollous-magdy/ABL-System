using System.ComponentModel.DataAnnotations;

namespace Adzona.API.Models;

public sealed record ClientRequestWriteDto(
    [Required, StringLength(50)] string ClientId,
    [Required, StringLength(255)] string Title,
    [Required, StringLength(10000)] string Details,
    [StringLength(500)] string? Link,
    [StringLength(50)] string? Status,
    [StringLength(100000)] string? MessagesJson,
    bool? IsClosed,
    [StringLength(50)] string? Id = null);

public sealed record ClientAccountCreateDto(
    [Required, StringLength(50)] string ClientId,
    [Required, StringLength(100)] string PlatformName,
    [Required, StringLength(500)] string PlatformUrl,
    [StringLength(50)] string? Id = null);

public sealed record CalendarEntryCreateDto(
    [Required, StringLength(50)] string ClientId,
    [Required, StringLength(50)] string Date,
    [Required, StringLength(255)] string Title,
    [Required, StringLength(10000)] string Details,
    [StringLength(50)] string? Department,
    [StringLength(50)] string? Id = null);

public sealed record TimeframeWriteDto(
    [Required, StringLength(50)] string ClientId,
    [Required, StringLength(50)] string Type,
    [Required, StringLength(100000)] string StepsJson,
    [StringLength(100000)] string? ShootDaysJson,
    bool IsApprovedByAM,
    bool IsSentToClient,
    int PaymentCount = 2);

public sealed record ShootDayCreateDto(
    [Required, StringLength(50)] string ClientId,
    [Required, StringLength(50)] string Date,
    [Required, StringLength(255)] string Title,
    [StringLength(10000)] string? Details,
    [StringLength(10000)] string? AssigneeIdsJson,
    [StringLength(50)] string? Id = null);

public sealed record BriefSubmissionWriteDto(
    [Required, StringLength(50)] string ClientId,
    [Required, StringLength(50)] string BriefId,
    [Required, StringLength(100000)] string AnswersJson,
    [StringLength(10000)] string? ForwardedToJson,
    [StringLength(50)] string? Id = null);

public sealed record ActivityCreateDto(
    [Required, StringLength(100)] string Action,
    [Required, StringLength(10000)] string Details,
    [Required, StringLength(50)] string Type,
    [Required, StringLength(50)] string CompanyId);

public sealed class TaskWriteDto
{
    [StringLength(50)] public string? Id { get; init; }
    [Required, StringLength(255)] public string Title { get; init; } = null!;
    [Required, StringLength(50)] public string CompanyId { get; init; } = null!;
    [Required, StringLength(50)] public string Status { get; init; } = null!;
    [Required, StringLength(50)] public string Priority { get; init; } = null!;
    [Required, StringLength(50)] public string Team { get; init; } = null!;
    [StringLength(50)] public string? TeamId { get; init; }
    [StringLength(10000)] public string? AssigneesJson { get; init; }
    [StringLength(10000)] public string? AssigneeIdsJson { get; init; }
    [Range(0, 1000000)] public int Comments { get; init; }
    [Range(0, 1000000)] public int Links { get; init; }
    [StringLength(50)] public string? Deadline { get; init; }
    [StringLength(50)] public string? ClientId { get; init; }
    [StringLength(50)] public string? RequestId { get; init; }
    [Range(0, 100000)] public int? PostponedHours { get; init; }
    [StringLength(50)] public string? OriginalDeadline { get; init; }
    [StringLength(150)] public string? PostponedBy { get; init; }
    [Range(0, 1000000)] public int? Quantity { get; init; }
    [StringLength(100000)] public string? DeliveriesJson { get; init; }
    [StringLength(100000)] public string? ChecklistJson { get; init; }
    [StringLength(50)] public string? TaskType { get; init; }
    [StringLength(10000)] public string? ProgressNote { get; init; }
    public bool? IncludeLogo { get; init; }
    [StringLength(100000)] public string? AssigneeProgressJson { get; init; }
    [StringLength(100)] public string? AssignedAt { get; init; }
    [StringLength(100)] public string? StartDate { get; init; }
    [StringLength(100)] public string? ReceiveDate { get; init; }
    [StringLength(100)] public string? CompletedAt { get; init; }
    public int? AccountManagerId { get; init; }
    [StringLength(50)] public string? AMReceiveStatus { get; init; }
    public bool? AMApproved { get; init; }
    [StringLength(100)] public string? ReviewedAt { get; init; }
    [StringLength(50)] public string? ReviewAction { get; init; }
    public bool? NeedsEdit { get; init; }
    [StringLength(10000)] public string? EditDetails { get; init; }
    [StringLength(50)] public string? RevisionOfTaskId { get; init; }
    [StringLength(50)] public string? RequestNumber { get; init; }
    [StringLength(50)] public string? ShootId { get; init; }
}

public sealed record TaskStatusUpdateDto([Required, StringLength(50)] string Status);

public sealed record TaskPatchDto(
    [StringLength(50)] string? Status = null,
    [StringLength(100000)] string? ChecklistJson = null,
    [StringLength(100000)] string? AssigneeProgressJson = null,
    [StringLength(100)] string? CompletedAt = null,
    [Range(0, 1000000)] int? Quantity = null,
    [StringLength(50)] string? Deadline = null,
    bool? AMApproved = null,
    bool? NeedsEdit = null,
    [StringLength(50)] string? AMReceiveStatus = null,
    [StringLength(50)] string? ReviewAction = null,
    [StringLength(100)] string? ReviewedAt = null,
    [StringLength(10000)] string? EditDetails = null,
    bool ClearReview = false,
    bool ClearCompletedAt = false);
