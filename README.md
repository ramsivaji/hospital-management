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

## Verification

`npm test` exercises the patient booking, doctor completion, prescription, follow-up, and patient review workflow against Django and a disposable PostgreSQL database. The configured database role needs permission to create test databases. `npm run build` writes the React bundle to `dist/`. A deployed frontend also needs the Django API at the same origin under `/api/`.
