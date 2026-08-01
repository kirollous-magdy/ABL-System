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
    public class CompaniesController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public CompaniesController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<Company>>> GetCompanies()
        {
            return await _context.Companies.ToListAsync();
        }

        [HttpPost]
        [Authorize(Roles = AppRoles.ClientManagers)]
        public async Task<ActionResult<Company>> PostCompany(Company company)
        {
            _context.Companies.Add(company);
            await _context.SaveChangesAsync();

            return CreatedAtAction(nameof(GetCompanies), new { id = company.Id }, company);
        }

        [HttpPut("{id}")]
        [Authorize(Roles = AppRoles.ClientManagers)]
        public async Task<IActionResult> PutCompany(string id, Company company)
        {
            if (!string.Equals(id, company.Id, StringComparison.Ordinal))
            {
                return BadRequest();
            }

            var existing = await _context.Companies.FindAsync(id);
            if (existing == null)
            {
                return NotFound();
            }

            existing.Name = company.Name;
            existing.Color = company.Color;
            existing.Highlight = company.Highlight;
            existing.Logo = company.Logo;
            await _context.SaveChangesAsync();
            return NoContent();
        }
    }
}
