import argparse
import os
import sys
from pathlib import Path

import uvicorn


def use_installed_libpq():
    """Use the PostgreSQL client installed on Windows when the bundled driver is blocked."""
    try:
        import psycopg  # noqa: F401
        return
    except ImportError:
        for name in [name for name in sys.modules if name.partition(".")[0].startswith("psycopg")]:
            del sys.modules[name]
    program_files = Path(os.environ.get("ProgramFiles", "C:/Program Files"))
    libraries = sorted(program_files.glob("PostgreSQL/*/bin/libpq.dll"))
    if not libraries:
        raise SystemExit("Install PostgreSQL for Windows, which provides libpq.dll.")
    os.environ["PATH"] = f"{libraries[-1].parent}{os.pathsep}{os.environ['PATH']}"
    os.environ["PSYCOPG_IMPL"] = "python"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run the local payment service.")
    parser.add_argument("--port", type=int, default=8000, help="Local HTTP port (default: 8000)")
    args = parser.parse_args()
    # Psycopg needs a selector loop for asynchronous connections on Windows.
    loop = "asyncio:SelectorEventLoop" if sys.platform == "win32" else "auto"
    if sys.platform == "win32":
        use_installed_libpq()
    os.environ.setdefault("BAKONG_DIAGNOSTICS", "true")
    os.environ.setdefault("STRIPE_DIAGNOSTICS", "true")
    uvicorn.run("app.main:app", host="127.0.0.1", port=args.port, loop=loop)
