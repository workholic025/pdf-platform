"""End-to-end smoke test for server-side processing + 2-day expiry.

    cd backend
    .venv\\Scripts\\python.exe scripts\\smoke_test.py                # API on http://localhost:8000
    .venv\\Scripts\\python.exe scripts\\smoke_test.py --base http://localhost:8001

Needs the API running, plus access to the same .env (DB + LOCAL_STORAGE_PATH) so it can
age rows/files artificially. It creates a throw-away user and deletes it at the end.
Exit code 0 = everything passed.
"""
import argparse
import asyncio
import io
import os
import sys
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.chdir(ROOT)

import fitz  # noqa: E402
import httpx  # noqa: E402
import pikepdf  # noqa: E402
import psycopg2  # noqa: E402

from app.core.config import settings  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("--base", default="http://localhost:8000")
BASE = ap.parse_args().base.rstrip("/") + "/api/v1"
STORAGE = Path(settings.LOCAL_STORAGE_PATH)
DB_DSN = settings.DATABASE_URL.replace("postgresql+asyncpg://", "postgresql://")

passed = failed = 0


def check(name: str, ok: bool, detail: str = "") -> None:
    global passed, failed
    passed += ok
    failed += (not ok)
    print(f"  [{'PASS' if ok else 'FAIL'}] {name}" + (f"  -> {detail}" if detail and not ok else ""))


def make_pdf(pages: int = 3) -> bytes:
    doc = fitz.open()
    for i in range(pages):
        page = doc.new_page()
        page.insert_text((72, 72), f"DoxPDF smoke test page {i + 1} " + "lorem ipsum " * 40)
    data = doc.tobytes()
    doc.close()
    return data


def encrypted_pdf() -> bytes:
    buf = io.BytesIO()
    with pikepdf.open(io.BytesIO(make_pdf(1))) as pdf:
        pdf.save(buf, encryption=pikepdf.Encryption(user="secret", owner="secret"))
    return buf.getvalue()


def sql(query: str, args=()):
    with psycopg2.connect(DB_DSN) as conn, conn.cursor() as cur:
        cur.execute(query, args)
        return cur.fetchall() if cur.description else None


def task_dir(task_id: str) -> Path:
    return STORAGE / task_id


def main() -> int:
    c = httpx.Client(timeout=180)

    print(f"API: {BASE}\nStorage: {STORAGE.resolve()}\nFILE_TTL_MINUTES={settings.FILE_TTL_MINUTES}  IMMEDIATE_CLEANUP={settings.IMMEDIATE_CLEANUP}\n")
    check("config: TTL is 2880 min (2 days)", settings.FILE_TTL_MINUTES == 2880, str(settings.FILE_TTL_MINUTES))
    check("config: IMMEDIATE_CLEANUP is false", settings.IMMEDIATE_CLEANUP is False)

    # ── 1. guest: process, per-task dir, scratch cleanup, expires_at ─────────
    print("\n1) Guest compress")
    r = c.post(f"{BASE}/tasks/compress", files={"file": ("a.pdf", make_pdf(), "application/pdf")})
    check("POST /tasks/compress -> 200", r.status_code == 200, r.text[:200])
    tid = r.json().get("task_id", "")
    d = task_dir(tid)
    files = sorted(p.name for p in d.iterdir()) if d.is_dir() else []
    check("job isolated in temp_storage/<task_id>/", d.is_dir(), str(d))
    check("only the final output kept (input/scratch deleted)", files == ["compressed.pdf"], str(files))
    row = sql("select status, created_at, expires_at from tasks where id=%s", (tid,))[0]
    ttl = row[2] - row[1]
    check("DB expires_at = created_at + 2880 min", abs(ttl - timedelta(minutes=2880)) < timedelta(seconds=2), str(ttl))
    st = c.get(f"{BASE}/tasks/{tid}")
    check("GET /tasks/<id> -> completed", st.status_code == 200 and st.json()["status"] == "completed", st.text[:150])
    dl = c.get(f"{BASE}/tasks/{tid}/download")
    check("guest download -> 200 application/pdf",
          dl.status_code == 200 and dl.headers["content-type"].startswith("application/pdf") and dl.content[:4] == b"%PDF")
    check("Content-Disposition is attachment", "attachment" in dl.headers.get("content-disposition", ""), dl.headers.get("content-disposition", ""))

    # ── 2. validation errors (clean JSON, nothing left on disk) ──────────────
    print("\n2) Upload validation")
    before = {p.name for p in STORAGE.iterdir()}
    r = c.post(f"{BASE}/tasks/compress", files={"file": ("x.pdf", b"this is not a pdf at all", "application/pdf")})
    check("not a PDF -> 400 JSON", r.status_code == 400 and "detail" in r.json(), f"{r.status_code} {r.text[:120]}")
    r = c.post(f"{BASE}/tasks/compress", files={"file": ("e.pdf", b"", "application/pdf")})
    check("empty file -> 400 JSON", r.status_code == 400 and "detail" in r.json(), f"{r.status_code} {r.text[:120]}")
    r = c.post(f"{BASE}/tasks/compress", files={"file": ("p.pdf", encrypted_pdf(), "application/pdf")})
    check("password-protected -> 422 JSON", r.status_code == 422 and "password" in r.json()["detail"].lower(), f"{r.status_code} {r.text[:120]}")
    corrupt = make_pdf()[:600] + b"\x00" * 200
    r = c.post(f"{BASE}/tasks/compress", files={"file": ("c.pdf", corrupt, "application/pdf")})
    check("corrupt PDF -> 422 JSON", r.status_code == 422 and "detail" in r.json(), f"{r.status_code} {r.text[:120]}")
    r = c.post(f"{BASE}/tasks/word-to-pdf", files={"file": ("fake.docx", b"MZ\x90\x00 not a zip", "application/octet-stream")})
    check("fake .docx (bad magic bytes) -> 400 JSON", r.status_code == 400 and "detail" in r.json(), f"{r.status_code} {r.text[:120]}")
    r = c.post(f"{BASE}/tasks/office-to-pdf", files={"file": ("x.exe", b"MZ", "application/octet-stream")})
    check("disallowed extension -> 400 JSON", r.status_code == 400 and "detail" in r.json(), f"{r.status_code} {r.text[:120]}")
    leaked = {p.name for p in STORAGE.iterdir()} - before
    check("rejected uploads leave no files behind", not leaked, str(leaked))

    # ── 3. logged-in user: Authorization header only, ownership ───────────────────────
    print("\n3) Logged-in user")
    email = f"smoke-{uuid.uuid4().hex[:8]}@example.com"
    r = c.post(f"{BASE}/auth/register", json={"email": email, "password": "Smoke-Test-123!", "full_name": "Smoke"})
    if r.status_code not in (200, 201):
        check("register throw-away user", False, f"{r.status_code} {r.text[:200]}")
    else:
        token = r.json()["access_token"]
        H = {"Authorization": f"Bearer {token}"}
        r = c.post(f"{BASE}/tasks/compress", headers=H, files={"file": ("u.pdf", make_pdf(), "application/pdf")})
        check("authenticated compress -> 200", r.status_code == 200, r.text[:150])
        utid = r.json().get("task_id", "")
        check("poll with Authorization header", c.get(f"{BASE}/tasks/{utid}", headers=H).status_code == 200)
        check("poll as guest -> 403", c.get(f"{BASE}/tasks/{utid}").status_code == 403)
        a = c.get(f"{BASE}/tasks/{utid}/download", headers=H)
        check("download with Authorization header -> 200", a.status_code == 200 and a.content[:4] == b"%PDF")
        b = c.get(f"{BASE}/tasks/{utid}/download", params={"token": token})
        check("download with ?token= is no longer accepted -> 403", b.status_code == 403)
        check("download as guest -> 403", c.get(f"{BASE}/tasks/{utid}/download").status_code == 403)

    # ── 3b. batch: streamed to disk, validated, no leftovers ─────────────────
    print("\n3b) Batch endpoint")
    before = {p.name for p in STORAGE.iterdir()}
    r = c.post(f"{BASE}/tasks/batch", data={"tool_type": "compress"},
               files=[("files", ("a.pdf", make_pdf(), "application/pdf")), ("files", ("b.pdf", make_pdf(), "application/pdf"))])
    ok = r.status_code == 200 and r.json().get("completed") == 2
    check("batch compress of 2 PDFs -> 2 completed", ok, f"{r.status_code} {r.text[:200]}")
    r = c.post(f"{BASE}/tasks/batch", data={"tool_type": "compress"},
               files=[("files", ("a.pdf", make_pdf(), "application/pdf")), ("files", ("x.pdf", b"not a pdf", "application/pdf"))])
    check("batch with a non-PDF -> 400 JSON", r.status_code == 400 and "detail" in r.json(), f"{r.status_code} {r.text[:150]}")
    r = c.post(f"{BASE}/tasks/batch", data={"tool_type": "compress"}, files=[("files", ("e.pdf", b"", "application/pdf"))])
    check("batch with an empty file -> 400", r.status_code == 400, f"{r.status_code} {r.text[:150]}")
    new_dirs = {p.name for p in STORAGE.iterdir()} - before
    check("rejected batches leave no files behind (only the 2 completed tasks remain)", len(new_dirs) <= 2, str(new_dirs))

    # ── 4. expiry: 410 Gone ──────────────────────────────────────────────────
    print("\n4) Expiry (2 days)")
    sql("update tasks set expires_at = now() - interval '1 minute' where id=%s", (tid,))
    r = c.get(f"{BASE}/tasks/{tid}/download")
    msg = r.json().get("detail", "") if r.headers.get("content-type", "").startswith("application/json") else ""
    check("expired download -> 410 Gone", r.status_code == 410, f"{r.status_code} {r.text[:120]}")
    check("410 message mentions auto-deleted after 2 days", "auto-deleted after 2 days" in msg, msg)
    check("expired task status in DB = expired", sql("select status from tasks where id=%s", (tid,))[0][0] == "expired")
    check("expired task directory deleted from disk", not task_dir(tid).exists())

    # ── 5. background purge + orphan sweep ───────────────────────────────────
    print("\n5) Background cleanup")
    r = c.post(f"{BASE}/tasks/compress", files={"file": ("b.pdf", make_pdf(), "application/pdf")})
    t2 = r.json()["task_id"]
    sql("update tasks set expires_at = now() - interval '1 minute' where id=%s", (t2,))
    stuck = str(uuid.uuid4())
    sql("insert into tasks (id, tool_type, status, input_key, file_size_bytes, metadata_json, created_at, expires_at) "
        "values (%s,'compress','processing',%s,0,'{}', now() - interval '3 hours', now() + interval '2 days')", (stuck, f"{stuck}/input.pdf"))
    orphan = STORAGE / f"orphan-{uuid.uuid4().hex[:8]}"
    orphan.mkdir()
    (orphan / "leftover.bin").write_bytes(b"x" * 1024)
    old = time.time() - 49 * 3600
    os.utime(orphan / "leftover.bin", (old, old))
    os.utime(orphan, (old, old))
    fresh = STORAGE / f"fresh-{uuid.uuid4().hex[:8]}"
    fresh.mkdir()
    (fresh / "keep.bin").write_bytes(b"y")

    from app.workers.cleanup import purge_expired_files_sync
    stats = purge_expired_files_sync()
    print(f"     purge stats: {stats}")
    check("purge: expired task output removed + marked expired",
          not task_dir(t2).exists() and sql("select status from tasks where id=%s", (t2,))[0][0] == "expired")
    check("purge: stuck 'processing' task marked failed", sql("select status from tasks where id=%s", (stuck,))[0][0] == "failed")
    check("purge: orphan older than 48 h removed", not orphan.exists())
    check("purge: fresh files untouched", fresh.exists())
    # a non-expired completed task must survive a purge
    check("purge: unexpired user task still downloadable",
          'utid' not in dir() or c.get(f"{BASE}/tasks/{utid}/download", headers={"Authorization": f"Bearer {token}"}).status_code == 200)

    # ── cleanup test data ────────────────────────────────────────────────────
    fresh_files = list(fresh.iterdir())
    for f in fresh_files:
        f.unlink()
    fresh.rmdir()
    sql("delete from tasks where id in (%s,%s)", (stuck, t2))
    try:
        if "token" in locals():
            c.delete(f"{BASE}/dashboard/profile", headers=H)
    except Exception:
        pass

    print(f"\n{passed} passed, {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
