"""
Run this once to add new columns to the existing `users` table.
New tables are auto-created by SQLAlchemy's create_all on server start.

Usage:
    cd d:\pdf-platform\backend
    .venv\Scripts\python.exe migrate.py
"""

import asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from app.core.config import settings

ALTER_STATEMENTS = [
    # Base user fields that may be missing from an older schema
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255)",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS full_name VARCHAR(150)",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(500)",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS is_verified BOOLEAN NOT NULL DEFAULT FALSE",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW()",
    # New auth/2FA/preferences fields
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255) UNIQUE",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret VARCHAR(64)",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN NOT NULL DEFAULT FALSE",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS preferred_language VARCHAR(10) NOT NULL DEFAULT 'en'",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS processing_region VARCHAR(30) NOT NULL DEFAULT 'auto'",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token VARCHAR(255)",
    "ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token_expires TIMESTAMPTZ",
    "CREATE INDEX IF NOT EXISTS ix_users_google_id ON users(google_id)",
]


async def run():
    engine = create_async_engine(settings.DATABASE_URL, echo=True)
    async with engine.begin() as conn:
        for stmt in ALTER_STATEMENTS:
            print(f"Running: {stmt}")
            await conn.execute(__import__("sqlalchemy").text(stmt))
    await engine.dispose()
    print("\nMigration complete. New tables will be created on next server start.")


if __name__ == "__main__":
    asyncio.run(run())
