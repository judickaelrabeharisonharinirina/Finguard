"""
db.py — FinGuard AI - Moniteur PostgreSQL / Docker (port 8010)
=================================================================
Alimente l'onglet "Bases de données" de l'écran Profil avec l'état réel du
PostgreSQL qui tourne dans Docker (base finguard_db) via /var/run/docker.sock.
"""

import json
import os
import re
import socket
import threading
import time
from datetime import datetime

import psutil
import psycopg2
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from api import DB_CONFIG
from monitor import MetricsStore, NET_MAX_MBPS

DB_CONTAINER = os.getenv("DB_CONTAINER", "finguard_db")
DOCKER_SOCK = os.getenv("DOCKER_SOCK", "/var/run/docker.sock")
PING_EVERY = 5      # secondes entre deux mesures de latence
STATS_EVERY = 10    # secondes entre deux mesures de stats

app = FastAPI(title="FinGuard AI - Moniteur PostgreSQL", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

store = MetricsStore("postgres")
state = {
    "db_up": False,
    "cpu": 0.0,
    "memory": 0.0,
    "network": 0.0,
    "net_mbps": 0.0,
    "container_status": "inconnu",
}
_container_cache = {"name": None}
_started = time.time()


# ============================================================
# CLIENT DOCKER ENGINE VIA UNIX SOCKET
# ============================================================

def decode_chunked(data: str) -> str:
    idx = 0
    out = []
    length = len(data)
    while idx < length:
        line_end = data.find("\r\n", idx)
        if line_end == -1:
            break
        size_hex = data[idx:line_end].split(";", 1)[0].strip()
        try:
            chunk_size = int(size_hex, 16)
        except ValueError:
            break
        idx = line_end + 2
        if chunk_size == 0:
            break
        out.append(data[idx:idx + chunk_size])
        idx += chunk_size + 2
    return "".join(out) if out else data


def docker_request(method: str, path: str, timeout: float = 15.0) -> tuple[int, str]:
    if not os.path.exists(DOCKER_SOCK):
        return 500, f"Socket Docker introuvable : {DOCKER_SOCK}"

    sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    sock.settimeout(timeout)
    try:
        sock.connect(DOCKER_SOCK)
        req = (
            f"{method} {path} HTTP/1.1\r\n"
            f"Host: localhost\r\n"
            f"Connection: close\r\n\r\n"
        ).encode("utf-8")
        sock.sendall(req)

        chunks = []
        while True:
            data = sock.recv(65536)
            if not data:
                break
            chunks.append(data)

        raw = b"".join(chunks).decode("utf-8", errors="replace")
        header_part, _, body = raw.partition("\r\n\r\n")
        if "transfer-encoding: chunked" in header_part.lower():
            body = decode_chunked(body)
        status_line = header_part.splitlines()[0] if header_part else "HTTP/1.1 500"
        parts = status_line.split(" ")
        status_code = int(parts[1]) if len(parts) > 1 and parts[1].isdigit() else 500
        return status_code, body.strip()
    except socket.timeout:
        return 504, "Délai dépassé en contactant le démon Docker."
    except OSError as exc:
        return 500, f"Erreur socket Docker : {exc}"
    finally:
        sock.close()


def inspect_container(name: str) -> dict | None:
    code, body = docker_request("GET", f"/containers/{name}/json", timeout=10.0)
    if code == 200:
        try:
            return json.loads(body)
        except json.JSONDecodeError:
            return None
    return None


def container_name() -> str | None:
    """Nom du conteneur PostgreSQL (nom configuré, sinon recherche postgres / 5432)."""
    if _container_cache["name"]:
        if inspect_container(_container_cache["name"]) is not None:
            return _container_cache["name"]
        _container_cache["name"] = None

    if inspect_container(DB_CONTAINER) is not None:
        _container_cache["name"] = DB_CONTAINER
        return DB_CONTAINER

    code, body = docker_request("GET", "/containers/json?all=true", timeout=10.0)
    if code == 200:
        try:
            containers = json.loads(body)
        except json.JSONDecodeError:
            return None

        for c in containers:
            names = [n.lstrip("/") for n in (c.get("Names") or [])]
            image = str(c.get("Image") or "").lower()
            ports = c.get("Ports") or []
            has_5432 = any(p.get("PrivatePort") == 5432 or p.get("PublicPort") == 5432 for p in ports)
            if "postgres" in image or has_5432 or "finguard_db" in names:
                chosen = names[0] if names else c.get("Id", "")[:12]
                if chosen:
                    _container_cache["name"] = chosen
                    return chosen
    return None


def container_status(name: str | None) -> str:
    if not name:
        return "introuvable"
    info = inspect_container(name)
    if not info:
        return "introuvable"
    return str((info.get("State") or {}).get("Status") or "inconnu")


def compute_stats(name: str) -> tuple[float, float, int]:
    """Retourne (cpu_pct, mem_pct, total_net_bytes) via /containers/{name}/stats."""
    code, body = docker_request("GET", f"/containers/{name}/stats?stream=false", timeout=15.0)
    if code != 200:
        return 0.0, 0.0, 0

    try:
        data = json.loads(body)
    except json.JSONDecodeError:
        return 0.0, 0.0, 0

    cpu_stats = data.get("cpu_stats") or {}
    precpu_stats = data.get("precpu_stats") or {}
    cpu_total = ((cpu_stats.get("cpu_usage") or {}).get("total_usage") or 0) - (
        (precpu_stats.get("cpu_usage") or {}).get("total_usage") or 0
    )
    sys_total = (cpu_stats.get("system_cpu_usage") or 0) - (precpu_stats.get("system_cpu_usage") or 0)
    online_cpus = (
        cpu_stats.get("online_cpus")
        or len(((cpu_stats.get("cpu_usage") or {}).get("percpu_usage")) or [])
        or 1
    )
    cpu_pct = 0.0
    if cpu_total > 0 and sys_total > 0:
        cpu_pct = round(min(100.0, (cpu_total / sys_total) * online_cpus * 100.0), 1)

    mem_stats = data.get("memory_stats") or {}
    mem_usage = mem_stats.get("usage") or 0
    cache = ((mem_stats.get("stats") or {}).get("cache")) or 0
    used_mem = max(0, mem_usage - cache)
    mem_limit = mem_stats.get("limit") or 0
    mem_pct = round(min(100.0, (used_mem / mem_limit) * 100.0), 1) if mem_limit > 0 else 0.0

    net_bytes = 0
    for iface in (data.get("networks") or {}).values():
        net_bytes += int(iface.get("rx_bytes") or 0) + int(iface.get("tx_bytes") or 0)

    return cpu_pct, mem_pct, net_bytes


# ============================================================
# ECHANTILLONNAGE EN ARRIERE-PLAN
# ============================================================

def sampler():
    last_xacts = None
    last_net = None  # (octets, instant)
    last_stats = 0.0

    while True:
        # ---- latence + volume de transactions ----
        try:
            t0 = time.perf_counter()
            conn = psycopg2.connect(connect_timeout=3, **DB_CONFIG)
            try:
                cur = conn.cursor()
                cur.execute("SELECT 1")
                cur.fetchone()
                store.record_latency((time.perf_counter() - t0) * 1000)

                cur.execute(
                    "SELECT xact_commit + xact_rollback FROM pg_stat_database WHERE datname = %s",
                    (DB_CONFIG["database"],),
                )
                row = cur.fetchone()
                if row and row[0] is not None:
                    xacts = int(row[0])
                    if last_xacts is not None and xacts >= last_xacts:
                        store.record_count(max(0, xacts - last_xacts - 1))
                    last_xacts = xacts
                state["db_up"] = True
            finally:
                conn.close()
        except Exception:
            state["db_up"] = False
            last_xacts = None

        # ---- stats conteneur ----
        if time.time() - last_stats >= STATS_EVERY:
            last_stats = time.time()
            name = container_name()
            state["container_status"] = container_status(name)
            if name and state["container_status"] == "running":
                cpu_pct, mem_pct, total_bytes = compute_stats(name)
                state["cpu"] = cpu_pct
                state["memory"] = mem_pct
                now = time.time()
                if last_net and now > last_net[1] and total_bytes >= last_net[0]:
                    mbps = (total_bytes - last_net[0]) * 8 / 1e6 / (now - last_net[1])
                    state["net_mbps"] = round(mbps, 2)
                    state["network"] = round(min(100.0, mbps / NET_MAX_MBPS * 100), 1)
                last_net = (total_bytes, now)
            else:
                state.update(cpu=0.0, memory=0.0, network=0.0, net_mbps=0.0)
                last_net = None

        time.sleep(PING_EVERY)


threading.Thread(target=sampler, daemon=True).start()


# ============================================================
# ROUTES
# ============================================================

@app.get("/")
def home():
    return {
        "message": "Moniteur PostgreSQL FinGuard AI opérationnel",
        "port": 8010,
        "conteneur": container_name(),
    }


@app.get("/monitor/ping")
def ping():
    return {"status": "up", "service": "postgres"}


def level_of(message: str) -> str:
    upper = message.upper()
    if any(w in upper for w in ("FATAL", "PANIC", "ERROR", "ERREUR")):
        return "ERROR"
    if "WARNING" in upper or "AVERT" in upper:
        return "WARN"
    return "INFO"


@app.get("/monitor/logs")
def logs(limit: int = Query(200, ge=1, le=500)):
    name = container_name()
    if not name:
        return {
            "service": "postgres",
            "lines": [{
                "t": datetime.now().strftime("%H:%M:%S"),
                "level": "ERROR",
                "message": "Conteneur PostgreSQL introuvable dans Docker.",
            }],
        }

    code, out = docker_request(
        "GET",
        f"/containers/{name}/logs?stdout=true&stderr=true&timestamps=true&tail={limit}",
        timeout=20.0,
    )
    if code != 200:
        return {
            "service": "postgres",
            "lines": [{"t": datetime.now().strftime("%H:%M:%S"), "level": "ERROR", "message": out}],
        }

    # Nettoie les octets d'en-tête de flux multiplexé Docker si présents
    clean_out = re.sub(r"[\x00-\x08\x0b-\x1f]", "", out)

    lines = []
    for raw in clean_out.splitlines():
        match = re.match(r"^(\d{4}-\d{2}-\d{2}T[\d:.]+)Z?\s+(.*)$", raw.strip())
        if match:
            try:
                stamp = datetime.fromisoformat(match.group(1)[:26] + "+00:00").astimezone().strftime("%H:%M:%S")
            except ValueError:
                stamp = match.group(1)[11:19]
            message = match.group(2)
        else:
            stamp, message = "", raw.strip()
        if message:
            lines.append({"t": stamp, "level": level_of(message), "message": message})
    return {"service": "postgres", "lines": lines[-limit:]}


@app.get("/monitor/metrics")
def metrics(hours: float = Query(24, gt=0, le=24), buckets: int = Query(24, ge=2, le=96)):
    return {"service": "postgres", **store.summary(hours, buckets)}


@app.get("/monitor/health")
def health():
    running = state["container_status"] == "running" and state["db_up"]
    return {
        "service": "postgres",
        "status": "up" if running else "down",
        "container": container_name(),
        "container_status": state["container_status"],
        "uptime_s": int(time.time() - _started),
        "cpu": state["cpu"],
        "memory": state["memory"],
        "disk": round(psutil.disk_usage(os.path.abspath(os.sep)).percent, 1),
        "network": state["network"],
        "net_mbps": state["net_mbps"],
    }


@app.post("/monitor/control/{action}")
def control(action: str):
    name = container_name()
    if not name:
        raise HTTPException(status_code=404, detail="Conteneur PostgreSQL introuvable dans Docker.")

    verbs = {
        "stop": ("stop", "arrêté"),
        "restart": ("restart", "redémarré"),
        "start": ("start", "démarré"),
    }
    if action not in verbs:
        raise HTTPException(status_code=400, detail="Action inconnue (stop, restart, start).")

    cmd, done = verbs[action]
    query = "?t=5" if cmd in ("stop", "restart") else ""
    code, out = docker_request("POST", f"/containers/{name}/{cmd}{query}", timeout=60.0)
    if code not in (204, 304):
        raise HTTPException(status_code=500, detail=out or f"Échec de l'action {cmd}.")

    time.sleep(0.4)
    state["container_status"] = container_status(name)
    if action == "stop":
        state.update(cpu=0.0, memory=0.0, network=0.0, net_mbps=0.0, db_up=False)
    return {"message": f"PostgreSQL ({name}) {done}.", "container_status": state["container_status"]}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8010)