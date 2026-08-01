using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Adzona.API.Data;
using Adzona.API.Models;
using Microsoft.AspNetCore.Authorization;
using Adzona.API.Security;
using System.Security.Claims;
using System.Text.Json;

namespace Adzona.API.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api/[controller]")]
    public class TasksController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public TasksController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        [Authorize(Roles = AppRoles.Staff)]
        public async Task<ActionResult<IEnumerable<RequestTask>>> GetTasks()
        {
            var query = _context.RequestTasks.AsNoTracking();
            if (User.IsInRole(AppRoles.TeamLeader))
            {
                var teamId = User.FindFirstValue(AuthClaims.TeamId);
                if (string.IsNullOrWhiteSpace(teamId)) return Ok(Array.Empty<RequestTask>());
                query = query.Where(task => task.TeamId == teamId || task.Team == teamId);
            }
            else if (User.IsInRole(AppRoles.TeamMember))
            {
                if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var memberId))
                    return Ok(Array.Empty<RequestTask>());
                
                var allTasks = await query.ToListAsync();
                var filtered = allTasks.Where(t => IsMemberAssigned(t.AssigneeIdsJson, memberId)).ToList();
                return filtered;
            }

            return await query.ToListAsync();
        }

        private static bool IsMemberAssigned(string? assigneeIdsJson, int memberId)
        {
            if (string.IsNullOrWhiteSpace(assigneeIdsJson)) return false;
            try
            {
                return JsonSerializer.Deserialize<int[]>(assigneeIdsJson)?.Contains(memberId) == true;
            }
            catch (JsonException)
            {
                return false;
            }
        }

        [HttpPost]
        [Authorize(Roles = AppRoles.Staff)]
        public async Task<ActionResult<RequestTask>> PostTask(TaskWriteDto dto)
        {
            var id = string.IsNullOrWhiteSpace(dto.Id) ? $"t_{Guid.NewGuid():N}"[..10] : dto.Id;
            var existing = await _context.RequestTasks.FindAsync(id);
            if (existing is not null)
            {
                return Conflict(new { error = "A task with this ID already exists. Use PUT to update existing tasks." });
            }

            var task = ToEntity(dto, id);
            if (!await _context.Companies.AnyAsync(company => company.Id == dto.CompanyId))
                return BadRequest(new { error = "The task company does not exist." });
            if (!string.IsNullOrWhiteSpace(dto.ClientId) &&
                !await _context.Clients.AnyAsync(client => client.Id == dto.ClientId && client.CompanyId == dto.CompanyId))
                return BadRequest(new { error = "The task client does not belong to its company." });
            if (!RequestValidation.TaskStatuses.Contains(dto.Status))
                return BadRequest(new { error = "Invalid task status." });
            if (!RequestValidation.IsJson(dto.AssigneesJson, System.Text.Json.JsonValueKind.Array, optional: true) ||
                !RequestValidation.IsJson(dto.AssigneeIdsJson, System.Text.Json.JsonValueKind.Array, optional: true) ||
                !RequestValidation.IsJson(dto.DeliveriesJson, System.Text.Json.JsonValueKind.Array, optional: true) ||
                !RequestValidation.IsJson(dto.ChecklistJson, System.Text.Json.JsonValueKind.Array, optional: true) ||
                !RequestValidation.IsJson(dto.AssigneeProgressJson, System.Text.Json.JsonValueKind.Array, optional: true))
                return BadRequest(new { error = "Task JSON fields must be arrays." });
            if (!HasValidDates(dto)) return BadRequest(new { error = "Task dates must use valid ISO date formats." });
            if (!await CanCreateTaskAsync(task)) return Forbid();

            _context.RequestTasks.Add(task);
            await _context.SaveChangesAsync();
            return CreatedAtAction(nameof(GetTasks), new { id = task.Id }, task);
        }

        [HttpPut("{id}")]
        [Authorize(Roles = AppRoles.Staff)]
        public async Task<IActionResult> PutTask(string id, TaskWriteDto dto)
        {
            var existing = await _context.RequestTasks.FindAsync(id);
            if (existing == null)
            {
                return NotFound();
            }
            if (!CanAccessTask(existing)) return Forbid();
            if (!RequestValidation.TaskStatuses.Contains(dto.Status)) return BadRequest(new { error = "Invalid task status." });
            if (!ResourceAuthorization.IsClientManager(User) && dto.Status is not ("Pending" or "PENDING" or "in-progress" or "IN_PROGRESS" or "completed" or "COMPLETED"))
                return Forbid();
            if (!RequestValidation.IsJson(dto.DeliveriesJson, System.Text.Json.JsonValueKind.Array, optional: true) ||
                !RequestValidation.IsJson(dto.ChecklistJson, System.Text.Json.JsonValueKind.Array, optional: true) ||
                !RequestValidation.IsJson(dto.AssigneeProgressJson, System.Text.Json.JsonValueKind.Array, optional: true))
                return BadRequest(new { error = "Task JSON fields must be arrays." });
            if (!HasValidDates(dto)) return BadRequest(new { error = "Task dates must use valid ISO date formats." });

            CopyEditableValues(existing, ToEntity(dto, id), ResourceAuthorization.IsClientManager(User));
            await _context.SaveChangesAsync();
            return Ok(existing);
        }

        [HttpPut("{id}/status")]
        [Authorize(Roles = AppRoles.Staff)]
        public async Task<IActionResult> UpdateStatus(string id, [FromBody] TaskStatusUpdateDto dto)
        {
            var task = await _context.RequestTasks.FindAsync(id);
            if (task == null)
            {
                return NotFound();
            }
            if (!CanAccessTask(task)) return Forbid();
            if (!RequestValidation.TaskStatuses.Contains(dto.Status)) return BadRequest(new { error = "Invalid task status." });
            if (!ResourceAuthorization.IsClientManager(User) && dto.Status is not ("Pending" or "PENDING" or "in-progress" or "IN_PROGRESS" or "completed" or "COMPLETED"))
                return Forbid();

            task.Status = dto.Status;
            await _context.SaveChangesAsync();

            return NoContent();
        }

        [HttpDelete("{id}")]
        [Authorize(Roles = AppRoles.Staff)]
        public async Task<IActionResult> DeleteTask(string id)
        {
            var task = await _context.RequestTasks.FindAsync(id);
            if (task == null)
            {
                return NotFound();
            }
            if (!ResourceAuthorization.IsClientManager(User) && !User.IsInRole(AppRoles.TeamLeader)) return Forbid();
            if (!CanAccessTask(task)) return Forbid();

            _context.RequestTasks.Remove(task);
            await _context.SaveChangesAsync();

            return NoContent();
        }

        [HttpPatch("{id}")]
        [Authorize(Roles = AppRoles.Staff)]
        public async Task<ActionResult<RequestTask>> PatchTask(string id, TaskPatchDto dto)
        {
            var task = await _context.RequestTasks.FindAsync(id);
            if (task is null) return NotFound();
            if (!CanAccessTask(task)) return Forbid();

            var isManager = ResourceAuthorization.IsClientManager(User);
            if (dto.Status is not null)
            {
                if (!RequestValidation.TaskStatuses.Contains(dto.Status))
                    return BadRequest(new { error = "Invalid task status." });
                if (!isManager && dto.Status is not ("Pending" or "PENDING" or "in-progress" or "IN_PROGRESS" or "completed" or "COMPLETED"))
                    return Forbid();
                task.Status = dto.Status;
            }

            if (dto.ChecklistJson is not null)
            {
                if (!RequestValidation.IsJson(dto.ChecklistJson, JsonValueKind.Array))
                    return BadRequest(new { error = "ChecklistJson must be an array." });
                task.ChecklistJson = dto.ChecklistJson;
            }
            if (dto.AssigneeProgressJson is not null)
            {
                if (!RequestValidation.IsJson(dto.AssigneeProgressJson, JsonValueKind.Array))
                    return BadRequest(new { error = "AssigneeProgressJson must be an array." });
                task.AssigneeProgressJson = dto.AssigneeProgressJson;
            }
            if (dto.CompletedAt is not null)
            {
                if (!RequestValidation.IsOptionalDateTime(dto.CompletedAt))
                    return BadRequest(new { error = "CompletedAt must be an ISO date." });
                task.CompletedAt = dto.CompletedAt;
            }
            if (dto.ClearCompletedAt) task.CompletedAt = null;

            if (dto.Quantity is not null || dto.Deadline is not null || dto.AMApproved is not null || dto.NeedsEdit is not null ||
                dto.AMReceiveStatus is not null || dto.ReviewAction is not null || dto.ReviewedAt is not null || dto.EditDetails is not null)
            {
                if (!isManager) return Forbid();
                if (dto.Deadline is not null && !RequestValidation.IsOptionalDateTime(dto.Deadline))
                    return BadRequest(new { error = "Deadline must be an ISO date." });
                if (dto.ReviewedAt is not null && !RequestValidation.IsOptionalDateTime(dto.ReviewedAt))
                    return BadRequest(new { error = "ReviewedAt must be an ISO date." });
                if (dto.Quantity is not null) task.Quantity = dto.Quantity;
                if (dto.Deadline is not null) task.Deadline = dto.Deadline;
                if (dto.AMApproved is not null) task.AMApproved = dto.AMApproved;
                if (dto.NeedsEdit is not null) task.NeedsEdit = dto.NeedsEdit;
                if (dto.AMReceiveStatus is not null) task.AMReceiveStatus = dto.AMReceiveStatus;
                if (dto.ReviewAction is not null) task.ReviewAction = dto.ReviewAction;
                if (dto.ReviewedAt is not null) task.ReviewedAt = dto.ReviewedAt;
                if (dto.EditDetails is not null) task.EditDetails = dto.EditDetails;
            }
            if (dto.ClearReview)
            {
                if (!isManager) return Forbid();
                task.ReviewAction = null;
                task.ReviewedAt = null;
            }

            await _context.SaveChangesAsync();
            return Ok(task);
        }

        private bool CanAccessTask(RequestTask task)
        {
            if (User.IsInRole(AppRoles.Ceo) || User.IsInRole(AppRoles.AccountManager)) return true;
            if (User.IsInRole(AppRoles.TeamLeader))
            {
                var teamId = User.FindFirstValue(AuthClaims.TeamId);
                return !string.IsNullOrWhiteSpace(teamId) &&
                    (string.Equals(task.TeamId, teamId, StringComparison.Ordinal) ||
                     string.Equals(task.Team, teamId, StringComparison.Ordinal));
            }
            if (!User.IsInRole(AppRoles.TeamMember) ||
                !int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var memberId) ||
                string.IsNullOrWhiteSpace(task.AssigneeIdsJson)) return false;

            try
            {
                return JsonSerializer.Deserialize<int[]>(task.AssigneeIdsJson)?.Contains(memberId) == true;
            }
            catch (JsonException)
            {
                return false;
            }
        }

        private static RequestTask ToEntity(TaskWriteDto dto, string id) => new()
        {
            Id = id, Title = dto.Title.Trim(), CompanyId = dto.CompanyId, Status = dto.Status,
            Priority = dto.Priority, Team = dto.Team, TeamId = dto.TeamId, AssigneesJson = dto.AssigneesJson,
            AssigneeIdsJson = dto.AssigneeIdsJson, Comments = dto.Comments, Links = dto.Links, Deadline = dto.Deadline,
            ClientId = dto.ClientId, RequestId = dto.RequestId, PostponedHours = dto.PostponedHours,
            OriginalDeadline = dto.OriginalDeadline, PostponedBy = dto.PostponedBy, Quantity = dto.Quantity,
            DeliveriesJson = dto.DeliveriesJson, ChecklistJson = dto.ChecklistJson, TaskType = dto.TaskType ?? "normal",
            ProgressNote = dto.ProgressNote, IncludeLogo = dto.IncludeLogo, AssigneeProgressJson = dto.AssigneeProgressJson,
            AssignedAt = dto.AssignedAt, StartDate = dto.StartDate, ReceiveDate = dto.ReceiveDate, CompletedAt = dto.CompletedAt,
            AccountManagerId = dto.AccountManagerId, AMReceiveStatus = dto.AMReceiveStatus, AMApproved = dto.AMApproved,
            ReviewedAt = dto.ReviewedAt, ReviewAction = dto.ReviewAction, NeedsEdit = dto.NeedsEdit, EditDetails = dto.EditDetails,
            RevisionOfTaskId = dto.RevisionOfTaskId, RequestNumber = dto.RequestNumber, ShootId = dto.ShootId,
            CreatedAt = DateTime.UtcNow.ToString("O")
        };

        private async Task<bool> CanCreateTaskAsync(RequestTask task)
        {
            if (ResourceAuthorization.IsClientManager(User)) return true;
            var teamId = User.FindFirstValue(AuthClaims.TeamId);
            if (string.IsNullOrWhiteSpace(teamId) ||
                !(string.Equals(task.TeamId, teamId, StringComparison.Ordinal) || string.Equals(task.Team, teamId, StringComparison.Ordinal)))
                return false;
            if (User.IsInRole(AppRoles.TeamLeader)) return true;
            if (!User.IsInRole(AppRoles.TeamMember) || string.IsNullOrWhiteSpace(task.RevisionOfTaskId)) return false;
            var source = await _context.RequestTasks.AsNoTracking().SingleOrDefaultAsync(item => item.Id == task.RevisionOfTaskId);
            return source is not null && CanAccessTask(source) && source.CompanyId == task.CompanyId &&
                source.ClientId == task.ClientId && source.TeamId == task.TeamId;
        }

        private void CopyEditableValues(RequestTask target, RequestTask source, bool canChangeOwnership)
        {
            if (User.IsInRole(AppRoles.TeamMember))
            {
                target.Status = source.Status;
                target.DeliveriesJson = source.DeliveriesJson;
                target.ChecklistJson = source.ChecklistJson;
                target.ProgressNote = source.ProgressNote;
                target.AssigneeProgressJson = source.AssigneeProgressJson;
                target.CompletedAt = source.CompletedAt;
                return;
            }
            var createdAt = target.CreatedAt;
            var id = target.Id;
            var companyId = target.CompanyId;
            var clientId = target.ClientId;
            var team = target.Team;
            var teamId = target.TeamId;
            _context.Entry(target).CurrentValues.SetValues(source);
            target.Id = id;
            target.CreatedAt = createdAt;
            if (!canChangeOwnership)
            {
                target.CompanyId = companyId;
                target.ClientId = clientId;
                target.Team = team;
                target.TeamId = teamId;
            }
        }

        private static bool HasValidDates(TaskWriteDto dto) =>
            RequestValidation.IsOptionalDateTime(dto.Deadline) &&
            RequestValidation.IsOptionalDateTime(dto.OriginalDeadline) &&
            RequestValidation.IsOptionalDateTime(dto.AssignedAt) &&
            RequestValidation.IsOptionalDateTime(dto.StartDate) &&
            RequestValidation.IsOptionalDateTime(dto.ReceiveDate) &&
            RequestValidation.IsOptionalDateTime(dto.CompletedAt) &&
            RequestValidation.IsOptionalDateTime(dto.ReviewedAt);
    }
}
