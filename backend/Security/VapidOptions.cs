using System.ComponentModel.DataAnnotations;

namespace Adzona.API.Security;

/// <summary>
/// VAPID configuration (Voluntary Application Server Identification) for Web Push.
/// Generate keys with: dotnet run --project backend -- generate-vapid-keys
/// The public key is published to the browser (base64url). The private key stays on the server.
/// </summary>
public sealed class VapidOptions
{
    public const string SectionName = "Vapid";

    [Required]
    [StringLength(100)]
    public string Subject { get; set; } = string.Empty; // mailto: or https:// URL.

    [Required]
    [StringLength(200)]
    public string PublicKey { get; set; } = string.Empty; // base64url(uncompressed P-256 public key).

    [Required]
    [StringLength(200)]
    public string PrivateKey { get; set; } = string.Empty; // base64url(P-256 private scalar).
}
