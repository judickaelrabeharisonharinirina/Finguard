import json
import os
import socket
import time
import urllib.error
import urllib.request

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

DOCKER_SOCK = os.getenv("DOCKER_SOCK", "/var/run/docker.sock")

# Clé interface (TABS dans interface.tsx) -> container_name dans docker-compose.yml
SERVICES = {
    "connexion":   {"label": "Connexion",       "port": 8007, "container": "login"},
    "inscription": {"label": "Inscription",     "port": 8011, "container": "register"},
    "motdepasse":  {"label": "Mot de passe",    "port": 8012, "container": "forgot"},
    "observation": {"label": "Observation",     "port": 8001, "container": "database"},
    "information": {"label": "Information",     "port": 8002, "container": "company"},
    "requete":     {"label": "Requête",         "port": 8000, "container": "prediction"},
    "compagnie":   {"label": "Compagnie",       "port": 8005, "container": "entreprise"},
    "archive":     {"label": "Archive",         "port": 8004, "container": "historique"},
    "tableau":     {"label": "Tableau de bord", "port": 8003, "container": "dashboard"},
}

app = FastAPI(title="FinGuard AI - Service de contrôle Docker", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# CLIENT DOCKER ENGINE VIA UNIX SOCKET
# ============================================================

class UnixSocketHTTPConnection(urllib.request.AbstractHTTPHandler):
    pass
def decode_chunked(data: str) -> str:
    idx = 0
    out = []
    length = len(data)
    while idx < length:
        line_end = data.find("\r\n", idx)
        if line_end == -1:
            break
        size_hex = data[idx:line_end].split(";", 1)[0].strip()
        chunk_size = int(size_hex, 16)
        idx = line_end + 2
        if chunk_size == 0:
            break
        out.append(data[idx:idx + chunk_size])
        idx += chunk_size + 2
    return "".join(out) if out else data    

def docker_request(method: str, path: str, timeout: float = 15.0) -> tuple[int, str]:
    if not os.path.exists(DOCKER_SOCK):
        raise HTTPException(
            status_code=500,
            detail=f"Socket Docker introuvable : {DOCKER_SOCK}. Montez /var/run/docker.sock dans le conteneur.",
        )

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
        status_line = header_part.splitlines()[0] if header_part else "HTTP/1.1 500"
        parts = status_line.split(" ")
        status_code = int(parts[1]) if len(parts) > 1 and parts[1].isdigit() else 500
        if "transfer-encoding: chunked" in header_part.lower():
            body = decode_chunked(body)
        return status_code, body.strip()
    except socket.timeout:
        raise HTTPException(status_code=504, detail="Délai dépassé en contactant le démon Docker.")
    except OSError as exc:
        raise HTTPException(status_code=500, detail=f"Erreur socket Docker : {exc}")
    finally:
        sock.close()


def get_container_state(container_name: str) -> tuple[bool, str]:
    status_code, body = docker_request("GET", f"/containers/{container_name}/json")
    if status_code == 404:
        return False, "not_found"
    if status_code >= 400:
        raise HTTPException(status_code=500, detail=f"Erreur Docker ({status_code}) pour {container_name} : {body}")

    data = json.loads(body)
    state = data.get("State", {})
    running = bool(state.get("Running", False))
    status_str = str(state.get("Status", "unknown"))
    return running, status_str


def wait_container_running(container_name: str, expected_running: bool, timeout: float = 12.0) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        running, _ = get_container_state(container_name)
        if running == expected_running:
            return True
        time.sleep(0.3)
    running, _ = get_container_state(container_name)
    return running == expected_running


def get_service(key: str) -> dict:
    service = SERVICES.get(key)
    if service is None:
        raise HTTPException(status_code=404, detail=f"Service inconnu : {key}")
    return service


# ============================================================
# ACTIONS DOCKER
# ============================================================

def do_stop(service: dict) -> str:
    container = service["container"]
    running, state_str = get_container_state(container)
    if state_str == "not_found":
        raise HTTPException(status_code=404, detail=f"Conteneur introuvable : {container}")
    if not running:
        return f"{service['label']} ({container}) est déjà arrêté."

    code, body = docker_request("POST", f"/containers/{container}/stop?t=5", timeout=20.0)
    if code not in (204, 304):
        raise HTTPException(status_code=500, detail=f"Échec arrêt {container} ({code}) : {body}")
    if not wait_container_running(container, expected_running=False):
        raise HTTPException(status_code=500, detail=f"Impossible de confirmer l'arrêt de {container}.")
    return f"{service['label']} ({container}) arrêté."


def do_start(service: dict) -> str:
    container = service["container"]
    running, state_str = get_container_state(container)
    if state_str == "not_found":
        raise HTTPException(status_code=404, detail=f"Conteneur introuvable : {container}")
    if running:
        return f"{service['label']} ({container}) est déjà démarré."

    code, body = docker_request("POST", f"/containers/{container}/start", timeout=20.0)
    if code not in (204, 304):
        raise HTTPException(status_code=500, detail=f"Échec démarrage {container} ({code}) : {body}")
    if not wait_container_running(container, expected_running=True):
        raise HTTPException(status_code=500, detail=f"Impossible de confirmer le démarrage de {container}.")
    return f"{service['label']} ({container}) démarré sur le port {service['port']}."


def do_restart(service: dict) -> str:
    container = service["container"]
    _, state_str = get_container_state(container)
    if state_str == "not_found":
        raise HTTPException(status_code=404, detail=f"Conteneur introuvable : {container}")

    code, body = docker_request("POST", f"/containers/{container}/restart?t=5", timeout=25.0)
    if code not in (204, 304):
        raise HTTPException(status_code=500, detail=f"Échec redémarrage {container} ({code}) : {body}")
    if not wait_container_running(container, expected_running=True):
        raise HTTPException(status_code=500, detail=f"Impossible de confirmer le redémarrage de {container}.")
    return f"{service['label']} ({container}) redémarré sur le port {service['port']}."


# ============================================================
# ROUTES
# ============================================================

@app.get("/")
def home():
    return {
        "message": "Service de contrôle Docker FinGuard AI opérationnel",
        "port": 8090,
        "services": list(SERVICES),
    }


@app.get("/services/status")
def status():
    result = {}
    for key, s in SERVICES.items():
        running, state_str = get_container_state(s["container"])
        result[key] = {
            "label": s["label"],
            "port": s["port"],
            "container": s["container"],
            "state": state_str,
            "running": running,
        }
    return result


@app.post("/services/{key}/{action}")
def control(key: str, action: str):
    service = get_service(key)

    if action == "stop":
        message = do_stop(service)
    elif action == "start":
        message = do_start(service)
    elif action == "restart":
        message = do_restart(service)
    else:
        raise HTTPException(status_code=400, detail="Action inconnue (stop, restart, start).")

    running, state_str = get_container_state(service["container"])
    return {"message": message, "running": running, "state": state_str}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8090)