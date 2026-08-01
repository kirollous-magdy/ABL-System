using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Adzona.API.Migrations
{
    /// <inheritdoc />
    public partial class ExpandDataModels : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "AMApproved",
                table: "RequestTasks",
                type: "bit",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AMReceiveStatus",
                table: "RequestTasks",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "AccountManagerId",
                table: "RequestTasks",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AssignedAt",
                table: "RequestTasks",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AssigneeIdsJson",
                table: "RequestTasks",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AssigneeProgressJson",
                table: "RequestTasks",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ChecklistJson",
                table: "RequestTasks",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ClientId",
                table: "RequestTasks",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CompletedAt",
                table: "RequestTasks",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CreatedAt",
                table: "RequestTasks",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DeliveriesJson",
                table: "RequestTasks",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "EditDetails",
                table: "RequestTasks",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IncludeLogo",
                table: "RequestTasks",
                type: "bit",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "NeedsEdit",
                table: "RequestTasks",
                type: "bit",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OriginalDeadline",
                table: "RequestTasks",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PostponedBy",
                table: "RequestTasks",
                type: "nvarchar(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "PostponedHours",
                table: "RequestTasks",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ProgressNote",
                table: "RequestTasks",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "Quantity",
                table: "RequestTasks",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReceiveDate",
                table: "RequestTasks",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RequestId",
                table: "RequestTasks",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RequestNumber",
                table: "RequestTasks",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReviewAction",
                table: "RequestTasks",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReviewedAt",
                table: "RequestTasks",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RevisionOfTaskId",
                table: "RequestTasks",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ShootId",
                table: "RequestTasks",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "StartDate",
                table: "RequestTasks",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TaskType",
                table: "RequestTasks",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "TeamId",
                table: "RequestTasks",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "BriefSubmissions",
                columns: table => new
                {
                    Id = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    BriefId = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    BriefTitle = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
                    ClientId = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    ClientName = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    CompanyId = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    SubmittedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    AnswersJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ForwardedToJson = table.Column<string>(type: "nvarchar(max)", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BriefSubmissions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_BriefSubmissions_Companies_CompanyId",
                        column: x => x.CompanyId,
                        principalTable: "Companies",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "CalendarEntries",
                columns: table => new
                {
                    Id = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    ClientId = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    CompanyId = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    Date = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    Title = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
                    Details = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Department = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                    AddedBy = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CalendarEntries", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CalendarEntries_Companies_CompanyId",
                        column: x => x.CompanyId,
                        principalTable: "Companies",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ClientAccounts",
                columns: table => new
                {
                    Id = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    ClientId = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    CompanyId = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    PlatformName = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    PlatformUrl = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    AddedBy = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ClientAccounts", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ClientAccounts_Companies_CompanyId",
                        column: x => x.CompanyId,
                        principalTable: "Companies",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ClientRequests",
                columns: table => new
                {
                    Id = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    ClientId = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    CompanyId = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    Title = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
                    Details = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Link = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    Status = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    MessagesJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    IsClosed = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ClientRequests", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ClientRequests_Companies_CompanyId",
                        column: x => x.CompanyId,
                        principalTable: "Companies",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ShootDays",
                columns: table => new
                {
                    Id = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    ClientId = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    CompanyId = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    Date = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    Title = table.Column<string>(type: "nvarchar(255)", maxLength: 255, nullable: false),
                    Details = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    AddedBy = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    AssigneeIdsJson = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ShootDays", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ShootDays_Companies_CompanyId",
                        column: x => x.CompanyId,
                        principalTable: "Companies",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Timeframes",
                columns: table => new
                {
                    Id = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    ClientId = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    CompanyId = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    Type = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    StepsJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ShootDaysJson = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    IsApprovedByAM = table.Column<bool>(type: "bit", nullable: false),
                    IsSentToClient = table.Column<bool>(type: "bit", nullable: false),
                    PaymentCount = table.Column<int>(type: "int", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Timeframes", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Timeframes_Companies_CompanyId",
                        column: x => x.CompanyId,
                        principalTable: "Companies",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_BriefSubmissions_CompanyId",
                table: "BriefSubmissions",
                column: "CompanyId");

            migrationBuilder.CreateIndex(
                name: "IX_CalendarEntries_CompanyId",
                table: "CalendarEntries",
                column: "CompanyId");

            migrationBuilder.CreateIndex(
                name: "IX_ClientAccounts_CompanyId",
                table: "ClientAccounts",
                column: "CompanyId");

            migrationBuilder.CreateIndex(
                name: "IX_ClientRequests_CompanyId",
                table: "ClientRequests",
                column: "CompanyId");

            migrationBuilder.CreateIndex(
                name: "IX_ShootDays_CompanyId",
                table: "ShootDays",
                column: "CompanyId");

            migrationBuilder.CreateIndex(
                name: "IX_Timeframes_CompanyId",
                table: "Timeframes",
                column: "CompanyId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "BriefSubmissions");

            migrationBuilder.DropTable(
                name: "CalendarEntries");

            migrationBuilder.DropTable(
                name: "ClientAccounts");

            migrationBuilder.DropTable(
                name: "ClientRequests");

            migrationBuilder.DropTable(
                name: "ShootDays");

            migrationBuilder.DropTable(
                name: "Timeframes");

            migrationBuilder.DropColumn(
                name: "AMApproved",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "AMReceiveStatus",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "AccountManagerId",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "AssignedAt",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "AssigneeIdsJson",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "AssigneeProgressJson",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "ChecklistJson",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "ClientId",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "CompletedAt",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "CreatedAt",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "DeliveriesJson",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "EditDetails",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "IncludeLogo",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "NeedsEdit",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "OriginalDeadline",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "PostponedBy",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "PostponedHours",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "ProgressNote",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "Quantity",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "ReceiveDate",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "RequestId",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "RequestNumber",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "ReviewAction",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "ReviewedAt",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "RevisionOfTaskId",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "ShootId",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "StartDate",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "TaskType",
                table: "RequestTasks");

            migrationBuilder.DropColumn(
                name: "TeamId",
                table: "RequestTasks");
        }
    }
}
