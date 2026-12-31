import os
import sys

import uvicorn

if __name__ == "__main__":
    # Psycopg needs a selector loop for asynchronous connections on Windows.
    loop = "asyncio:SelectorEventLoop" if sys.platform == "win32" else "auto"
    os.environ.setdefault("BAKONG_DIAGNOSTICS", "true")
    os.environ.setdefault("STRIPE_DIAGNOSTICS", "true")
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, loop=loop)
