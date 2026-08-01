using Microsoft.EntityFrameworkCore;
using Adzona.API.Models;

namespace Adzona.API.Data
{
    public class ApplicationDbContext : DbContext
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
            : base(options)
        {
        }

        public DbSet<Company> Companies { get; set; } = null!;
        public DbSet<Team> Teams { get; set; } = null!;
        public DbSet<Client> Clients { get; set; } = null!;
        public DbSet<RequestTask> RequestTasks { get; set; } = null!;
        public DbSet<Brief> Briefs { get; set; } = null!;
        public DbSet<ActivityLog> ActivityLogs { get; set; } = null!;
        public DbSet<TeamMember> TeamMembers { get; set; } = null!;
        public DbSet<ClientRequest> ClientRequests { get; set; } = null!;
        public DbSet<ClientAccount> ClientAccounts { get; set; } = null!;
        public DbSet<CalendarEntry> CalendarEntries { get; set; } = null!;
        public DbSet<TimeframeRecord> Timeframes { get; set; } = null!;
        public DbSet<ShootDayRecord> ShootDays { get; set; } = null!;
        public DbSet<BriefSubmission> BriefSubmissions { get; set; } = null!;
        public DbSet<ClientDataRecord> ClientDataRecords { get; set; } = null!;
        public DbSet<PushSubscription> PushSubscriptions { get; set; } = null!;

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            modelBuilder.Entity<TeamMember>()
                .HasIndex(member => member.NormalizedEmail)
                .IsUnique();
            modelBuilder.Entity<Client>()
                .HasIndex(client => client.NormalizedEmail)
                .IsUnique()
                .HasFilter("[NormalizedEmail] IS NOT NULL");

            modelBuilder.Entity<TimeframeRecord>()
                .HasIndex(timeframe => timeframe.ClientId)
                .IsUnique();

            modelBuilder.Entity<ClientDataRecord>()
                .HasIndex(record => new { record.Namespace, record.Key, record.ClientId, record.CompanyId, record.TeamId })
                .IsUnique();

            // An email address is unique within a single company once set. NULLs are filtered out
            // so legacy client rows that pre-date the email column don't collide.
            modelBuilder.Entity<Client>()
                .HasIndex(client => new { client.NormalizedEmail, client.CompanyId })
                .IsUnique()
                .HasFilter("[NormalizedEmail] IS NOT NULL");

            modelBuilder.Entity<PushSubscription>()
                .HasIndex(sub => sub.Endpoint)
                .IsUnique();

            modelBuilder.Entity<PushSubscription>()
                .HasIndex(sub => new { sub.UserId, sub.AccountType, sub.EndpointHash });

            modelBuilder.Entity<ClientRequest>()
                .HasOne(request => request.Company)
                .WithMany()
                .HasForeignKey(request => request.CompanyId)
                .OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<ClientAccount>()
                .HasOne(account => account.Company)
                .WithMany()
                .HasForeignKey(account => account.CompanyId)
                .OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<CalendarEntry>()
                .HasOne(entry => entry.Company)
                .WithMany()
                .HasForeignKey(entry => entry.CompanyId)
                .OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<TimeframeRecord>()
                .HasOne(timeframe => timeframe.Company)
                .WithMany()
                .HasForeignKey(timeframe => timeframe.CompanyId)
                .OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<ShootDayRecord>()
                .HasOne(shoot => shoot.Company)
                .WithMany()
                .HasForeignKey(shoot => shoot.CompanyId)
                .OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<BriefSubmission>()
                .HasOne(submission => submission.Company)
                .WithMany()
                .HasForeignKey(submission => submission.CompanyId)
                .OnDelete(DeleteBehavior.Restrict);

            // Seed initial companies
            modelBuilder.Entity<Company>().HasData(
                new Company { Id = "adzonaa", Name = "Adzonaa", Color = "#F59E0B", Highlight = "#FBBF24", Logo = "/Adzonaa.png" },
                new Company { Id = "brinkaa", Name = "Brinkaa", Color = "#3B82F6", Highlight = "#60A5FA", Logo = "/Brinkaa.png" },
                new Company { Id = "logfilm", Name = "Log Film", Color = "#6B7280", Highlight = "#9CA3AF", Logo = "/LOG Films.png" }
            );

            // Seed initial teams
            modelBuilder.Entity<Team>().HasData(
                new Team { Id = "studio", Name = "Studio", Icon = "Palette" },
                new Team { Id = "videos", Name = "Videos", Icon = "Video" },
                new Team { Id = "content", Name = "Content", Icon = "FileText" },
                new Team { Id = "media-buyers", Name = "Media Buyers", Icon = "BarChart" },
                new Team { Id = "data-analysis", Name = "Data Analysis", Icon = "PieChart" }
            );

            // Seed initial clients
            modelBuilder.Entity<Client>().HasData(
                new Client { Id = "c1", Name = "Al Marai", CompanyId = "adzonaa", SecurityStamp = "seed-client-c1" },
                new Client { Id = "c2", Name = "Pepsi Co", CompanyId = "adzonaa", SecurityStamp = "seed-client-c2" },
                new Client { Id = "c3", Name = "Netflix", CompanyId = "brinkaa", SecurityStamp = "seed-client-c3" },
                new Client { Id = "c4", Name = "Spotify", CompanyId = "brinkaa", SecurityStamp = "seed-client-c4" },
                new Client { Id = "c5", Name = "Emaar", CompanyId = "logfilm", SecurityStamp = "seed-client-c5" },
                new Client { Id = "c6", Name = "EMA", CompanyId = "logfilm", SecurityStamp = "seed-client-c6" }
            );

        }
    }
}
