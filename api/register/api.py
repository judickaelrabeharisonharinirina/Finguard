
import os
import re
import secrets
import string
from io import BytesIO

import psycopg2
from psycopg2 import errors
from psycopg2.extras import RealDictCursor

from fastapi import FastAPI, Form, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, UnidentifiedImageError
from pwdlib import PasswordHash


# ============================================================
# CONFIGURATION POSTGRESQL
# ============================================================

DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "port": int(os.getenv("DB_PORT", "5432")),
    "database": os.getenv("DB_NAME", "finguard_db"),
    "user": os.getenv("DB_USER", "ekynoxs"),
    "password": os.getenv("DB_PASSWORD", "Lauma123"),
}

# Taille maximale de l'image : 5 Mo
MAX_IMAGE_SIZE = 5 * 1024 * 1024

# Formats d'image acceptés
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP", "GIF"}

# Hash sécurisé des mots de passe avec Argon2
password_hasher = PasswordHash.recommended()


# ============================================================
# INITIALISATION FASTAPI
# ============================================================

app = FastAPI(
    title="FinGuard AI - API Création de profil",
    description="Création sécurisée des profils dans PostgreSQL.",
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



# ============================================================
# CONNEXION À POSTGRESQL
# ============================================================

def get_connection():
    try:
        return psycopg2.connect(**DB_CONFIG)
    except psycopg2.Error:
        raise HTTPException(
            status_code=500,
            detail="Impossible de se connecter à PostgreSQL.",
        )


# ============================================================
# GÉNÉRATION DE LA CLÉ FIN-XXXX-XXXX
# ============================================================

def generate_fin_key():
    alphabet = string.ascii_uppercase + string.digits

    bloc1 = "".join(secrets.choice(alphabet) for _ in range(4))
    bloc2 = "".join(secrets.choice(alphabet) for _ in range(4))

    return f"FIN-{bloc1}-{bloc2}"


def generate_unique_key(cursor):
    # Vérifie que la clé n'existe pas déjà.
    for _ in range(20):
        key = generate_fin_key()

        cursor.execute(
            'SELECT 1 FROM profile WHERE "keys" = %s LIMIT 1',
            (key,),
        )

        if cursor.fetchone() is None:
            return key

    raise HTTPException(
        status_code=500,
        detail="Impossible de générer une clé unique. Réessaie.",
    )


# ============================================================
# VALIDATION DE L'IMAGE
# ============================================================

async def read_image(image: UploadFile | None):
    if image is None:
        return None

    if not image.filename:
        return None

    if not image.content_type or not image.content_type.startswith("image/"):
        raise HTTPException(
            status_code=400,
            detail="Le fichier fourni doit être une image.",
        )

    content = await image.read(MAX_IMAGE_SIZE + 1)

    if not content:
        raise HTTPException(
            status_code=400,
            detail="Le fichier image est vide.",
        )

    if len(content) > MAX_IMAGE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="L'image ne doit pas dépasser 5 Mo.",
        )

    try:
        with Image.open(BytesIO(content)) as img:
            if img.format not in ALLOWED_FORMATS:
                raise HTTPException(
                    status_code=400,
                    detail="Formats acceptés : JPEG, PNG, WEBP et GIF.",
                )

            img.verify()

    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, ValueError):
        raise HTTPException(
            status_code=400,
            detail="Le fichier transmis n'est pas une image valide.",
        )

    # Les octets de l'image seront stockés directement dans BYTEA.
    return psycopg2.Binary(content)


# ============================================================
# ROUTE DE CRÉATION D'UN PROFIL
# ============================================================

@app.post("/profile/create", status_code=201)
async def create_profile(
    prenom: str = Form(...),
    email: str = Form(...),
    password: str = Form(...),
    confpass: str = Form(...),
    image: UploadFile | None = File(default=None),
):
    prenom = prenom.strip()
    email = email.strip().lower()

    # -------------------------
    # Validation des champs
    # -------------------------

    if not prenom:
        raise HTTPException(
            status_code=400,
            detail="Le pseudonyme est obligatoire.",
        )

    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        raise HTTPException(
            status_code=400,
            detail="L'adresse email est invalide.",
        )

    if len(password) < 8:
        raise HTTPException(
            status_code=400,
            detail="Le mot de passe doit contenir au moins 8 caractères.",
        )

    if password != confpass:
        raise HTTPException(
            status_code=400,
            detail="Le mot de passe et sa confirmation sont différents.",
        )

    # Vérifie l'image avant d'ouvrir une transaction SQL.
    image_data = await read_image(image)

    # Le mot de passe n'est jamais stocké en clair.
    password_hash = password_hasher.hash(password)
    confpass_hash = password_hasher.hash(confpass)

    connection = get_connection()

    try:
        with connection:
            with connection.cursor(cursor_factory=RealDictCursor) as cursor:

                # Vérification de l'unicité de l'email
                cursor.execute(
                    """
                    SELECT 1
                    FROM profile
                    WHERE LOWER(email) = %s
                    LIMIT 1
                    """,
                    (email,),
                )

                if cursor.fetchone():
                    raise HTTPException(
                        status_code=409,
                        detail="Cette adresse email est déjà utilisée.",
                    )

                # Génération de la clé FIN
                generated_key = generate_unique_key(cursor)

                # Insertion du profil
                cursor.execute(
                    """
                    INSERT INTO profile (
                        prenom,
                        email,
                        statut,
                        "pass",
                        confpass,
                        "keys",
                        image
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    RETURNING
                        prenom,
                        email,
                        statut,
                        "keys"
                    """,
                    (
                        prenom,
                        email,
                        "active",
                        password_hash,
                        confpass_hash,
                        generated_key,
                        image_data,
                    ),
                )

                profile = cursor.fetchone()

        return {
            "success": True,
            "message": "Profil créé avec succès.",
            "profile": dict(profile),
            "image_enregistree": image_data is not None,
        }

    except HTTPException:
        raise

    except errors.UniqueViolation as exc:
        raise HTTPException(
            status_code=409,
            detail="Un profil avec cet email ou cette clé existe déjà.",
        ) from exc

    except psycopg2.Error as exc:
        print("Erreur PostgreSQL :", exc)
        raise HTTPException(
            status_code=500,
            detail=(
                "Erreur lors de l'insertion. Vérifie les colonnes "
                "et les contraintes de la table profile."
            ),
        ) from exc

    finally:
        connection.close()
try:
    from monitor import install_monitoring
    install_monitoring(app, "tableau")  # "tableau" correspond à la clé définie dans interface.tsx
except Exception as e:
    print(f"Monitoring non installé : {e}")

# ============================================================
# ROUTE DE VÉRIFICATION
# ============================================================

@app.get("/")
def root():
    return {
        "message": "API FinGuard AI - Création de profil opérationnelle",
        "port": 8011,
        "endpoint_creation": "/profile/create",
        "documentation": "/docs",
    }

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host="0.0.0.0",
        port=8011,
    )