namespace Adzona.API.Security;

public static class AppTeamIds
{
    public const string Ceo = "gm";
}

public static class AppRoles
{
    public const string Ceo = "CEO";
    public const string AccountManager = "ACCOUNT_MANAGER";
    public const string TeamLeader = "TEAM_LEADER";
    public const string TeamMember = "TEAM_MEMBER";
    public const string Client = "CLIENT";

    public const string ClientManagers = Ceo + "," + AccountManager;
    public const string MemberManagers = Ceo + "," + AccountManager;
    public const string Staff = Ceo + "," + AccountManager + "," + TeamLeader + "," + TeamMember;

    public static readonly HashSet<string> MemberRoles = new(StringComparer.Ordinal)
    {
        Ceo,
        AccountManager,
        TeamLeader,
        TeamMember
    };
}

public static class AuthClaims
{
    public const string AccountType = "account_type";
    public const string SecurityStamp = "security_stamp";
    public const string TeamId = "team_id";
    public const string MemberAccount = "member";
    public const string ClientAccount = "client";
}
