# 🚀 ABL System (Adzona)

A modern, enterprise-grade web application featuring a **React 19** SPA frontend and an **ASP.NET Core (.NET 10)** RESTful API backend, backed by **Entity Framework Core** and **Microsoft SQL Server**.

![Tech Stack](https://img.shields.io/badge/Frontend-React%2019%20%7C%20Vite%20%7C%20Tailwind-blue)
![Backend](https://img.shields.io/badge/Backend-.NET%2010%20%7C%20C%23-purple)
![Database](https://img.shields.io/badge/Database-SQL%20Server-red)
![License](https://img.shields.io/badge/License-MIT-green)

---

## 📌 Table of Contents
- [Overview & Architecture](#-overview--architecture)
- [Tech Stack](#-tech-stack)
- [Prerequisites](#-prerequisites)
- [Project Structure](#-project-structure)
- [Getting Started (Local Setup)](#-getting-started-local-setup)
- [Database Configuration & Migrations](#-database-configuration--migrations)
- [Online Server & Database Integration](#-online-server--database-integration)
- [Testing & Quality Checks](#-testing--quality-checks)
- [Deployment & Hosting (IIS / Plesk)](#-deployment--hosting-iis--plesk)
- [Security Guidelines](#-security-guidelines)

---

## 🏗 Overview & Architecture

ABL System is designed with a decoupled client-server architecture:
- **Frontend SPA**: React 19 powered by Vite, Tailwind CSS, TypeScript, and Lucide icons.
- **Backend API**: ASP.NET Core (.NET 10) RESTful web service handling authentication, resource authorization, health checks, push notifications, and data persistence via Entity Framework Core.
- **Authentication**: HTTP-Only Secure Cookies with Antiforgery CSRF protection and role-based resource policies.

---

## 🛠 Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite, TypeScript, Tailwind CSS, Vitest |
| **Backend** | ASP.NET Core (.NET 10), C#, Entity Framework Core |
| **Database** | Microsoft SQL Server |
| **Tooling & Deployment** | PowerShell scripts, IIS / Plesk FTPS, ESLint |

---

## 📋 Prerequisites

Ensure you have the following tools installed on your development machine:
- **Node.js**: `v20.x` or newer
- **.NET SDK**: `v10.0` or newer
- **Microsoft SQL Server**: Local instance or remote connection

---

## 📂 Project Structure

```text
.
├── backend/                  # ASP.NET Core .NET 10 API Project
│   ├── Controllers/          # API Controllers
│   ├── Data/                 # EF Core DbContext & Configurations
│   ├── Migrations/           # EF Core Database Migrations
│   ├── Models/               # Data Entities & DTOs
│   ├── Security/             # Auth, Push & Validation Services
│   └── appsettings.json      # API Configuration Settings
├── backend.Tests/            # Backend Integration & Unit Tests
├── public/                   # Static Public Assets & Favicons
├── src/                      # React Frontend Source Code
│   ├── components/           # UI Components
│   ├── context/              # React Context Providers
│   ├── pages/                # Page Views
│   ├── services/             # API Services & Offline Queue
│   └── utils/                # Utility Functions
├── tests/                    # Frontend Unit Tests (Vitest)
├── .env.example              # Frontend Environment Template
├── deploy.ps1                # Automated Deployment Script (FTP)
├── package.json              # Frontend Dependencies & Scripts
└── vite.config.ts            # Vite Configuration
```

---

## 🚀 Getting Started (Local Setup)

### 1. Clone the Repository
```bash
git clone https://github.com/minasarwat18/ABL-System.git
cd ABL-System
```

### 2. Install Frontend Dependencies
```bash
npm install
```

### 3. Configure Local Environment
Copy `.env.example` to `.env.local` for frontend overrides:
```env
VITE_API_URL=/api
```

Configure backend SQL Server connection string using **.NET User Secrets**:
```powershell
dotnet user-secrets --project backend/Adzona.API.csproj set "ConnectionStrings:DefaultConnection" "Server=localhost;Database=AdzonaDb;Trusted_Connection=True;TrustServerCertificate=True;"
```

### 4. Run the Application
Run both the React Vite dev server (`http://localhost:3000`) and the .NET API (`http://127.0.0.1:5000`) concurrently:
```bash
npm run dev
```
Alternatively, run them separately:
```bash
npm run dev:api       # Runs ASP.NET Core API
npm run dev:frontend  # Runs Vite Frontend Server
```

---

## 🗄 Database Configuration & Migrations

Entity Framework Core manages schema migration history in `backend/Migrations`. Pending migrations are automatically checked on application startup.

### Apply Migrations Manually
To apply database migrations to your target SQL Server database:
```bash
dotnet ef database update --project backend/Adzona.API.csproj
```

---

## 🌐 Online Server & Database Integration

Connecting the application to a live production server and database requires configuring three primary components:

### 1. Database Connection String
Configure `ConnectionStrings:DefaultConnection` on your production server host (IIS / Plesk / Azure) via Environment Variables or `web.config`:
```env
ConnectionStrings__DefaultConnection="Server=YOUR_ONLINE_SERVER_IP;Database=YOUR_PROD_DB;User Id=YOUR_USER;Password=YOUR_PASSWORD;TrustServerCertificate=True;"
```

### 2. Frontend API Endpoint (`.env`)
Set the production API URL in your root `.env` or deployment environment:
```env
VITE_API_URL=https://heuristic-newton.195-250-26-22.plesk.page/api
```

### 3. Backend CORS Allowed Origins
Ensure `backend/appsettings.json` (or host environment overrides) allows your frontend domain:
```json
"Cors": {
  "AllowedOrigins": [
    "https://heuristic-newton.195-250-26-22.plesk.page",
    "http://localhost:5173"
  ]
}
```

---

## 🧪 Testing & Quality Checks

Run local linting, type-checking, tests, and production build validation:
```bash
npm run lint       # Run ESLint checks
npm run typecheck  # Run TypeScript compiler checks
npm test           # Run Vitest suite
npm run build      # Validate production build bundle
```

---

## 🚢 Deployment & Hosting (IIS / Plesk)

### Build Assets
1. **Frontend**: Run `npm run build` to generate compiled static assets in `dist/`.
2. **Backend**: Publish the ASP.NET Core application:
   ```bash
   dotnet publish backend/Adzona.API.csproj -c Release -o ./publish_backend
   ```

### Automated FTPS Deployment
Deploy directly to host provider via PowerShell script:
```powershell
$env:ADZONA_FTP_HOST = "ftp.yourserver.com"
$env:ADZONA_FTP_USERNAME = "your_ftp_username"
$env:ADZONA_FTP_PASSWORD = "your_ftp_password"

.\deploy.ps1
```

### Health Endpoints Verification
After deployment, verify endpoint statuses:
- Liveness: `https://heuristic-newton.195-250-26-22.plesk.page/api/health/live`
- Readiness & DB Check: `https://heuristic-newton.195-250-26-22.plesk.page/api/health/ready`

---

## 🔒 Security Guidelines

- **Zero Secret Commits**: Never commit `.env` files, production connection strings, or bootstrap admin credentials to Git. Use environment variables or secret vaults.
- **Cookie & CSRF Security**: Production cookies are configured as `HTTP-Only`, `SameSite=Lax`, and `Secure` over HTTPS.
- **CORS Protection**: Wildcard origins (`*`) are disallowed for credentialed API requests.
- **Swagger Documentation**: Kept restricted to Development environments unless explicitly authorized.

