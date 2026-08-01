using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Adzona.API.Data;
using Adzona.API.Models;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Adzona.API.Security;

namespace Adzona.API.Controllers
{
    [ApiController]
    [Authorize]
    [Route("api/[controller]")]
    public class BriefsController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public BriefsController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        [Authorize(Roles = AppRoles.Staff)]
        public async Task<ActionResult<IEnumerable<BriefResponseDto>>> GetBriefs()
        {
            var briefs = await _context.Briefs.ToListAsync();
            var response = briefs.Select(b => new BriefResponseDto
            {
                Id = b.Id,
                Title = b.Title,
                CompanyId = b.CompanyId,
                UpdatedAt = b.UpdatedAt.ToString("yyyy-MM-ddTHH:mm:ssZ"),
                Pages = string.IsNullOrEmpty(b.PagesJson) 
                    ? new object[0] 
                    : JsonSerializer.Deserialize<object[]>(b.PagesJson) ?? new object[0]
            });
            return Ok(response);
        }

        [HttpPost]
        [Authorize(Roles = AppRoles.ClientManagers)]
        public async Task<IActionResult> PostBrief([FromBody] BriefDto dto)
        {
            if (string.IsNullOrEmpty(dto.Id))
            {
                dto.Id = $"b_{Guid.NewGuid().ToString().Substring(0, 8)}";
            }

            var brief = await _context.Briefs.FindAsync(dto.Id);
            if (brief == null)
            {
                brief = new Brief { Id = dto.Id };
                _context.Briefs.Add(brief);
            }
            else
            {
                if (!ResourceAuthorization.IsClientManager(User))
                {
                    return Forbid();
                }
            }

            brief.Title = dto.Title;
            brief.CompanyId = dto.CompanyId;
            brief.UpdatedAt = DateTime.UtcNow;
            brief.PagesJson = JsonSerializer.Serialize(dto.Pages);

            await _context.SaveChangesAsync();

            return Ok(new { success = true, id = brief.Id });
        }
    }

    public class BriefDto
    {
        public string Id { get; set; } = null!;
        public string Title { get; set; } = null!;
        public string CompanyId { get; set; } = null!;
        public object[] Pages { get; set; } = null!;
    }

    public class BriefResponseDto
    {
        public string Id { get; set; } = null!;
        public string Title { get; set; } = null!;
        public string CompanyId { get; set; } = null!;
        public string UpdatedAt { get; set; } = null!;
        public object[] Pages { get; set; } = null!;
    }
}
