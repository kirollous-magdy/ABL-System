-- SQL Server Remote Database Schema DDL for Adzona Workflow Management System

-- Create Database (Optional, run on your remote SQL Server instance)
-- CREATE DATABASE AdzonaDB;
-- USE AdzonaDB;

-- 1. Companies Table
CREATE TABLE [Companies] (
    [Id] NVARCHAR(50) NOT NULL PRIMARY KEY,
    [Name] NVARCHAR(100) NOT NULL,
    [Color] NVARCHAR(20) NOT NULL,
    [Highlight] NVARCHAR(20) NOT NULL,
    [Logo] NVARCHAR(255) NULL
);

-- Seed Companies
INSERT INTO [Companies] ([Id], [Name], [Color], [Highlight], [Logo]) VALUES
('adzonaa', 'Adzonaa', '#F59E0B', '#FBBF24', '/Adzonaa.png'),
('brinkaa', 'Brinkaa', '#3B82F6', '#60A5FA', '/Brinkaa.png'),
('logfilm', 'Log Film', '#6B7280', '#9CA3AF', '/LOG Films.png');

-- 2. Teams Table
CREATE TABLE [Teams] (
    [Id] NVARCHAR(50) NOT NULL PRIMARY KEY,
    [Name] NVARCHAR(100) NOT NULL,
    [Icon] NVARCHAR(50) NOT NULL
);

-- Seed Teams
INSERT INTO [Teams] ([Id], [Name], [Icon]) VALUES
('studio', 'Studio', 'Palette'),
('videos', 'Videos', 'Video'),
('content', 'Content', 'FileText'),
('media-buyers', 'Media Buyers', 'BarChart'),
('data-analysis', 'Data Analysis', 'PieChart');

-- 3. Clients Table
CREATE TABLE [Clients] (
    [Id] NVARCHAR(50) NOT NULL PRIMARY KEY,
    [Name] NVARCHAR(150) NOT NULL,
    [Email] NVARCHAR(150) NULL,
    [NormalizedEmail] NVARCHAR(150) NULL,
    [PasswordHash] NVARCHAR(500) NULL,
    [SecurityStamp] NVARCHAR(64) NULL,
    [IsArchived] BIT NOT NULL DEFAULT 0,
    [Avatar] NVARCHAR(255) NULL,
    [AllowCalendarDownload] BIT NOT NULL DEFAULT 0,
    [CompanyId] NVARCHAR(50) NOT NULL FOREIGN KEY REFERENCES [Companies]([Id]) ON DELETE CASCADE
);

CREATE UNIQUE INDEX [IX_Clients_NormalizedEmail] ON [Clients] ([NormalizedEmail]) WHERE [NormalizedEmail] IS NOT NULL;

-- Seed Clients
INSERT INTO [Clients] ([Id], [Name], [CompanyId]) VALUES
('c1', 'Al Marai', 'adzonaa'),
('c2', 'Pepsi Co', 'adzonaa'),
('c3', 'Netflix', 'brinkaa'),
('c4', 'Spotify', 'brinkaa'),
('c5', 'Emaar', 'logfilm'),
('c6', 'EMA', 'logfilm');

-- 4. Requests / Tasks Table
CREATE TABLE [RequestTasks] (
    [Id] NVARCHAR(50) NOT NULL PRIMARY KEY,
    [Title] NVARCHAR(255) NOT NULL,
    [CompanyId] NVARCHAR(50) NOT NULL FOREIGN KEY REFERENCES [Companies]([Id]) ON DELETE CASCADE,
    [Status] NVARCHAR(50) NOT NULL,
    [Priority] NVARCHAR(50) NOT NULL,
    [Team] NVARCHAR(50) NOT NULL,
    [AssigneesJson] NVARCHAR(MAX) NULL,
    [Comments] INT DEFAULT 0,
    [Links] INT DEFAULT 0,
    [Deadline] NVARCHAR(50) NULL
);

-- 5. Briefs Table
CREATE TABLE [Briefs] (
    [Id] NVARCHAR(50) NOT NULL PRIMARY KEY,
    [Title] NVARCHAR(255) NOT NULL,
    [CompanyId] NVARCHAR(50) NOT NULL FOREIGN KEY REFERENCES [Companies]([Id]) ON DELETE CASCADE,
    [UpdatedAt] DATETIME NOT NULL DEFAULT GETDATE(),
    [PagesJson] NVARCHAR(MAX) NOT NULL
);

-- 6. ActivityLogs Table
CREATE TABLE [ActivityLogs] (
    [Id] NVARCHAR(50) NOT NULL PRIMARY KEY,
    [User] NVARCHAR(150) NOT NULL,
    [Action] NVARCHAR(100) NOT NULL,
    [Details] NVARCHAR(MAX) NOT NULL,
    [Time] NVARCHAR(100) NOT NULL,
    [Type] NVARCHAR(50) NOT NULL,
    [CompanyId] NVARCHAR(50) NOT NULL FOREIGN KEY REFERENCES [Companies]([Id]) ON DELETE CASCADE
);

-- 7. TeamMembers Table
CREATE TABLE [TeamMembers] (
    [Id] INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [Name] NVARCHAR(150) NOT NULL,
    [Role] NVARCHAR(50) NOT NULL,
    [TeamId] NVARCHAR(50) NOT NULL,
    [TeamName] NVARCHAR(100) NOT NULL,
    [Email] NVARCHAR(150) NOT NULL,
    [Workload] INT NOT NULL DEFAULT 0,
    [Avatar] NVARCHAR(100) NOT NULL,
    [Status] NVARCHAR(50) NOT NULL,
    [NormalizedEmail] NVARCHAR(150) NOT NULL,
    [PasswordHash] NVARCHAR(500) NOT NULL,
    [SecurityStamp] NVARCHAR(64) NOT NULL,
    [IsArchived] BIT NOT NULL DEFAULT 0,
    [CanViewTeamPage] BIT NOT NULL DEFAULT 1,
    [CanCreateTeamAccounts] BIT NOT NULL DEFAULT 0,
    [CanViewAllTeams] BIT NOT NULL DEFAULT 0,
    [CanManageTeam] BIT NOT NULL DEFAULT 0,
    [CanManageAllTeams] BIT NOT NULL DEFAULT 0,
    [CanAccessSettingsTools] BIT NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX [IX_TeamMembers_NormalizedEmail] ON [TeamMembers] ([NormalizedEmail]);

-- Login accounts are intentionally not seeded. In Development, configure BootstrapAdmin
-- through environment variables or user-secrets; the application hashes it immediately.
