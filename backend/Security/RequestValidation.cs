using System.Globalization;
using System.Text.Json;

namespace Adzona.API.Security;

public static class RequestValidation
{
    public static bool IsDate(string? value) =>
        DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _);

    public static bool IsOptionalDateTime(string? value) =>
        string.IsNullOrWhiteSpace(value) || DateTimeOffset.TryParse(value, CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out _);

    public static bool IsJson(string? value, JsonValueKind expected, bool optional = false)
    {
        if (string.IsNullOrWhiteSpace(value)) return optional;
        try
        {
            using var document = JsonDocument.Parse(value, new JsonDocumentOptions { MaxDepth = 32 });
            return document.RootElement.ValueKind == expected;
        }
        catch (JsonException)
        {
            return false;
        }
    }

    public static bool IsHttpUrl(string value) =>
        Uri.TryCreate(value, UriKind.Absolute, out var uri) &&
        (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);

    public static readonly HashSet<string> RequestStatuses = new(StringComparer.Ordinal)
    {
        "PENDING", "AM_REVIEWING", "AM_REPLIED", "CLIENT_REPLIED", "ACCEPTED", "REJECTED", "MODIFICATION_REQUESTED", "SENT_TO_TEAM", "CLOSED"
    };

    public static readonly HashSet<string> TaskStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "PENDING", "IN_PROGRESS", "IN-PROGRESS", "IN REVIEW", "IN_REVIEW", "WAITING_CLIENT", "UNDER_REVIEW",
        "COMPLETED", "POSTPONED", "CANCELLED", "APPROVED", "REJECTED", "DELIVERED", "ARCHIVED", "EDIT"
    };
}
