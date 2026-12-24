"""Run isolated, local-only ChordMaster MCP and disposable PostgreSQL."""
import os
import secrets
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import httpx
from rehearse import BACKEND, ORIGIN, PUBLIC, seed

HERE=Path(__file__).resolve().parent
SERVICE=HERE.parent
APP="http://127.0.0.1:3417"


def runtime():
    candidates=[Path(os.environ["PGLITE_PATH"])] if os.environ.get("PGLITE_PATH") else [
        HERE/"node_modules/@electric-sql/pglite",
        Path(tempfile.gettempdir())/"chordmaster-sql-validation/node_modules/@electric-sql/pglite",
        Path("/tmp/chordmaster-sql-validation/node_modules/@electric-sql/pglite")]
    for candidate in candidates:
        if (candidate/"dist/contrib/pgcrypto.js").is_file():
            return candidate
    prefix=Path(tempfile.gettempdir())/"chordmaster-demo-runtime"
    subprocess.run(["npm","install","--prefix",str(prefix),"--no-audit","--no-fund","--ignore-scripts","@electric-sql/pglite@0.5.11"],check=True)
    return prefix/"node_modules/@electric-sql/pglite"


def wait_ready(url,child):
    with httpx.Client(timeout=1,trust_env=False) as http:
        for _ in range(160):
            if child.poll() is not None:
                raise RuntimeError("Demo process stopped during startup")
            try:
                if http.get(url).is_success:
                    return
            except httpx.RequestError:
                pass
            time.sleep(.15)
    raise RuntimeError("Timed out waiting for "+url)


def run(check=None):
    # Prohibit accidentally mixing a previous process with a fresh seed or
    # accepting identities from any service outside these local demo ports.
    import socket
    for port in (54329,3109):
        with socket.socket() as test:
            # Recently closed browser sessions can briefly keep a socket in
            # TIME_WAIT. An active listener still prevents a second bind.
            test.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            test.bind(("127.0.0.1",port))
    children=[]
    with tempfile.TemporaryDirectory(prefix="chordmaster-mcp-") as storage:
        env={**os.environ,"MCP_ORIGIN":ORIGIN,"AUTH_PUBLIC_ORIGIN":BACKEND,"SUPABASE_URL":BACKEND,
             "SUPABASE_ANON_KEY":PUBLIC,"APP_PUBLIC_BASE_URL":APP,"BIND_HOST":"127.0.0.1","PORT":"3109",
             "MCP_SIGNING_KEY":secrets.token_urlsafe(48),"MCP_CONNECTION_KEY":secrets.token_hex(32),"FASTMCP_HOME":storage,
             "NO_PROXY":"localhost,127.0.0.1","no_proxy":"localhost,127.0.0.1"}
        try:
            children.append(subprocess.Popen(["node",str(HERE/"backend.mjs"),str(runtime())],env=env))
            wait_ready(BACKEND+"/demo/health",children[-1])
            children.append(subprocess.Popen([sys.executable,str(SERVICE/"server.py")],cwd=SERVICE,env=env))
            wait_ready(ORIGIN+"/.well-known/oauth-protected-resource/mcp",children[-1])
            if check is not None:
                return check()
            seed()
            print("MCP  "+ORIGIN+"/mcp",flush=True)
            while all(child.poll() is None for child in children):
                time.sleep(1)
            raise RuntimeError("A demo service exited")
        finally:
            for child in children:
                if child.poll() is None:
                    child.terminate()
            for child in children:
                try:
                    child.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    child.kill()

if __name__=="__main__":
    signal.signal(signal.SIGTERM,lambda *_:sys.exit())
    try:
        run()
    except KeyboardInterrupt:
        pass
