# Database migrations (Alembic)

The app no longer alters tables on its own in production (`ENV=production` ⇒ `AUTO_CREATE_TABLES` off).

```powershell
cd backend
# New database (empty): create every table
.venv\Scripts\python.exe -m alembic upgrade head

# Existing database that was created by the old create_all (tables already exist):
.venv\Scripts\python.exe -m alembic stamp head      # one time: mark it as up to date

# After changing app/db/models.py:
.venv\Scripts\python.exe -m alembic revision --autogenerate -m "describe the change"
# review the generated file in alembic/versions/, then:
.venv\Scripts\python.exe -m alembic upgrade head
.venv\Scripts\python.exe -m alembic check           # must say "No new upgrade operations detected"
```

`MIGRATION_DATABASE_URL` (env var) points Alembic at another database, e.g. a scratch DB for testing.
`migrate.py` and `schema.sql` are legacy one-off scripts and are superseded by these migrations.
