import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import string
import time

import psycopg2
from psycopg2 import errors
from psycopg2.extras import RealDictCursor

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pwdlib import PasswordHash


# ============================================================
# CONFIGURATION POSTGRESQL (même base que l'API register)
# ============================================================

DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "port": int(os.getenv("DB_PORT", "5432")),
    "database": os.getenv("DB_NAME", "finguard_db"),
    "user": os.getenv("DB_USER", "ekynoxs"),
    "password": os.getenv("DB_PASSWORD", "Lauma123"),
}

# Hash sécurisé des mots de passe avec Argon2 (identique à register)
password_hasher = PasswordHash.recommended()

# Secret pour signer les jetons de session de la procédure
TOKEN_SECRET = os.getenv("FORGOT_SECRET") or secrets.token_hex(32)
TOKEN_TTL = 10 * 60  # 10 minutes par étape

# Anti brute-force sur la clé utilisateur
MAX_ATTEMPTS = 5
LOCK_SECONDS = 15 * 60
_failures: dict[str, dict] = {}


# ============================================================
# INITIALISATION FASTAPI
# ============================================================

app = FastAPI(
    title="FinGuard AI - API Mot de passe oublié",
    description="Récupération de compte en 3 étapes : identification, clé utilisateur, nouveau mot de passe.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "*"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
try:
    from monitor import install_monitoring
    install_monitoring(app, "tableau")  # "tableau" correspond à la clé définie dans interface.tsx
except Exception as e:
    print(f"Monitoring non installé : {e}")

# ============================================================
# OUTILS
# ============================================================

def get_connection():
    try:
        return psycopg2.connect(**DB_CONFIG)
    except psycopg2.Error:
        raise HTTPException(
            status_code=500,
            detail="Impossible de se connecter à PostgreSQL.",
        )


def sign_token(payload: dict) -> str:
    body = base64.urlsafe_b64encode(
        json.dumps(payload, separators=(",", ":")).encode()
    ).decode().rstrip("=")
    sig = hmac.new(TOKEN_SECRET.encode(), body.encode(), hashlib.sha256).hexdigest()
    return f"{body}.{sig}"


def read_token(token: str, stage: int) -> dict:
    expired = HTTPException(
        status_code=401,
        detail="Session expirée. Recommence la procédure depuis le début.",
    )
    try:
        body, sig = token.split(".")
        expected = hmac.new(TOKEN_SECRET.encode(), body.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            raise expired
        payload = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
    except HTTPException:
        raise
    except Exception:
        raise expired

    if payload.get("stage") != stage or payload.get("exp", 0) < time.time():
        raise expired
    return payload


def normalize_key(value: str) -> str:
    return re.sub(r"[^A-Z0-9]", "", (value or "").upper())


def mask_email(email: str) -> str:
    name, _, domain = email.partition("@")
    return f"{name[:1]}***@{domain}"


def check_lock(email: str):
    info = _failures.get(email)
    if info and info["until"] > time.time():
        minutes = int((info["until"] - time.time()) // 60) + 1
        raise HTTPException(
            status_code=429,
            detail=f"Trop de tentatives. Réessaie dans {minutes} min.",
        )


def register_failure(email: str):
    info = _failures.setdefault(email, {"count": 0, "until": 0})
    if info["until"] and info["until"] <= time.time():
        info["count"], info["until"] = 0, 0
    info["count"] += 1
    if info["count"] >= MAX_ATTEMPTS:
        info["until"] = time.time() + LOCK_SECONDS
        info["count"] = 0


# ============================================================
# GÉNÉRATION DE LA CLÉ FIN-XXXX-XXXX (même format que register)
# ============================================================

def generate_fin_key():
    alphabet = string.ascii_uppercase + string.digits
    bloc1 = "".join(secrets.choice(alphabet) for _ in range(4))
    bloc2 = "".join(secrets.choice(alphabet) for _ in range(4))
    return f"FIN-{bloc1}-{bloc2}"


def generate_unique_key(cursor):
    for _ in range(20):
        key = generate_fin_key()
        cursor.execute('SELECT 1 FROM profile WHERE "keys" = %s LIMIT 1', (key,))
        if cursor.fetchone() is None:
            return key

    raise HTTPException(
        status_code=500,
        detail="Impossible de générer une clé unique. Réessaie.",
    )


# ============================================================
# MODÈLES
# ============================================================

class FindBody(BaseModel):
    identifier: str


class VerifyBody(BaseModel):
    token: str
    key: str


class ResetBody(BaseModel):
    token: str
    password: str
    confpass: str


# ============================================================
# ÉTAPE 1 : recherche par email (colonne email) ou pseudo (colonne prenom)
# ============================================================

@app.post("/forgot/find")
def find_account(body: FindBody):
    identifier = body.identifier.strip().lower()

    if not identifier:
        raise HTTPException(status_code=400, detail="Saisis ton email ou ton pseudo.")

    column = "LOWER(email)" if "@" in identifier else "LOWER(prenom)"

    connection = get_connection()
    try:
        with connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(
                    f"SELECT prenom, email FROM profile WHERE {column} = %s LIMIT 2",
                    (identifier,),
                )
                rows = cursor.fetchall()
    except psycopg2.Error as exc:
        print("Erreur PostgreSQL :", exc)
        raise HTTPException(status_code=500, detail="Erreur lors de la recherche du compte.") from exc
    finally:
        connection.close()

    if not rows:
        raise HTTPException(
            status_code=404,
            detail="Aucun compte ne correspond à cet email ou ce pseudo.",
        )

    if len(rows) > 1:
        raise HTTPException(
            status_code=409,
            detail="Plusieurs comptes portent ce pseudo. Utilise ton adresse email.",
        )

    email = rows[0]["email"].strip().lower()

    return {
        "success": True,
        "prenom": rows[0]["prenom"],
        "email_hint": mask_email(email),
        "token": sign_token({"stage": 1, "email": email, "exp": time.time() + TOKEN_TTL}),
    }


# ============================================================
# ÉTAPE 2 : vérification de la clé utilisateur (colonne keys)
# ============================================================

@app.post("/forgot/verify")
def verify_key(body: VerifyBody):
    payload = read_token(body.token, stage=1)
    email = payload["email"]

    check_lock(email)

    connection = get_connection()
    try:
        with connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(
                    'SELECT "keys" FROM profile WHERE LOWER(email) = %s LIMIT 1',
                    (email,),
                )
                row = cursor.fetchone()
    except psycopg2.Error as exc:
        print("Erreur PostgreSQL :", exc)
        raise HTTPException(status_code=500, detail="Erreur lors de la vérification de la clé.") from exc
    finally:
        connection.close()

    if row is None:
        raise HTTPException(status_code=404, detail="Compte introuvable.")

    stored = normalize_key(row["keys"])
    given = normalize_key(body.key)

    if not stored or not hmac.compare_digest(stored, given):
        register_failure(email)
        raise HTTPException(status_code=400, detail="Clé d'utilisateur incorrecte.")

    _failures.pop(email, None)

    return {
        "success": True,
        "token": sign_token(
            {
                "stage": 2,
                "email": email,
                # empreinte de la clé actuelle : le jeton devient invalide dès que la clé change
                "kfp": hashlib.sha256(stored.encode()).hexdigest()[:16],
                "exp": time.time() + TOKEN_TTL,
            }
        ),
    }


# ============================================================
# ÉTAPE 3 : nouveau mot de passe + nouvelle clé utilisateur
# ============================================================

@app.post("/forgot/reset")
def reset_password(body: ResetBody):
    payload = read_token(body.token, stage=2)
    email = payload["email"]

    if len(body.password) < 8:
        raise HTTPException(
            status_code=400,
            detail="Le mot de passe doit contenir au moins 8 caractères.",
        )

    if body.password != body.confpass:
        raise HTTPException(
            status_code=400,
            detail="Le mot de passe et sa confirmation sont différents.",
        )

    # Les deux colonnes sont hachées (Argon2), jamais stockées en clair.
    password_hash = password_hasher.hash(body.password)
    confpass_hash = password_hasher.hash(body.confpass)

    connection = get_connection()

    try:
        with connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(
                    'SELECT "keys" FROM profile WHERE LOWER(email) = %s FOR UPDATE',
                    (email,),
                )
                row = cursor.fetchone()

                if row is None:
                    raise HTTPException(status_code=404, detail="Compte introuvable.")

                current = hashlib.sha256(normalize_key(row["keys"]).encode()).hexdigest()[:16]
                if not hmac.compare_digest(current, payload["kfp"]):
                    raise HTTPException(
                        status_code=401,
                        detail="Session expirée. Recommence la procédure depuis le début.",
                    )

                new_key = generate_unique_key(cursor)

                cursor.execute(
                    """
                    UPDATE profile
                    SET "pass" = %s,
                        confpass = %s,
                        "keys" = %s
                    WHERE LOWER(email) = %s
                    RETURNING prenom, email, "keys"
                    """,
                    (password_hash, confpass_hash, new_key, email),
                )
                profile = cursor.fetchone()

        return {
            "success": True,
            "message": "Mot de passe modifié avec succès.",
            "prenom": profile["prenom"],
            "new_key": profile["keys"],
        }

    except HTTPException:
        raise

    except errors.UniqueViolation as exc:
        raise HTTPException(
            status_code=409,
            detail="Conflit lors de la génération de la clé. Réessaie.",
        ) from exc

    except psycopg2.Error as exc:
        print("Erreur PostgreSQL :", exc)
        raise HTTPException(
            status_code=500,
            detail="Erreur lors de la mise à jour. Vérifie les colonnes de la table profile.",
        ) from exc

    finally:
        connection.close()


# ============================================================
# ROUTE DE VÉRIFICATION
# ============================================================

@app.get("/")
def root():
    return {
        "message": "API FinGuard AI - Mot de passe oublié opérationnelle",
        "port": 8012,
        "endpoints": ["/forgot/find", "/forgot/verify", "/forgot/reset"],
        "documentation": "/docs",
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host="0.0.0.0",
        port=8012,
    )
