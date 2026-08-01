using System;
using System.Linq;
using Adzona.API.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace Adzona.API.Security;

public static class InspectDb
{
    public static async Task DumpUsersAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        
        Console.WriteLine("=================== DUMPING TEAM MEMBERS ===================");
        var members = await db.TeamMembers.AsNoTracking().ToListAsync();
        foreach (var m in members)
        {
            Console.WriteLine($"ID: {m.Id} | Name: '{m.Name}' | Email: '{m.Email}' | NormalizedEmail: '{m.NormalizedEmail}' | Role: '{m.Role}' | TeamId: '{m.TeamId}'");
        }
        Console.WriteLine($"TOTAL TEAM MEMBERS IN DB: {members.Count}");
        
        Console.WriteLine("=================== DUMPING CLIENTS ===================");
        var clients = await db.Clients.AsNoTracking().ToListAsync();
        foreach (var c in clients)
        {
            Console.WriteLine($"ID: {c.Id} | Name: '{c.Name}' | Email: '{c.Email}' | PlainPassword: '{c.PlainPassword}'");
        }
        Console.WriteLine($"TOTAL CLIENTS IN DB: {clients.Count}");
        Console.WriteLine("===========================================================");
    }
}
