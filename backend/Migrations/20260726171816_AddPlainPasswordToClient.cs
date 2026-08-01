using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Adzona.API.Migrations
{
    /// <inheritdoc />
    public partial class AddPlainPasswordToClient : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Some production databases received this compatibility column before
            // the migration was generated. Keep startup migration idempotent.
            migrationBuilder.Sql(
                """
                IF COL_LENGTH(N'Clients', N'PlainPassword') IS NULL
                    ALTER TABLE [Clients] ADD [PlainPassword] nvarchar(255) NULL;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "PlainPassword",
                table: "Clients");
        }
    }
}
