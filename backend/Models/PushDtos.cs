using System.ComponentModel.DataAnnotations;

namespace Adzona.API.Models;

/// <summary>
/// DTO for POST /api/push/subscribe. The browser passes the PushSubscription
/// object straight here after calling registration.pushManager.subscribe().
/// </summary>
public sealed record PushSubscribeRequest(
    [Required, StringLength(500)] string Endpoint,
    [Required, StringLength(200)] string P256Dh,
    [Required, StringLength(50)] string Auth,
    [StringLength(20)] string? Platform,
    [StringLength(150)] string? DeviceLabel);

public sealed record PushUnsubscribeRequest(
    [Required, StringLength(500)] string Endpoint);

/// <summary>
/// Internal payload sent to PushService.SendAsync. Same shape as the JSON the
/// service worker receives as event.data.json().
/// </summary>
public sealed record PushPayloadRequest(
    [Required, StringLength(50)] string UserId,
    [Required, StringLength(20)] string AccountType,
    [Required, StringLength(200)] string Title,
    [Required, StringLength(500)] string Body,
    [StringLength(255)] string? Icon = null,
    [StringLength(255)] string? Badge = null,
    [StringLength(255)] string? Image = null,
    [StringLength(255)] string? Url = null,
    PushAction[]? Actions = null);

public sealed record PushAction(
    [Required, StringLength(50)] string Action,
    [Required, StringLength(50)] string Title);

/// <summary>
/// Result of a broadcast to one user's subscriptions. Returned by POST /api/push/send.
/// </summary>
public sealed record PushSendResult(
    int Total,
    int Sent,
    int Failed,
    int RemovedOrphaned);
