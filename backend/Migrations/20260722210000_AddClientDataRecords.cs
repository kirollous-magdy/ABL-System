using Adzona.API.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Adzona.API.Migrations;

[DbContext(typeof(ApplicationDbContext))]
[Migration("20260722210000_AddClientDataRecords")]
public partial class AddClientDataRecords : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(@"
            IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = N'ClientDataRecords')
            BEGIN
                CREATE TABLE [ClientDataRecords] (
                    [Id] bigint NOT NULL IDENTITY,
                    [Key] nvarchar(100) NOT NULL,
                    [ClientId] nvarchar(50) NULL,
                    [CompanyId] nvarchar(50) NULL,
                    [TeamId] nvarchar(50) NULL,
                    [Namespace] nvarchar(100) NOT NULL,
                    [Payload] nvarchar(max) NOT NULL,
                    [IsProtected] bit NOT NULL,
                    [UpdatedAt] datetime2 NOT NULL,
                    CONSTRAINT [PK_ClientDataRecords] PRIMARY KEY ([Id])
                );
            END;

            IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = N'IX_ClientDataRecords_Namespace_Key_ClientId_CompanyId_TeamId' AND object_id = OBJECT_ID(N'ClientDataRecords'))
            BEGIN
                WITH CTE AS (
                    SELECT Id,
                           ROW_NUMBER() OVER (
                               PARTITION BY [Namespace], [Key], ISNULL([ClientId], ''), ISNULL([CompanyId], ''), ISNULL([TeamId], '')
                               ORDER BY [UpdatedAt] DESC, [Id] DESC
                           ) AS RowNum
                    FROM [ClientDataRecords]
                )
                DELETE FROM CTE WHERE RowNum > 1;

                CREATE UNIQUE INDEX [IX_ClientDataRecords_Namespace_Key_ClientId_CompanyId_TeamId]
                ON [ClientDataRecords] ([Namespace], [Key], [ClientId], [CompanyId], [TeamId]);
            END;
        ");
    }

    protected override void Down(MigrationBuilder migrationBuilder) =>
        migrationBuilder.DropTable(name: "ClientDataRecords");
}
