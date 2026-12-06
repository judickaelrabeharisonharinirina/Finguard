import json
import os
import socket
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import httpx
import uvicorn

app = FastAPI()

DOCKER_SOCK = os.getenv("DOCKER_SOCK", "/var/run/docker.sock")
TARGET_HOST = os.getenv("TARGET_HOST", "host.docker.internal")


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


def docker_get_json(path: str, timeout: float = 5.0) -> dict | None:
    if not os.path.exists(DOCKER_SOCK):
        return None
    sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    sock.settimeout(timeout)
    try:
        sock.connect(DOCKER_SOCK)
        req = (
            f"GET {path} HTTP/1.1\r\n"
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

        status_line = header_part.splitlines()[0] if header_part else ""
        parts = status_line.split(" ")
        status_code = int(parts[1]) if len(parts) > 1 and parts[1].isdigit() else 500
        if status_code != 200:
            return None
        return json.loads(body.strip())
    except Exception:
        return None
    finally:
        sock.close()


async def check_http_service(url: str) -> str:
    try:
        async with httpx.AsyncClient(timeout=1.5) as client:
            response = await client.get(url)
            if response.status_code < 500:
                return "actif"
            return "en_cours_de_lancement"
    except httpx.RequestError:
        return "desactive"


def check_docker_container(container_name: str) -> str:
    info = docker_get_json(f"/containers/{container_name}/json", timeout=5.0)
    if not info:
        return "desactive"

    state = info.get("State") or {}
    status = state.get("Status")
    restarting = bool(state.get("Restarting", False))

    if restarting or status == "starting":
        return "en_cours_de_lancement"
    if status == "running":
        return "actif"
    return "desactive"


@app.get("/status")
async def get_system_status():
    api_8000_status = await check_http_service(f"http://{TARGET_HOST}:8000")
    api_8002_status = await check_http_service(f"http://{TARGET_HOST}:8002")
    db_status = check_docker_container("finguard_db")

    return {
        "api_8000": api_8000_status,
        "api_8002": api_8002_status,
        "postgresql_finguard_db": db_status,
    }


try:
    from monitor import install_monitoring
    install_monitoring(app, "tableau")
except Exception as e:
    print(f"Monitoring non installé : {e}")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://192.168.88.5:3000",
        "*",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if __name__ == "__main__":
    uvicorn.run(
        "api:app",
        host="0.0.0.0",
        port=8001,
        reload=True,
    )