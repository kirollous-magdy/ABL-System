using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Adzona.API.Data;
using Adzona.API.Models;
using Microsoft.AspNetCore.Authorization;
using Adzona.API.Security;

namespace Adzona.API.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api/[controller]")]
    public class ActivitiesController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public ActivitiesController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        [Authorize(Roles = AppRoles.Staff)]
        public async Task<ActionResult<IEnumerable<ActivityLog>>> GetActivities()
        {
            return await _context.ActivityLogs
                .AsNoTracking()
                .OrderByDescending(a => a.Id)
                .ToListAsync();
        }

        [HttpPost]
        [Authorize(Roles = AppRoles.ClientManagers)]
        public async Task<ActionResult<ActivityLog>> PostActivity(ActivityCreateDto dto)
        {
            if (!await _context.Companies.AnyAsync(company => company.Id == dto.CompanyId))
                return BadRequest(new { error = "The activity company does not exist." });

            var activity = new ActivityLog
            {
                Id = $"a_{Guid.NewGuid():N}"[..10],
                User = ResourceAuthorization.CurrentActorName(User),
                Action = dto.Action.Trim(), Details = dto.Details.Trim(), Type = dto.Type.Trim(),
                CompanyId = dto.CompanyId, Time = DateTime.UtcNow.ToString("O")
            };

            _context.ActivityLogs.Add(activity);
            await _context.SaveChangesAsync();

            return CreatedAtAction(nameof(GetActivities), new { id = activity.Id }, activity);
        }
    }
}
