# Adzona

Adzona is a React 19 frontend built with Vite and Tailwind CSS, backed by an ASP.NET Core .NET 10 API using Entity Framework Core and SQL Server.

## Prerequisites

- Node.js 20 or newer
- .NET SDK 10.0
- SQL Server reachable by the API

## Local Configuration

Install frontend dependencies:

```text
npm install
```

The Vite development server runs on `http://localhost:3000` and proxies `/api` and `/health` to the API at `http://127.0.0.1:5000`.

Frontend settings are supplied through Vite environment variables. Create `.env.local` when an override is needed and set only non-secret browser configuration, such as:

```text
VITE_API_URL=/api
```

Do not put database credentials, bootstrap passwords, or other private values in `VITE_*` variables. Vite exposes those values to the browser bundle. The frontend uses cookie authentication and an antiforgery token issued by the API.

Configure the API connection string with .NET user secrets, environment variables, or deployment-secret storage. Do not commit credentials to `backend/appsettings*.json`:

```powershell
dotnet user-secrets --project backend/Adzona.API.csproj set "ConnectionStrings:DefaultConnection" "<SQL Server connection string>"
```

For local development, configure `Cors:AllowedOrigins` for the frontend origin. The API supports an optional `BootstrapAdmin` configuration section for first-run development setup; provide its password through user secrets or a secret environment source and never document the value itself.

## Run

Run the API and frontend together:

```text
npm run dev
```

Or run them separately:

```text
npm run dev:api
npm run dev:frontend
```

The API exposes anonymous liveness and readiness endpoints at `/api/health/live` and `/api/health/ready`. Readiness includes a bounded SQL Server database check. In production their exact public URLs are `https://heuristic-newton.195-250-26-22.plesk.page/api/health/live` and `https://heuristic-newton.195-250-26-22.plesk.page/api/health/ready`.

## Checks

```text
npm run lint       # ESLint
npm run typecheck  # TypeScript compiler, kept separate from lint
npm test           # focused Vitest tests
npm run build      # Vite production build
```

The current unit tests cover pure frontend safety utilities in `src/utils/safeContent.ts`. API integration tests are not included in the frontend test command.

## Database Migrations

Entity Framework Core migrations are stored in `backend/Migrations`. The application applies pending migrations during startup. For explicit deployment control, review the migration before applying it and use the .NET EF CLI against the configured SQL Server connection:

```text
dotnet ef database update --project backend/Adzona.API.csproj
```

Do not run migrations against production until the database backup, connection target, and migration SQL have been verified. The API startup migration behavior should be coordinated with the deployment process to avoid concurrent application instances migrating at the same time.

## Security Notes

- Keep connection strings, bootstrap credentials, signing material, and platform secrets outside source control.
- Production authentication and antiforgery cookies are HTTP-only, use `SameSite=Lax`, and require HTTPS.
- The API has a fallback authenticated policy, resource authorization checks, login rate limiting, password hashing, CORS allowlisting, and health endpoints.
- Keep Swagger available only in development unless its exposure is an explicit, protected operational decision.
- Set production CORS origins to the exact frontend origins. Do not use wildcard origins with credentials.
- Use HTTPS at the public edge and forward the appropriate proxy headers when TLS terminates upstream.

## Deployment

Build the frontend with `npm run build` and publish the generated `dist` directory through the chosen static host or ASP.NET static-file deployment. Build and publish the API from `backend/Adzona.API.csproj` with the .NET 10 SDK:

```text
dotnet publish backend/Adzona.API.csproj -c Release -o <publish-directory>
```

The backend is deployed as the IIS/Plesk `/api` application. Controllers retain their `api/...` routes; startup normalizes the IIS sub-application path so public requests remain `/api/...` without becoming `/api/api/...`. Pending migrations run synchronously before the application accepts traffic, and any migration or optional bootstrap-admin failure prevents startup.

On Windows IIS, open PowerShell as Administrator and run `./setup_local_iis.ps1`. The script publishes the application, creates the `AdzonaTest` site, converts `/api` to an IIS application, enables Anonymous Authentication, and verifies both readiness and CSRF. A plain `/api` folder is not sufficient: in IIS Manager use **Convert to Application**, select a **No Managed Code** application pool, disable 32-bit applications, and enable Anonymous Authentication.

Set `ConnectionStrings__DefaultConnection` in the Plesk application environment/secret configuration. Set `Cors__AllowedOrigins__0` there only when overriding the checked-in exact HTTPS production origin. Do not put either value in a frontend `VITE_*` variable or publish output.

Set `DataProtection__KeysPath` to a persistent directory that is not deleted during deployment, for example `App_Data/DataProtection-Keys`. Back up this directory with the database. Losing it makes protected social-account payloads unreadable. On Windows the key ring is additionally protected with DPAPI for the application identity.

Before running `deploy.ps1` or `update_site.ps1`, set the following process environment variables from provider-supplied values. The scripts require explicit FTPS and stop on build, publish, or upload errors:

```powershell
$env:ADZONA_FTP_HOST = "<provider FTP host>"
$env:ADZONA_FTP_USERNAME = "<provider FTP username>"
$env:ADZONA_FTP_PASSWORD = "<provider FTP password>"
```

After deployment, verify `https://heuristic-newton.195-250-26-22.plesk.page/api/health/live` followed by `https://heuristic-newton.195-250-26-22.plesk.page/api/health/ready`.

---

## 🌐 دليل ربط المشروع بالسيرفر والداتابيز الأونلاين (Online Server & Database Setup Guide)

ربط المشروع بالسيرفر الأونلاين وقاعدة البيانات يتطلب تهيئة 3 أجزاء رئيسية:

### 1️⃣ ربط الـ Backend بقاعدة البيانات الأونلاين (SQL Server Database):
الـ Backend مكتوب بـ ASP.NET Core (.NET 10) ويحتاج إلى رابط الاتصال بقاعدة البيانات (Connection String).

#### أين تضع الـ Connection String؟
- **في بيئة التطوير المحلية (Local Development):**
  قم بإنشاء أو تعديل `backend/appsettings.Development.json` أو استخدم `dotnet user-secrets`:
  ```json
  "ConnectionStrings": {
    "DefaultConnection": "Server=YOUR_SERVER_IP_OR_HOST;Database=YOUR_DB_NAME;User Id=YOUR_DB_USER;Password=YOUR_DB_PASSWORD;TrustServerCertificate=True;"
  }
  ```
- **على السيرفر الأونلاين (Plesk / IIS / Azure):**
  يتم وضع قيمة الـ Connection String في متغيرات بيئة السيرفر (Environment Variables) أو داخل `web.config` / لوحة تحكم Plesk بـ Key اسمُه:
  `ConnectionStrings__DefaultConnection`

---

### 2️⃣ تطبيق التغييرات على قاعدة البيانات (Database Migrations):
بعد إدخال بيانات الاتصال بقاعدة البيانات، قم بتشغيل الأمر التالي لإنشاء الجداول والبيانات الأساسية في قاعدة البيانات الأونلاين:
```bash
dotnet ef database update --project backend/Adzona.API.csproj
```
*(يقوم الـ API أيضاً عند بدء التشغيل على السيرفر بفحص وتنفيذ أي Migrations معلقة تلقائياً)*.

---

### 3️⃣ ربط الـ Frontend بالـ Backend (API Connection):
الـ Frontend مكتوب بـ React 19 + Vite ويحتاج لربطه برابط الـ API الخاص بالسيرفر.

1. قم بإنشاء ملف باسم `.env` في مجلد المشروع الرئيسي (أو قم بنسخ `.env.example`).
2. ضع رابط الـ API الخاص بالسيرفر:
   ```env
   VITE_API_URL=https://your-domain.com/api
   ```
   *(في حالة الاستضافة الحالية على Plesk، الرابط هو: `https://heuristic-newton.195-250-26-22.plesk.page/api`)*.

---

### 4️⃣ ضبط النطاقات المسموح لها بالاتصال (CORS Allowed Origins):
في الـ Backend (`backend/appsettings.json` أو لوحة تحكم السيرفر)، يجب التأكد من إضافة رابط الـ Frontend إلى قائمة `Cors:AllowedOrigins`:
```json
"Cors": {
  "AllowedOrigins": [
    "https://heuristic-newton.195-250-26-22.plesk.page",
    "http://localhost:5173"
  ]
}
```

---

### 🚀 النشر والرفع التلقائي بالسيرفر (Deployment):
إذا كنت تستخدم السكربت المرفق للرفع التلقائي عبر FTP (`deploy.ps1`):
```powershell
$env:ADZONA_FTP_HOST = "ftp.yourserver.com"
$env:ADZONA_FTP_USERNAME = "your_ftp_user"
$env:ADZONA_FTP_PASSWORD = "your_ftp_password"

.\deploy.ps1
```

