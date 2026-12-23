"""Run external programs (LibreOffice, ocrmypdf/Tesseract) with a hard timeout.

``subprocess.run(timeout=...)`` only kills the direct child. LibreOffice and
ocrmypdf spawn helpers (soffice.bin, tesseract, gs...) that would otherwise be
left running after a timeout, hogging CPU and holding files open. This helper
kills the whole process tree.
"""
import subprocess
import sys


def _kill_tree(pid: int) -> None:
    try:
        import psutil
        try:
            parent = psutil.Process(pid)
        except psutil.NoSuchProcess:
            return
        procs = parent.children(recursive=True) + [parent]
        for p in procs:
            try:
                p.kill()
            except psutil.NoSuchProcess:
                pass
        psutil.wait_procs(procs, timeout=5)
    except ImportError:  # psutil missing: best effort
        if sys.platform == "win32":
            subprocess.run(["taskkill", "/F", "/T", "/PID", str(pid)],
                           capture_output=True, timeout=10)
        else:
            import os, signal
            try:
                os.killpg(os.getpgid(pid), signal.SIGKILL)
            except (ProcessLookupError, PermissionError):
                pass


def run_cmd(
    cmd: list[str],
    timeout: int,
    *,
    env: dict | None = None,
    capture: bool = False,
    check: bool = False,
) -> subprocess.CompletedProcess:
    """Like subprocess.run, but kills the entire process tree on timeout.

    Raises subprocess.TimeoutExpired / CalledProcessError like subprocess.run.
    """
    kwargs: dict = {"env": env, "text": True}
    if capture:
        kwargs["stdout"] = subprocess.PIPE
        kwargs["stderr"] = subprocess.PIPE
    if sys.platform != "win32":
        kwargs["start_new_session"] = True
    proc = subprocess.Popen(cmd, **kwargs)
    try:
        out, err = proc.communicate(timeout=timeout)
    except subprocess.TimeoutExpired:
        _kill_tree(proc.pid)
        try:
            proc.communicate(timeout=5)
        except Exception:
            pass
        raise
    except BaseException:
        _kill_tree(proc.pid)
        raise
    result = subprocess.CompletedProcess(cmd, proc.returncode, out, err)
    if check and proc.returncode != 0:
        raise subprocess.CalledProcessError(proc.returncode, cmd, out, err)
    return result
