using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Adzona.API.Data;
using Adzona.API.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace Adzona.API.Security;

/// <summary>
/// PushService sends Web Push messages (RFC 8291 + RFC 8292 + VAPID draft)
/// using only .NET 10 primitives — no third-party libraries required.
///
/// Lifecycle: registered as a singleton. Reads/writes the database via
/// <see cref="IDbContextFactory{ApplicationDbContext}"/> so each background
/// broadcast operates on a fresh, isolated DbContext instance.
///
///   1. Generates an ephemeral ECDH P-256 key pair per send.
///   2. Encrypts the JSON payload with AES-128-GCM (content-encoding: aes128gcm),
///      using a content-encryption key derived via ECDH (server ephemeral +
///      subscriber p256dh) and HKDF with the subscriber's auth secret.
///   3. Signs a VAPID JWT (ES256) with the long-lived VAPID private key.
///   4. POSTs the encrypted record to the subscriber's endpoint.
///   5. Removes subscriptions that return 404 Gone / 410 Gone (per RFC).
/// </summary>
public sealed class PushService(
    IDbContextFactory<ApplicationDbContext> dbContextFactory,
    IHttpClientFactory httpClientFactory,
    IOptions<VapidOptions> vapidOptions,
    ILogger<PushService> logger)
{
    private static readonly HashSet<int> GoneStatusCodes = new() { 404, 410 };

    private VapidOptions Options => vapidOptions.Value;

    /// <summary>
    /// Broadcasts one payload to every subscription owned by (userId, accountType).
    /// Removes expired subscriptions along the way and returns summary counts.
    /// </summary>
    public async Task<PushSendResult> SendAsync(PushPayloadRequest payload, CancellationToken cancellationToken = default)
    {
        await using var context = await dbContextFactory.CreateDbContextAsync(cancellationToken);
        var subscriptions = await context.PushSubscriptions
            .AsNoTracking()
            .Where(sub => sub.UserId == payload.UserId && sub.AccountType == payload.AccountType)
            .ToListAsync(cancellationToken);

        var removed = 0;
        var sent = 0;
        var failed = 0;
        foreach (var sub in subscriptions)
        {
            try
            {
                await SendOneAsync(sub, payload, cancellationToken);
                sent++;
            }
            catch (PushGoneException)
            {
                removed += await DeleteSubscriptionAsync(sub.Id, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                failed++;
                logger.LogWarning(ex, "Web Push send failed for subscription {Id} (endpoint={Endpoint}).", sub.Id, sub.Endpoint);
            }
        }

        return new PushSendResult(subscriptions.Count, sent, failed, removed);
    }

    /// <summary>Removes all subscriptions for the given user (e.g. when disabling notifications everywhere).</summary>
    public async Task<int> RemoveAllForUserAsync(string userId, string accountType, CancellationToken cancellationToken = default)
    {
        await using var context = await dbContextFactory.CreateDbContextAsync(cancellationToken);
        return await context.PushSubscriptions
            .Where(sub => sub.UserId == userId && sub.AccountType == accountType)
            .ExecuteDeleteAsync(cancellationToken);
    }

    private async Task SendOneAsync(PushSubscription subscription, PushPayloadRequest payload, CancellationToken cancellationToken)
    {
        var client = httpClientFactory.CreateClient("web-push");
        var token = BuildVapidJwt(subscription.Endpoint);
        var request = new HttpRequestMessage(HttpMethod.Post, subscription.Endpoint);
        request.Headers.TryAddWithoutValidation("Authorization", $"vapid t={token}, k={Options.PublicKey}");
        request.Headers.TryAddWithoutValidation("TTL", "2419200");   // 28 days.
        request.Headers.TryAddWithoutValidation("Urgency", "high");
        request.Headers.TryAddWithoutValidation("Topic", payload.Url ?? payload.Title);

        var payloadJson = JsonSerializer.Serialize(new PushEnvelope
        {
            title = payload.Title,
            body = payload.Body,
            icon = payload.Icon,
            badge = payload.Badge,
            image = payload.Image,
            url = payload.Url ?? "/",
            actions = payload.Actions,
            timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds(),
            tag = payload.Url ?? payload.Title,
        });

        var ciphertext = EncryptPayload(payloadJson, subscription.P256Dh, subscription.Auth);
        request.Content = new ByteArrayContent(ciphertext);
        request.Content.Headers.TryAddWithoutValidation("Content-Type", "application/octet-stream");
        request.Content.Headers.TryAddWithoutValidation("Content-Encoding", "aes128gcm");

        using var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken);
        if (response.IsSuccessStatusCode) return;

        if (GoneStatusCodes.Contains((int)response.StatusCode))
            throw new PushGoneException($"Subscription is gone ({(int)response.StatusCode}).");

        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        throw new PushSendFailedException($"Endpoint returned {(int)response.StatusCode}: {body}");
    }

    private async Task<int> DeleteSubscriptionAsync(string id, CancellationToken cancellationToken)
    {
        try
        {
            await using var context = await dbContextFactory.CreateDbContextAsync(cancellationToken);
            return await context.PushSubscriptions.Where(sub => sub.Id == id).ExecuteDeleteAsync(cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Failed to delete expired push subscription {Id}.", id);
            return 0;
        }
    }

    /// <summary>
    /// Builds the VAPID JWT (RFC 8292). Header is ES256; claims are aud/exp/sub.
    /// The signing input is "header.payload" and the JWS signature is raw R||S (no DER).
    /// </summary>
    private string BuildVapidJwt(string endpoint)
    {
        var endpointUri = new Uri(endpoint);
        var audience = $"{endpointUri.Scheme}://{endpointUri.Host}";

        var headerJson = JsonSerializer.Serialize(new { typ = "JWT", alg = "ES256" });
        var claimsJson = JsonSerializer.Serialize(new
        {
            aud = audience,
            exp = DateTimeOffset.UtcNow.AddHours(12).ToUnixTimeSeconds(),
            sub = Options.Subject,
        });

        var signingInput = $"{Base64UrlEncode(Encoding.UTF8.GetBytes(headerJson))}.{Base64UrlEncode(Encoding.UTF8.GetBytes(claimsJson))}";
        using var ecdsa = ECDsa.Create();
        ecdsa.ImportECPrivateKey(Base64UrlDecode(Options.PrivateKey), out _);
        var signature = ecdsa.SignData(Encoding.UTF8.GetBytes(signingInput), HashAlgorithmName.SHA256);
        return $"{signingInput}.{Base64UrlEncode(signature)}";
    }

    /// <summary>
    /// Encrypts a payload using the aes128gcm content-encoding (RFC 8188 + 8291).
    /// Returns a single self-describing record: header (salt + rs + keyid) || ciphertext+tag.
    /// </summary>
    private byte[] EncryptPayload(string payload, string p256DhB64, string authB64)
    {
        var userPublicKey = Base64UrlDecode(p256DhB64); // 65 bytes uncompressed: 0x04 || X || Y
        var authSecret = Base64UrlDecode(authB64);

        if (userPublicKey.Length != 65 || userPublicKey[0] != 0x04)
            throw new InvalidOperationException("Subscriber p256dh must be a 65-byte uncompressed point.");

        // 1. Generate the server's ephemeral ECDH key pair (P-256).
        using var serverEcdh = ECDiffieHellman.Create(ECCurve.NamedCurves.nistP256);
        var serverPublicDer = serverEcdh.PublicKey.ExportSubjectPublicKeyInfo();
        var serverPublicUncompressed = ConvertDerToUncompressed(serverPublicDer);

        // 2. Import the subscriber's public key into an ECDiffieHellman instance.
        var userEcPoint = new ECPoint
        {
            X = userPublicKey.Skip(1).Take(32).ToArray(),
            Y = userPublicKey.Skip(33).Take(32).ToArray(),
        };
        using var userEcdh = ECDiffieHellman.Create(ECCurve.NamedCurves.nistP256);
        userEcdh.ImportParameters(new ECParameters { Curve = ECCurve.NamedCurves.nistP256, Q = userEcPoint });

        // 3. ECDH shared secret + HKDF to derive the IKM.
        var sharedSecret = serverEcdh.DeriveKeyMaterial(userEcdh.PublicKey);
        var ikmInfo = Encoding.ASCII.GetBytes("WebPush: info\0")
            .Concat(serverPublicUncompressed)
            .Concat(userPublicKey)
            .ToArray();
        var ikm = HKDFDerive(HashAlgorithmName.SHA256, sharedSecret, authSecret, ikmInfo, 32);

        // 4. Content encryption key (16 bytes) + nonce (12 bytes) from the IKM.
        var cek = HKDFDerive(HashAlgorithmName.SHA256, ikm, ReadOnlySpan<byte>.Empty, Encoding.ASCII.GetBytes("Content-Encoding: aes128gcm\0"), 16);
        var nonce = HKDFDerive(HashAlgorithmName.SHA256, ikm, ReadOnlySpan<byte>.Empty, Encoding.ASCII.GetBytes("Content-Encoding: nonce\0"), 12);

        // 5. Pad the plaintext into a single 4096-byte record (RFC 8188).
        const int maxPlaintext = 4078; // 4096 - 16 (tag) - 1 delimiter - 1 pad-length byte.
        var plaintext = Encoding.UTF8.GetBytes(payload);
        if (plaintext.Length > maxPlaintext)
            throw new InvalidOperationException("Web Push payload too large after padding budget.");
        var padded = new byte[maxPlaintext + 2];
        Buffer.BlockCopy(plaintext, 0, padded, 0, plaintext.Length);
        padded[plaintext.Length] = 0x02;      // last-record delimiter
        padded[plaintext.Length + 1] = 0x00;  // padding length = 0

        // 6. AES-128-GCM encrypt with the derived key + nonce (16-byte auth tag).
        var ciphertext = new byte[padded.Length + 16];
        using var aesGcm = new AesGcm(cek, tagSizeInBytes: 16);
        aesGcm.Encrypt(nonce, padded, ciphertext.AsSpan(0, padded.Length), ciphertext.AsSpan(padded.Length));

        // 7. Build the RFC 8188 record header (16-byte salt + 4-byte rs + 1-byte keyid len + keyid).
        return BuildAes128GcmRecord(serverPublicUncompressed, ciphertext);
    }

    private static byte[] BuildAes128GcmRecord(byte[] serverPublicKeyUncompressed, byte[] ciphertext)
    {
        var record = new byte[16 + 4 + 1 + serverPublicKeyUncompressed.Length + ciphertext.Length];
        RandomNumberGenerator.Fill(record.AsSpan(0, 16)); // salt (RFC 8188: ignored if keyid present).
        WriteUInt32BE(record.AsSpan(16, 4), 4096);        // rs: record size = 4096.
        record[20] = (byte)serverPublicKeyUncompressed.Length;
        Buffer.BlockCopy(serverPublicKeyUncompressed, 0, record, 21, serverPublicKeyUncompressed.Length);
        Buffer.BlockCopy(ciphertext, 0, record, 21 + serverPublicKeyUncompressed.Length, ciphertext.Length);
        return record;
    }

    private static void WriteUInt32BE(Span<byte> dest, uint value)
    {
        dest[0] = (byte)(value >> 24);
        dest[1] = (byte)(value >> 16);
        dest[2] = (byte)(value >> 8);
        dest[3] = (byte)value;
    }

    /// <summary>Converts a DER SubjectPublicKeyInfo blob to the 65-byte uncompressed point.</summary>
    private static byte[] ConvertDerToUncompressed(byte[] derSubjectPublicKeyInfo)
    {
        using var ecdsa = ECDsa.Create();
        ecdsa.ImportSubjectPublicKeyInfo(derSubjectPublicKeyInfo, out _);
        var parameters = ecdsa.ExportParameters(false);
        var uncompressed = new byte[65];
        uncompressed[0] = 0x04;
        Buffer.BlockCopy(parameters.Q.X!, 0, uncompressed, 1, 32);
        Buffer.BlockCopy(parameters.Q.Y!, 0, uncompressed, 33, 32);
        return uncompressed;
    }

    private static byte[] HKDFDerive(HashAlgorithmName hash, ReadOnlySpan<byte> ikm, ReadOnlySpan<byte> salt, byte[] info, int length)
    {
        var output = new byte[length];
        HKDF.DeriveKey(hash, ikm, output, salt, info);
        return output;
    }

    public static string Base64UrlEncode(byte[] bytes) =>
        Convert.ToBase64String(bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    public static byte[] Base64UrlDecode(string value)
    {
        var padded = value.Replace('-', '+').Replace('_', '/');
        padded = (padded.Length % 4) switch
        {
            2 => padded + "==",
            3 => padded + "=",
            _ => padded,
        };
        return Convert.FromBase64String(padded);
    }

    /// <summary>Generates a fresh VAPID key pair as base64url strings (used by the CLI generator).</summary>
    public static (string PublicKey, string PrivateKey) GenerateVapidKeys()
    {
        using var ecdsa = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var privateKey = ecdsa.ExportECPrivateKey();
        var parameters = ecdsa.ExportParameters(false);
        var uncompressed = new byte[65];
        uncompressed[0] = 0x04;
        Buffer.BlockCopy(parameters.Q.X!, 0, uncompressed, 1, 32);
        Buffer.BlockCopy(parameters.Q.Y!, 0, uncompressed, 33, 32);
        return (Base64UrlEncode(uncompressed), Base64UrlEncode(privateKey));
    }

    private sealed record PushEnvelope
    {
        public string title { get; init; } = "";
        public string body { get; init; } = "";
        public string? icon { get; init; }
        public string? badge { get; init; }
        public string? image { get; init; }
        public string url { get; init; } = "/";
        public PushAction[]? actions { get; init; }
        public long timestamp { get; init; }
        public string tag { get; init; } = "";
    }
}

public sealed class PushGoneException : Exception
{
    public PushGoneException(string message) : base(message) { }
}

public sealed class PushSendFailedException : Exception
{
    public PushSendFailedException(string message) : base(message) { }
}
