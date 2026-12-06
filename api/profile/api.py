"""
api_profile.py — FinGuard AI - API Profil (port 8006)
=====================================================
Lit / modifie la table public.profile : id_prof, email, prenom, "pass", image, statut

A placer dans le MEME dossier que api.py (login) : la config PostgreSQL est
reprise de api.py, donc rien n'est dupliqué.

Lancer :
    python api_profile.py
    (ou)  uvicorn api_profile:app --host 127.0.0.1 --port 8006

Endpoints :
    GET /profile/{id_prof}   -> email, prenom, statut (bool), image (data URL ou null)
    PUT /profile/{id_prof}   -> {"email": "...", "prenom": "...", "image": "data:image/jpeg;base64,..."}
                                (champs optionnels ; image "" = supprimer la photo)
"""

import base64
import re
from typing import Optional

import psycopg2
from psycopg2.extras import RealDictCursor

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import os
DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "port": int(os.getenv("DB_PORT", "5432")),
    "database": os.getenv("DB_NAME", "finguard_db"),
    "user": os.getenv("DB_USER", "ekynoxs"),
    "password": os.getenv("DB_PASSWORD", "Lauma123"),
}

try:  # optionnel : logs / métriques de cette API dans l'écran Profil
    from monitor import install_monitoring
except Exception:  # pragma: no cover
    install_monitoring = None


app = FastAPI(
    title="FinGuard AI - API Profil",
    description="Lecture et modification du profil utilisateur",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000","*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if install_monitoring:
    install_monitoring(app, "profil", cors=False)


MAX_IMAGE_BYTES = 2 * 1024 * 1024  # 2 Mo
DATA_URL_RE = re.compile(r"^data:(image/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=\s]+)$")


# ============================================================
# OUTILS
# ============================================================

def get_db_connection():
    try:
        return psycopg2.connect(**DB_CONFIG)
    except psycopg2.Error as exc:
        print(f"Erreur PostgreSQL : {exc}")
        raise HTTPException(status_code=503, detail="Impossible de se connecter à la base de données.")


def column_types(cursor) -> dict:
    """Type réel des colonnes de public.profile (image peut être bytea ou text)."""
    cursor.execute(
        """
        SELECT column_name, data_type
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'profile'
        """
    )
    return {row["column_name"]: row["data_type"] for row in cursor.fetchall()}


def sniff_mime(raw: bytes) -> str:
    if raw.startswith(b"\x89PNG"):
        return "image/png"
    if raw.startswith(b"\xff\xd8"):
        return "image/jpeg"
    if raw.startswith(b"GIF8"):
        return "image/gif"
    if raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return "image/webp"
    return "image/jpeg"


def image_to_data_url(value) -> Optional[str]:
    """Convertit la valeur stockée (bytea, base64, data URL, URL) en data URL affichable."""
    if value is None:
        return None
    if isinstance(value, memoryview):
        value = value.tobytes()
    if isinstance(value, (bytes, bytearray)):
        value = bytes(value)
        if not value:
            return None
        if value.startswith(b"data:"):  # data URL stockée en bytea
            return value.decode("utf-8", errors="ignore")
        return f"data:{sniff_mime(value)};base64,{base64.b64encode(value).decode()}"

    text = str(value).strip()
    if not text:
        return None
    if text.startswith(("data:", "http://", "https://", "/")):
        return text
    try:  # base64 brut
        raw = base64.b64decode(text, validate=True)
        return f"data:{sniff_mime(raw)};base64,{text}"
    except Exception:
        return None


def parse_statut(value) -> bool:
    if value is None:
        return False
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return value != 0
    return str(value).strip().lower() in {"active", "actif", "activé", "active ", "true", "t", "1", "oui", "on"}


def row_to_profile(row: dict) -> dict:
    return {
        "id_prof": row["id_prof"],
        "email": row.get("email") or "",
        "prenom": row.get("prenom") or "",
        "statut": parse_statut(row.get("statut")),
        "image": image_to_data_url(row.get("image")),
    }


# ============================================================
# MODELE
# ============================================================

class ProfileUpdate(BaseModel):
    email: Optional[str] = Field(default=None, max_length=150)
    prenom: Optional[str] = Field(default=None, min_length=1, max_length=150)
    image: Optional[str] = None  # data URL ; "" = supprimer


# ============================================================
# ROUTES
# ============================================================

@app.get("/")
def home():
    return {"message": "API Profil FinGuard AI opérationnelle", "port": 8008}


@app.get("/profile/by-prenom/{prenom}")
def get_profile_by_prenom(prenom: str):
    """Même chose que /profile/{id_prof}, mais à partir du pseudo (colonne prenom) utilisé au login."""
    connection = get_db_connection()
    try:
        with connection.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(
                "SELECT id_prof, email, prenom, image, statut FROM public.profile "
                "WHERE LOWER(TRIM(prenom)) = LOWER(TRIM(%s)) LIMIT 1",
                (prenom,),
            )
            row = cursor.fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail="Profil introuvable.")
            return row_to_profile(row)
    except HTTPException:
        raise
    except psycopg2.Error as exc:
        print(f"Erreur SQL (lecture profil) : {exc}")
        raise HTTPException(status_code=500, detail="Erreur lors de la lecture du profil.")
    finally:
        connection.close()


@app.get("/profile/{id_prof}")
def get_profile(id_prof: int):
    connection = get_db_connection()
    try:
        with connection.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(
                'SELECT id_prof, email, prenom, image, statut FROM public.profile WHERE id_prof = %s',
                (id_prof,),
            )
            row = cursor.fetchone()
            if row is None:
                raise HTTPException(status_code=404, detail="Profil introuvable.")
            return row_to_profile(row)
    except HTTPException:
        raise
    except psycopg2.Error as exc:
        print(f"Erreur SQL (lecture profil) : {exc}")
        raise HTTPException(status_code=500, detail="Erreur lors de la lecture du profil.")
    finally:
        connection.close()


@app.put("/profile/{id_prof}")
def update_profile(id_prof: int, payload: ProfileUpdate):
    fields = payload.model_dump(exclude_unset=True)
    if not fields:
        raise HTTPException(status_code=400, detail="Aucune modification reçue.")

    connection = get_db_connection()
    try:
        with connection.cursor(cursor_factory=RealDictCursor) as cursor:
            sets, values = [], []

            if "email" in fields:
                sets.append("email = %s")
                values.append((fields["email"] or "").strip())

            if "prenom" in fields:
                prenom = (fields["prenom"] or "").strip()
                if not prenom:
                    raise HTTPException(status_code=400, detail="Le prénom ne peut pas être vide.")
                sets.append("prenom = %s")
                values.append(prenom)

            if "image" in fields:
                image = fields["image"]
                col_type = column_types(cursor).get("image", "text")
                if not image:
                    sets.append("image = NULL")
                else:
                    match = DATA_URL_RE.match(image.strip())
                    if not match:
                        raise HTTPException(status_code=400, detail="Image invalide (PNG, JPEG, WEBP ou GIF).")
                    raw = base64.b64decode(re.sub(r"\s+", "", match.group(2)))
                    if len(raw) > MAX_IMAGE_BYTES:
                        raise HTTPException(status_code=413, detail="Image trop lourde (2 Mo maximum).")
                    sets.append("image = %s")
                    values.append(psycopg2.Binary(raw) if col_type == "bytea" else image.strip())

            cursor.execute(
                f"UPDATE public.profile SET {', '.join(sets)} WHERE id_prof = %s "
                "RETURNING id_prof, email, prenom, image, statut",
                (*values, id_prof),
            )
            row = cursor.fetchone()
            if row is None:
                connection.rollback()
                raise HTTPException(status_code=404, detail="Profil introuvable.")
            connection.commit()
            return {"message": "Profil mis à jour.", **row_to_profile(row)}

    except HTTPException:
        connection.rollback()
        raise
    except psycopg2.Error as exc:
        connection.rollback()
        print(f"Erreur SQL (mise à jour profil) : {exc}")
        raise HTTPException(status_code=500, detail="Erreur lors de la mise à jour du profil.")
    finally:
        connection.close()


# ============================================================
# DEMARRAGE DIRECT
# ============================================================

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8008)
