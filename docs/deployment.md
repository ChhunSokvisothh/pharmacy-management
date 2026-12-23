# Deployment

The browser only talks to the Vercel address. Vercel forwards `/api/*` to Render,
so the login cookie is first-party and works in iPad Safari without a custom domain.

## 1. Database (Supabase)
1. Create a project in the Singapore region.
2. Copy the **Session pooler** connection string (the direct connection is IPv6 only on the free plan).
3. Turn off the Data API in the project's API settings. Django is the only client, and
   otherwise the public schema can be reachable through Supabase's own API.

## 2. API (Render)
1. New > Blueprint, pick this repository (`render.yaml`).
2. Set `DATABASE_URL` to the pooler string.
3. Set `CORS_ALLOWED_ORIGINS` and `CSRF_TRUSTED_ORIGINS` to the Vercel URL, for example
   `https://your-app.vercel.app` (no trailing slash). Update them after step 3 if needed.
4. After deploy, note the hostname and check `https://<host>/api/v1/health/`.

## 3. Frontend (Vercel)
1. Put the Render hostname into `frontend/vercel.json`, commit and push.
2. Import the repository, set Root Directory to `frontend`, framework Vite.
3. Do not set `VITE_API_BASE_URL`. It defaults to `/api/v1`.

## 4. Owner account
Render's free tools do not include a shell, so run this once from your computer:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
$env:DATABASE_URL = "<pooler string>"
python manage.py createsuperuser
Remove-Item Env:DATABASE_URL
```

Use a unique password of 12 characters or more. Extra staff accounts are created at
`https://<render-host>/admin/`; add them to a group named `Manager` to allow
purchasing, editing and reports. Without a group they can only sell and view stock.

## 5. Before real use
- On the iPad: sign in, Share > Add to Home Screen, close Safari, reopen and confirm
  you are still signed in.
- Run one full flow: add product, receive stock, sell, print, export.
- Run `scripts/backup.ps1` and test restoring it into a local database with `pg_restore`.
- Delete test data by creating a fresh database before entering real stock.

## Cost and limits
Use a paid Render instance: free ones sleep when idle and the first request is slow.
Supabase Free pauses inactive projects and has no automatic backups. Back up daily
with the script, or pay for Supabase Pro.
