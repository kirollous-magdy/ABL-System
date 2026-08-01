using Adzona.API.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Adzona.API.Migrations;

[DbContext(typeof(ApplicationDbContext))]
[Migration("20260726105854_SyncPendingModelChanges")]
public partial class SyncPendingModelChanges : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            IF COL_LENGTH(N'Clients', N'AssignedBriefIdsJson') IS NULL
                ALTER TABLE [Clients] ADD [AssignedBriefIdsJson] nvarchar(4000) NULL;
            """);

        migrationBuilder.Sql(
            """
            WITH CTE AS (
                SELECT Id,
                       ROW_NUMBER() OVER (
                           PARTITION BY [Namespace], [Key], ISNULL([ClientId], ''), ISNULL([CompanyId], ''), ISNULL([TeamId], '')
                           ORDER BY [UpdatedAt] DESC, [Id] DESC
                       ) AS RowNum
                FROM [ClientDataRecords]
            )
            DELETE FROM CTE WHERE RowNum > 1;

            IF EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_ClientDataRecords_Namespace_Key_ClientId_CompanyId_TeamId' AND object_id = OBJECT_ID(N'[ClientDataRecords]'))
                DROP INDEX [IX_ClientDataRecords_Namespace_Key_ClientId_CompanyId_TeamId] ON [ClientDataRecords];

            CREATE UNIQUE INDEX [IX_ClientDataRecords_Namespace_Key_ClientId_CompanyId_TeamId]
            ON [ClientDataRecords] ([Namespace], [Key], [ClientId], [CompanyId], [TeamId]);
            """);

        migrationBuilder.Sql(
            """
            DECLARE @table sysname, @constraint sysname;
            DECLARE fk_cursor CURSOR LOCAL FAST_FORWARD FOR
                SELECT t.name, fk.name
                FROM sys.foreign_keys fk
                JOIN sys.tables t ON t.object_id = fk.parent_object_id
                WHERE fk.referenced_object_id = OBJECT_ID(N'[Companies]')
                  AND t.name IN (N'ClientRequests', N'ClientAccounts', N'CalendarEntries', N'Timeframes', N'ShootDays', N'BriefSubmissions')
                  AND fk.delete_referential_action <> 0;
            OPEN fk_cursor;
            FETCH NEXT FROM fk_cursor INTO @table, @constraint;
            WHILE @@FETCH_STATUS = 0
            BEGIN
                EXEC(N'ALTER TABLE [' + @table + N'] DROP CONSTRAINT [' + @constraint + N']');
                EXEC(N'ALTER TABLE [' + @table + N'] ADD CONSTRAINT [' + @constraint + N'] FOREIGN KEY ([CompanyId]) REFERENCES [Companies] ([Id]) ON DELETE NO ACTION');
                FETCH NEXT FROM fk_cursor INTO @table, @constraint;
            END
            CLOSE fk_cursor;
            DEALLOCATE fk_cursor;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            IF COL_LENGTH(N'Clients', N'AssignedBriefIdsJson') IS NOT NULL
                ALTER TABLE [Clients] DROP COLUMN [AssignedBriefIdsJson];
            """);
    }
}
