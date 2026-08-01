using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Adzona.API.Migrations
{
    /// <inheritdoc />
    public partial class NormalizeCeoRole : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("UPDATE [TeamMembers] SET [Role] = N'CEO' WHERE [Role] = N'SUPER_ADMIN';");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("UPDATE [TeamMembers] SET [Role] = N'SUPER_ADMIN' WHERE [Role] = N'CEO';");
        }
    }
}
