using Adzona.API.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Adzona.API.Migrations;

[DbContext(typeof(ApplicationDbContext))]
[Migration("20260720121500_NormalizeCeoTeamId")]
public partial class NormalizeCeoTeamId : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            "UPDATE [TeamMembers] SET [TeamId] = 'gm', [TeamName] = 'CEO' WHERE [Role] = 'CEO' AND [TeamId] <> 'gm';");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            "UPDATE [TeamMembers] SET [TeamId] = 'ceo' WHERE [Role] = 'CEO' AND [TeamId] = 'gm';");
    }
}
