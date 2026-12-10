# CarePoint hospital management

CarePoint is a fictional clinic demo with a React and Vite frontend, a Django JSON API, and PostgreSQL. Patients can book and cancel visits, edit their profiles, and review prescriptions. Doctors can manage their own appointment schedules, write prescriptions, and recommend follow-ups.

## Open the configured Windows workspace

Open http://127.0.0.1:5173 while the development servers are running. The project-local PostgreSQL cluster uses port 55439 and reads credentials from the ignored `.env` file. To restart after a reboot, run the following commands from the repository root in PowerShell. Run the last two commands in separate terminals.

```powershell
pg_ctl -D .local/database -l .local/database.log -o '-p 55439 -h 127.0.0.1' start
.\.venv\Scripts\python backend/manage.py runserver 127.0.0.1:8000
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

| Portal | Demo email | Password |
| --- | --- | --- |
| Patient | patient@demo.com | patient123 |
| Doctor | doctor@demo.com | doctor123 |

The doctor sign-in screen also lists the other seeded clinicians. Use fictional information with these shared demo accounts.

## Set up another checkout

Use Python 3.12+, PostgreSQL 14+, and Node.js 22.12+. Create a PostgreSQL database and a login role that owns it. From the repository root:

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
Copy-Item .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(50))"
```

Paste the generated value into `DJANGO_SECRET_KEY` in `.env`. Set the PostgreSQL database, host, port, username, and password to match your database.

```powershell
.\.venv\Scripts\python backend/manage.py migrate
.\.venv\Scripts\python backend/manage.py seed_demo
npm ci
```

Start Django and Vite using the last two commands in the workspace instructions above. Vite forwards requests under `/api/` to Django. Session cookies and CSRF tokens protect authenticated writes. Earlier browser-only demo records stay in that browser. The database starts with its own fictional sample records.

## Deploy CarePoint to Vercel

Use the `codex/carepoint-vercel` branch and the repository root (`.`) for this version of CarePoint. Set that branch as the production branch when enabling Git deployments. The root `vercel.json` builds the React site with Vite, sends `/api/*` to the Python Django function, and supports direct links to patient and doctor pages.

1. Create a Vercel project for CarePoint. In its Storage settings, connect a hosted PostgreSQL database dedicated to this app. Set `DATABASE_URL` (or `POSTGRES_URL`) to its pooled TLS connection string in Production. Preview deployments should use a separate database.
2. Set `DJANGO_SECRET_KEY` in the same environment to a persistent random secret. Generate one with `python -c "import secrets; print(secrets.token_urlsafe(50))"`. For custom domains, set `DJANGO_ALLOWED_HOSTS` to their comma-separated hostnames.
3. From this checkout, link the Vercel CLI to that project. With the project's Production variables available to the shell, run the database migrations and seed the fictional demo accounts once. On Windows, the CLI can inject those variables for each command:

   ```powershell
   npx vercel env run --environment=production -- .\.venv\Scripts\python.exe backend/manage.py migrate --noinput
   npx vercel env run --environment=production -- .\.venv\Scripts\python.exe backend/manage.py seed_demo
   ```

4. Run `npx vercel deploy --prod` from the repository root. Check the homepage, a direct link such as `/login/patient`, and `/api/session/`. Sign in with the demo patient account to verify the database-backed portal.

## Verification

`npm test` exercises the patient booking, doctor completion, prescription, follow-up, and patient review workflow against Django and a disposable PostgreSQL database. The configured database role needs permission to create test databases. `npm run build` writes the React bundle to `dist/`. A deployed frontend also needs the Django API at the same origin under `/api/`.
