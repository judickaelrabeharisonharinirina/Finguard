
import os
from datetime import datetime, timedelta, timezone

import psycopg2
import jwt

from psycopg2.extras import RealDictCursor
from fastapi import FastAPI, HTTPException, Response, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pwdlib import PasswordHash

from dotenv import load_dotenv

load_dotenv()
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

# ============================================================
# CONFIGURATION JWT
# ============================================================

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
JWT_EXPIRE_MINUTES = int(
    os.getenv("JWT_EXPIRE_MINUTES", "480")
)

if not JWT_SECRET_KEY:
    raise RuntimeError("JWT_SECRET_KEY non configurée.")

password_hasher = PasswordHash.recommended()

COOKIE_NAME = "finguard_session"


# ============================================================
# APPLICATION FASTAPI
# ============================================================

app = FastAPI(
    title="FinGuard AI - API Login",
    description="Authentification centralisée FinGuard AI",
    version="2.0.0",
)


# ============================================================
# CORS
# ============================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# MONITORING
# ============================================================

try:
    from monitor import install_monitoring
    install_monitoring(app, "tableau")
except Exception as e:
    print(f"Monitoring non installé : {e}")


# ============================================================
# MODELE LOGIN
# ============================================================

class LoginRequest(BaseModel):
    pseudo: str = Field(min_length=1, max_length=150)
    pass_: str = Field(alias="pass", min_length=1, max_length=500)


# ============================================================
# CONNEXION POSTGRESQL
# ============================================================

def get_db_connection():
    try:
        return psycopg2.connect(**DB_CONFIG)

    except psycopg2.Error as exc:
        print(f"Erreur PostgreSQL : {exc}")

        raise HTTPException(
            status_code=503,
            detail="Impossible de se connecter à la base de données."
        )


# ============================================================
# FONCTION CENTRALE 1 : CREATION DU TOKEN
# ============================================================

def create_access_token(id_prof: int, prenom: str):

    now = datetime.now(timezone.utc)

    payload = {
        "id_prof": id_prof,
        "prenom": prenom,
        "iat": now,
        "exp": now + timedelta(
            minutes=JWT_EXPIRE_MINUTES
        ),
    }

    return jwt.encode(
        payload,
        JWT_SECRET_KEY,
        algorithm=JWT_ALGORITHM
    )


# ============================================================
# FONCTION CENTRALE 2 : VERIFICATION DE SESSION
# ============================================================

def verify_session(token: str):

    if not token:
        raise HTTPException(
            status_code=401,
            detail="Session absente."
        )

    try:
        payload = jwt.decode(
            token,
            JWT_SECRET_KEY,
            algorithms=[JWT_ALGORITHM]
        )

        id_prof = payload.get("id_prof")

        if not isinstance(id_prof, int) or id_prof <= 0:
            raise HTTPException(
                status_code=401,
                detail="Identifiant utilisateur invalide."
            )

        return {
            "authenticated": True,
            "id_prof": id_prof,
            "prenom": payload.get("prenom"),
        }

    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=401,
            detail="Session expirée. Veuillez vous reconnecter."
        )

    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=401,
            detail="Token invalide."
        )


# ============================================================
# ROUTE DE TEST
# ============================================================

@app.get("/")
def home():

    return {
        "message": "API Login FinGuard AI opérationnelle",
        "endpoint_login": "/login",
        "endpoint_verify": "/auth/verify",
        "endpoint_logout": "/logout",
        "port": 8007,
    }


# ============================================================
# LOGIN
# ============================================================

@app.post("/login")
def login(request: LoginRequest, response: Response):

    pseudo = request.pseudo.strip()
    password = request.pass_

    if not pseudo or not password:
        raise HTTPException(
            status_code=400,
            detail="Veuillez saisir le pseudo et le mot de passe."
        )

    connection = get_db_connection()

    try:

        with connection.cursor(
            cursor_factory=RealDictCursor
        ) as cursor:

            cursor.execute(
                """
                SELECT id_prof, prenom, "pass"
                FROM public.profile
                WHERE LOWER(TRIM(prenom)) = LOWER(TRIM(%s))
                LIMIT 1
                """,
                (pseudo,)
            )

            profile = cursor.fetchone()

            if profile is None:
                raise HTTPException(
                    status_code=401,
                    detail="Pseudo ou mot de passe incorrect."
                )

            if not password_hasher.verify(
                password,
                profile["pass"]
            ):
                raise HTTPException(
                    status_code=401,
                    detail="Pseudo ou mot de passe incorrect."
                )

            # Création automatique du JWT
            token = create_access_token(
                id_prof=profile["id_prof"],
                prenom=profile["prenom"]
            )

            # Cookie de session
            response.set_cookie(
                key=COOKIE_NAME,
                value=token,
                httponly=True,
                secure=False,
                samesite="lax",
                max_age=JWT_EXPIRE_MINUTES * 60,
                path="/",
            )

            return {
                "message": "Connexion réussie",
                "id_prof": profile["id_prof"],
                "prenom": profile["prenom"],
                "authenticated": True,
            }

    except HTTPException:
        raise

    except psycopg2.Error as exc:
        print(f"Erreur SQL pendant le login : {exc}")

        raise HTTPException(
            status_code=500,
            detail="Erreur lors de la vérification du compte."
        )

    finally:
        connection.close()


# ============================================================
# ROUTE CENTRALE : VERIFICATION AUTHENTIFICATION
# ============================================================

@app.get("/auth/verify")
def auth_verify(request: Request):

    token = request.cookies.get(COOKIE_NAME)

    user = verify_session(token)

    return user


# ============================================================
# DECONNEXION
# ============================================================

@app.post("/logout")
def logout(response: Response):

    response.delete_cookie(
        key=COOKIE_NAME,
        path="/",
        httponly=True,
        secure=False,
        samesite="lax",
    )

    return {
        "message": "Déconnexion réussie",
        "authenticated": False,
    }


# ============================================================
# DEMARRAGE
# ============================================================

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        app,
        host="0.0.0.0",
        port=8007,
        proxy_headers=True,
        forwarded_allow_ips="*"
    )
