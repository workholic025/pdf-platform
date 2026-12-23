# DoxPDF

Free online PDF and image tools. Most tools run **entirely in your browser** (files never leave your device); heavier ones (OCR, Office conversions, PDF/A, translation…) are processed on the server and **auto-deleted after 2 days**.

- **38 PDF tools** — merge, split, compress, rotate, crop, edit, sign, protect/unlock, redact, watermark, OCR, PDF ⇄ Word/Excel/PowerPoint/JPG/Markdown, and more
- **13 image tools** — compress, resize, crop, convert, upscale, remove background, watermark, meme generator…
- **No signup needed.** Optional accounts add a dashboard with usage and task history.

## Tech stack

| Part | Stack |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 3, `pdf-lib`, `pdfjs-dist` |
| Backend | FastAPI, SQLAlchemy (async) + PostgreSQL, Alembic, slowapi rate limiting |
| Processing | PyMuPDF, pikepdf, LibreOffice, Tesseract / OCRmyDPF, Playwright |
| Optional | Redis (shared rate limits, Celery), Cloudflare R2 storage, Sentry |

## Repository layout

```
backend/    FastAPI app (app/), Alembic migrations (alembic/), smoke test (scripts/)
frontend/   Next.js app (src/app, src/components, src/config)
deploy/     Dockerfiles, docker-compose.yml, nginx.conf
```

## Getting started (development)

**Prerequisites:** Node 20+, Python 3.11+, PostgreSQL. For the server-side tools you also need LibreOffice, Tesseract (+ language data) and Ghostscript on your `PATH`.

### 1. Backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
copy .env.example .env        # then edit DATABASE_URL, JWT_SECRET, CERT_ENCRYPTION_KEY …
.\start.ps1                   # API on http://localhost:8000  (docs at /docs in development)
```

In development the tables are created automatically on startup.

### 2. Frontend

```powershell
cd frontend
npm install
# create .env.local with:  NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
npm run dev                   # http://localhost:3000
```

For a production-like check: `npm run build && npm start`.

## Configuration

Backend settings come from `backend/.env` (see `.env.example` for all options). The important ones:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection (`postgresql+asyncpg://…`) |
| `JWT_SECRET`, `CERT_ENCRYPTION_KEY` | Secrets — generate your own, never commit them |
| `CORS_ORIGINS` | Allowed frontend origin(s) |
| `ENV` | `production` disables `/docs`, switches to JSON logs, and stops auto-creating tables |
| `FILE_TTL_MINUTES` | How long server-processed files are kept (default `2880` = 2 days) |
| `RATE_LIMIT_REDIS` / `REDIS_URL` | Share rate-limit counters across workers |
| `MAX_BATCH_TOTAL_MB` | Total upload cap for one batch request |
| `SENTRY_DSN` | Enables Sentry error reporting when set |

Frontend variables: `NEXT_PUBLIC_API_URL` (backend URL — also used to build the Content-Security-Policy) and `NEXT_PUBLIC_SITE_URL` (public site URL for canonical links, sitemap and structured data).

## Database migrations

Production schemas are managed with Alembic (see [backend/alembic/README.md](backend/alembic/README.md)):

```powershell
cd backend
.venv\Scripts\python.exe -m alembic upgrade head      # new database
.venv\Scripts\python.exe -m alembic stamp head        # existing database created before migrations
```

## Testing

With the API running (a throwaway instance on another port is fine):

```powershell
cd backend
.venv\Scripts\python.exe scripts\smoke_test.py --base http://localhost:8001
```

It exercises uploads, validation, auth, downloads, expiry (410), batch and the cleanup job, using a throw-away user. Type-check the frontend with `npx tsc --noEmit`.

## Deployment

`deploy/` contains Dockerfiles for both apps, a `docker-compose.yml` and an nginx config. For production:

1. Set `ENV=production`, strong secrets, your real `CORS_ORIGINS`, and `NEXT_PUBLIC_SITE_URL` / `NEXT_PUBLIC_API_URL`.
2. Run `alembic upgrade head`.
3. Optionally enable `RATE_LIMIT_REDIS=true` and `SENTRY_DSN`.
4. Serve behind HTTPS (the frontend sends HSTS and a strict CSP in production).

## Privacy & security notes

- Browser-only tools never upload your files.
- Server-processed files live in per-task folders and are deleted automatically after the retention window; expired downloads return `410 Gone`.
- Access tokens are short-lived (60 min) and sent only in the `Authorization` header; the refresh token is an HttpOnly cookie.
- Security headers (CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`) are set in `frontend/next.config.ts`.

## License

No license has been added yet. Until one is, all rights are reserved by the author.
