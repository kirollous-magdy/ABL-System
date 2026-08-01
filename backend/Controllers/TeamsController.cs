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
    public class TeamsController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public TeamsController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<Team>>> GetTeams()
        {
            return await _context.Teams.ToListAsync();
        }

        [HttpPost]
        [Authorize(Roles = AppRoles.ClientManagers)]
        public async Task<ActionResult<Team>> PostTeam(Team team)
        {
            _context.Teams.Add(team);
            await _context.SaveChangesAsync();

            return CreatedAtAction(nameof(GetTeams), new { id = team.Id }, team);
        }
    }
}
