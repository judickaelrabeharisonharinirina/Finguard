"""
monitoring.py — FinGuard AI
===========================
À placer à côté de chaque API FastAPI que l'écran "Profil" doit surveiller
(ports 8000, 8003, 8004, 8005).

Ajouter 2 lignes dans chaque API :

    from monitoring import install_monitoring
    install_monitoring(app, "requete")      # nom libre : requete / compagnie / archive / tableau

Endpoints ajoutés (jamais comptés dans les statistiques) :
    GET /monitor/ping      -> {"status": "up"}
    GET /monitor/logs      -> vrais logs des requêtes reçues par l'API
    GET /monitor/metrics   -> courbe de latence + volume de requêtes (24 h par défaut)
    GET /monitor/health    -> CPU, mémoire, disque, réseau (en %)

Les statistiques sont gardées en mémoire ET sauvegardées dans monitor_<nom>.json
(à côté de ce fichier) pour survivre à un redémarrage du service.

Dépendances :  pip install psutil
"""

import atexit
import json
import os
import threading
import time
from collections import deque
from datetime import datetime

import psutil
from fastapi import FastAPI, Query, Request
from fastapi.middleware.cors import CORSMiddleware

import socket

def get_default_login_url():
    try:
        # Récupère dynamiquement le nom d'hôte ou l'IP locale de la machine
        hostname = socket.gethostname()
        local_ip = socket.gethostbyname(hostname)
        return f"http://{local_ip}:3000"
    except Exception:
        return "http://localhost:3000"

ORIGINS = os.getenv("ORIGINS", get_default_login_url())

# Débit réseau considéré comme 100 % sur la jauge "Réseau" (en Mbit/s)
NET_MAX_MBPS = float(os.getenv("NET_MAX_MBPS", "100"))

KEEP_SECONDS = 25 * 3600


# ============================================================
# STOCKAGE DES MESURES (par minute)
# ============================================================

class MetricsStore:
    """Compteurs par minute : requêtes, latence (somme / max / nombre), erreurs."""

    def __init__(self, name: str, persist: bool = True):
        self.name = name
        self.lock = threading.Lock()
        self.minutes = {}
        self.path = (
            os.path.join(os.path.dirname(os.path.abspath(__file__)), f"monitor_{name}.json")
            if persist
            else None
        )
        self._load()
        if self.path:
            atexit.register(self.save)
            threading.Thread(target=self._save_loop, daemon=True).start()

    # ---------- enregistrement ----------
    def _slot(self, ts=None):
        minute = int((ts or time.time()) // 60)
        slot = self.minutes.get(minute)
        if slot is None:
            slot = self.minutes[minute] = {"n": 0, "ln": 0, "ls": 0.0, "lm": 0.0, "err": 0}
        return slot

    def record_request(self, ms: float, error: bool = False):
        with self.lock:
            s = self._slot()
            s["n"] += 1
            s["ln"] += 1
            s["ls"] += ms
            s["lm"] = max(s["lm"], ms)
            if error:
                s["err"] += 1

    def record_latency(self, ms: float):
        with self.lock:
            s = self._slot()
            s["ln"] += 1
            s["ls"] += ms
            s["lm"] = max(s["lm"], ms)

    def record_count(self, n: int):
        if n <= 0:
            return
        with self.lock:
            self._slot()["n"] += int(n)

    # ---------- lecture ----------
    def summary(self, hours: float = 24, buckets: int = 24):
        now = time.time()
        span = hours * 3600
        start = now - span
        size = span / buckets
        acc = [{"n": 0, "ln": 0, "ls": 0.0, "lm": 0.0, "err": 0} for _ in range(buckets)]

        with self.lock:
            items = list(self.minutes.items())

        for minute, s in items:
            ts = min(minute * 60 + 30, now)  # la minute en cours ne doit pas être dans le futur
            if ts < start:
                continue
            i = min(int((ts - start) // size), buckets - 1)
            a = acc[i]
            a["n"] += s["n"]
            a["ln"] += s["ln"]
            a["ls"] += s["ls"]
            a["lm"] = max(a["lm"], s["lm"])
            a["err"] += s["err"]

        points = []
        for i, a in enumerate(acc):
            mid = datetime.fromtimestamp(start + (i + 0.5) * size)
            label = mid.strftime("%Hh") if size >= 3600 else mid.strftime("%H:%M")
            points.append(
                {
                    "label": label,
                    "avg_ms": round(a["ls"] / a["ln"], 1) if a["ln"] else 0,
                    "requests": a["n"],
                }
            )

        total_n = sum(a["n"] for a in acc)
        total_ln = sum(a["ln"] for a in acc)
        total_ls = sum(a["ls"] for a in acc)
        return {
            "points": points,
            "summary": {
                "avg_ms": round(total_ls / total_ln, 1) if total_ln else 0,
                "peak_ms": round(max((a["lm"] for a in acc), default=0), 1),
                "total_requests": total_n,
                "peak_per_hour": round(max((a["n"] / size * 3600 for a in acc), default=0)),
                "errors": sum(a["err"] for a in acc),
            },
        }

    # ---------- persistance ----------
    def _load(self):
        if not self.path or not os.path.exists(self.path):
            return
        try:
            with open(self.path, "r", encoding="utf-8") as f:
                data = json.load(f)
            limit = int((time.time() - KEEP_SECONDS) // 60)
            self.minutes = {int(k): v for k, v in data.items() if int(k) >= limit}
        except Exception:
            self.minutes = {}

    def save(self):
        if not self.path:
            return
        try:
            limit = int((time.time() - KEEP_SECONDS) // 60)
            with self.lock:
                self.minutes = {k: v for k, v in self.minutes.items() if k >= limit}
                payload = json.dumps(self.minutes)
            tmp = self.path + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                f.write(payload)
            os.replace(tmp, self.path)
        except Exception:
            pass

    def _save_loop(self):
        while True:
            time.sleep(30)
            self.save()


# ============================================================
# SANTE SYSTEME (CPU / mémoire / disque / réseau, en %)
# ============================================================

_net_last = {"bytes": None, "time": None}
psutil.cpu_percent(None)  # amorçage : la 1re mesure est toujours 0


def system_health():
    counters = psutil.net_io_counters()
    total = counters.bytes_sent + counters.bytes_recv
    now = time.time()
    mbps = 0.0
    if _net_last["bytes"] is not None and now > _net_last["time"]:
        mbps = (total - _net_last["bytes"]) * 8 / 1e6 / (now - _net_last["time"])
    _net_last["bytes"], _net_last["time"] = total, now

    return {
        "cpu": round(psutil.cpu_percent(None), 1),
        "memory": round(psutil.virtual_memory().percent, 1),
        "disk": round(psutil.disk_usage(os.path.abspath(os.sep)).percent, 1),
        "network": round(min(100.0, mbps / NET_MAX_MBPS * 100), 1),
        "net_mbps": round(mbps, 2),
    }


# ============================================================
# INSTALLATION SUR UNE API FASTAPI
# ============================================================

def install_monitoring(app: FastAPI, name: str, cors: bool = True, max_logs: int = 500):
    store = MetricsStore(name)
    logs = deque(maxlen=max_logs)
    started = time.time()

    if cors:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=ORIGINS,
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )

    def add_log(method, path, status, ms, client):
        level = "ERROR" if status >= 500 else "WARN" if status >= 400 else "INFO"
        logs.append(
            {
                "t": datetime.now().strftime("%H:%M:%S"),
                "level": level,
                "message": f"{method} {path} -> {status} ({ms:.0f} ms) depuis {client}",
            }
        )

    @app.middleware("http")
    async def _monitoring_middleware(request: Request, call_next):
        if request.url.path.startswith("/monitor"):
            return await call_next(request)

        t0 = time.perf_counter()
        client = request.client.host if request.client else "?"
        try:
            response = await call_next(request)
        except Exception:
            ms = (time.perf_counter() - t0) * 1000
            store.record_request(ms, error=True)
            add_log(request.method, request.url.path, 500, ms, client)
            raise

        ms = (time.perf_counter() - t0) * 1000
        store.record_request(ms, error=response.status_code >= 500)
        add_log(request.method, request.url.path, response.status_code, ms, client)
        return response

    @app.get("/monitor/ping")
    def monitor_ping():
        return {"status": "up", "service": name}

    @app.get("/monitor/logs")
    def monitor_logs(limit: int = Query(200, ge=1, le=500)):
        return {"service": name, "lines": list(logs)[-limit:]}

    @app.get("/monitor/metrics")
    def monitor_metrics(
        hours: float = Query(24, gt=0, le=24),
        buckets: int = Query(24, ge=2, le=96),
    ):
        return {"service": name, **store.summary(hours, buckets)}

    @app.get("/monitor/health")
    def monitor_health():
        return {
            "service": name,
            "status": "up",
            "pid": os.getpid(),
            "uptime_s": int(time.time() - started),
            **system_health(),
        }

    return store
