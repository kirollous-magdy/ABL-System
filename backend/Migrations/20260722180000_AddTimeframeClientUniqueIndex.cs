using Adzona.API.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Adzona.API.Migrations;

[DbContext(typeof(ApplicationDbContext))]
[Migration("20260722180000_AddTimeframeClientUniqueIndex")]
public partial class AddTimeframeClientUniqueIndex : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(@"
            IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = N'IX_Timeframes_ClientId' AND object_id = OBJECT_ID(N'Timeframes'))
            BEGIN
                CREATE UNIQUE INDEX [IX_Timeframes_ClientId] ON [Timeframes] ([ClientId]);
            END;
        ");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropIndex(
            name: "IX_Timeframes_ClientId",
            table: "Timeframes");
    }
}
