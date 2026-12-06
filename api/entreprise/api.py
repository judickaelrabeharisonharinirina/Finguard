
import os
from datetime import date, datetime
from decimal import Decimal

import httpx
import psycopg2
import uvicorn

from fastapi import (
    FastAPI,
    HTTPException,
    Query,
    Request,
    Depends,
)
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from psycopg2.extras import RealDictCursor


# ============================================================
# CONFIGURATION
# ============================================================

DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "port": int(os.getenv("DB_PORT", "5432")),
    "database": os.getenv("DB_NAME", "finguard_db"),
    "user": os.getenv("DB_USER", "ekynoxs"),
    "password": os.getenv("DB_PASSWORD", "Lauma123"),
}
import socket

def get_default_login_url():
    try:
        # Récupère dynamiquement le nom d'hôte ou l'IP locale de la machine
        hostname = socket.gethostname()
        local_ip = socket.gethostbyname(hostname)
        return f"http://{local_ip}:8007"
    except Exception:
        return "http://localhost:8007"

ORIGINS = os.getenv("ORIGINS", get_default_login_url())
DEFAULT_LOGIN_URL = os.getenv("ORIGINS") or "http://host.docker.internal:8007"
LOGIN_API_URL = (os.getenv("LOGIN_API_URL") or DEFAULT_LOGIN_URL).rstrip("/")
COOKIE_NAME = "finguard_session"


# ============================================================
# INITIALISATION FASTAPI
# ============================================================

app = FastAPI(
    title="FinGuard AI - API Entreprises et Santé Financière",
    description=(
        "Gestion sécurisée des entreprises, prédictions, "
        "ratios financiers et indicateurs de santé."
    ),
    version="1.0.0",
)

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
        "*"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# AUTHENTIFICATION
# ============================================================

async def get_current_user(request: Request):
    """
    Récupère le cookie de session du navigateur,
    puis vérifie sa validité auprès de l'API Login.
    """

    token = request.cookies.get(COOKIE_NAME)

    if not token:
        raise HTTPException(
            status_code=401,
            detail="Authentification requise. Veuillez vous connecter."
        )

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(
                f"{LOGIN_API_URL}/auth/verify",
                cookies={COOKIE_NAME: token},
            )

    except httpx.RequestError:
        raise HTTPException(
            status_code=503,
            detail="API Login indisponible."
        )

    if response.status_code != 200:
        raise HTTPException(
            status_code=401,
            detail="Session expirée ou invalide."
        )

    try:
        user = response.json()

        if (
            not user.get("authenticated", True)
            or not user.get("id_prof")
        ):
            raise HTTPException(
                status_code=401,
                detail="Utilisateur non authentifié."
            )

        return {
            "id_prof": int(user["id_prof"]),
            "prenom": user.get("prenom", ""),
        }

    except (ValueError, TypeError, KeyError):
        raise HTTPException(
            status_code=401,
            detail="Réponse d'authentification invalide."
        )


# ============================================================
# CONNEXION POSTGRESQL
# ============================================================

def get_connection():
    try:
        return psycopg2.connect(**DB_CONFIG)

    except psycopg2.Error:
        raise HTTPException(
            status_code=500,
            detail="Erreur de connexion PostgreSQL."
        )


def execute_query(query, params=None, fetch_one=False):
    conn = get_connection()

    try:
        with conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(query, params)

                if cursor.description is None:
                    return None

                if fetch_one:
                    return cursor.fetchone()

                return cursor.fetchall()

    except psycopg2.Error:
        raise HTTPException(
            status_code=500,
            detail="Erreur lors de l'exécution de la requête SQL."
        )

    finally:
        conn.close()


# ============================================================
# MODÈLE D'AJOUT D'ENTREPRISE
# ============================================================

class CompanyCreate(BaseModel):
    nom_ent: str = Field(..., min_length=1, max_length=255)
    secteur: str = Field(..., min_length=1, max_length=255)
    pays: str = Field(..., min_length=1, max_length=255)


# ============================================================
# SÉRIALISATION
# ============================================================

def serialize_value(value):
    if isinstance(value, (datetime, date)):
        return value.isoformat()

    if isinstance(value, Decimal):
        return float(value)

    return value


def serialize_row(row):
    if row is None:
        return None

    return {
        key: serialize_value(value)
        for key, value in dict(row).items()
    }


# ============================================================
# ROUTE RACINE PUBLIQUE
# ============================================================

@app.get("/")
def home():
    return {
        "api": "FinGuard AI",
        "version": "1.0.0",
        "status": "active",
        "port": 8005,
        "authentication": "Cookie finguard_session",
        "documentation": "/docs",
        "routes": {
            "ajouter_entreprise": "POST /companies",
            "liste_entreprises": "GET /companies",
            "detail_entreprise": "GET /companies/{id_ent}",
            "toutes_predictions": "GET /predictions",
            "resume_predictions": "GET /predictions/summary",
        },
    }


# ============================================================
# 1. AJOUTER UNE ENTREPRISE
# ============================================================

@app.post("/companies", status_code=201)
def create_company(
    company: CompanyCreate,
    current_user: dict = Depends(get_current_user),
):
    """
    L'entreprise est automatiquement associée au profil connecté.
    Le frontend n'a pas besoin d'envoyer id_prof.
    """

    id_prof = current_user["id_prof"]

    conn = get_connection()

    try:
        with conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cursor:

                # Vérifier que le profil connecté existe.
                cursor.execute(
                    """
                    SELECT id_prof
                    FROM public.profile
                    WHERE id_prof = %s
                    """,
                    (id_prof,),
                )

                profile = cursor.fetchone()

                if profile is None:
                    raise HTTPException(
                        status_code=404,
                        detail="Profil utilisateur introuvable."
                    )

                # Ajouter l'entreprise avec le profil connecté.
                cursor.execute(
                    """
                    INSERT INTO public.company (
                        nom_ent,
                        secteur,
                        pays,
                        creer_le,
                        id_prof
                    )
                    VALUES (%s, %s, %s, CURRENT_DATE, %s)
                    RETURNING
                        id_ent,
                        nom_ent,
                        secteur,
                        pays,
                        creer_le,
                        id_prof
                    """,
                    (
                        company.nom_ent.strip(),
                        company.secteur.strip(),
                        company.pays.strip(),
                        id_prof,
                    ),
                )

                created = cursor.fetchone()

                return {
                    "message": "Entreprise ajoutée avec succès.",
                    "company": serialize_row(created),
                }

    except HTTPException:
        raise

    except psycopg2.Error:
        raise HTTPException(
            status_code=500,
            detail="Impossible d'ajouter l'entreprise."
        )

    finally:
        conn.close()


# ============================================================
# 2. RÉCUPÉRER LES PRÉDICTIONS D'UNE ENTREPRISE
# ============================================================

def get_company_predictions(id_ent: int):
    """
    Cette fonction est appelée uniquement après avoir récupéré
    une entreprise appartenant au profil connecté.
    """

    predictions = execute_query(
        """
        SELECT
            id_pred,
            date_pred,
            score_risque,
            seuil_utiliser,
            prediction_label,
            id_ent
        FROM public.prediction
        WHERE id_ent = %s
        ORDER BY date_pred DESC NULLS LAST, id_pred DESC
        """,
        (id_ent,),
    )

    result = []

    for prediction in predictions:
        pred = serialize_row(prediction)

        ratios = execute_query(
            """
            SELECT
                ratio_id,
                id_pred,
                debt_ration,
                gross_margin,
                net_income_to_stock,
                roa
            FROM public.ratio_finance
            WHERE id_pred = %s
            ORDER BY ratio_id DESC
            """,
            (pred["id_pred"],),
        )

        pred["ratios_financiers"] = [
            serialize_row(ratio)
            for ratio in ratios
        ]

        result.append(pred)

    return result


# ============================================================
# 3. CALCUL DES INDICATEURS DE SANTÉ
# ============================================================

def calculate_health_indicators(predictions):

    valid_predictions = [
        p for p in predictions
        if p.get("date_pred") is not None
    ]

    if not valid_predictions:
        return {
            "derniere_date_prediction": None,
            "dernier_score_risque": None,
            "score_sante": None,
        }

    latest_date = max(
        p["date_pred"]
        for p in valid_predictions
    )

    scores = [
        p["score_risque"]
        for p in valid_predictions
        if p["date_pred"] == latest_date
        and p["score_risque"] is not None
    ]

    latest_score = max(scores) if scores else None

    if latest_score is None:
        health_score = None
    else:
        health_score = (1 - float(latest_score)) * 100

    return {
        "derniere_date_prediction": latest_date,
        "dernier_score_risque": latest_score,
        "score_sante": (
            round(health_score, 2)
            if health_score is not None
            else None
        ),
    }


# ============================================================
# 4. CONSTRUIRE LA FICHE D'UNE ENTREPRISE
# ============================================================

def build_company_details(company):

    company_data = serialize_row(company)

    predictions = get_company_predictions(
        company_data["id_ent"]
    )

    health = calculate_health_indicators(predictions)

    latest_prediction = (
        predictions[0]
        if predictions
        else None
    )

    return {
        "entreprise": company_data,
        "indicateurs": health,
        "derniere_prediction": latest_prediction,
        "nombre_predictions": len(predictions),
        "predictions": predictions,
    }


# ============================================================
# 5. LISTER LES ENTREPRISES DU PROFIL CONNECTÉ
# ============================================================

@app.get("/companies")
def list_companies(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    order: str = Query(default="asc", pattern="^(asc|desc)$"),
    current_user: dict = Depends(get_current_user),
):

    id_prof = current_user["id_prof"]
    direction = "DESC" if order == "desc" else "ASC"

    # IMPORTANT : filtre obligatoire sur id_prof.
    companies = execute_query(
        f"""
        SELECT
            id_ent,
            nom_ent,
            secteur,
            pays,
            creer_le,
            id_prof
        FROM public.company
        WHERE id_prof = %s
        ORDER BY id_ent {direction}
        OFFSET %s
        LIMIT %s
        """,
        (id_prof, skip, limit),
    )

    total = execute_query(
        """
        SELECT COUNT(*) AS total
        FROM public.company
        WHERE id_prof = %s
        """,
        (id_prof,),
        fetch_one=True,
    )

    data = [
        build_company_details(company)
        for company in companies
    ]

    return {
        "total_entreprises": total["total"],
        "nombre_retourne": len(data),
        "skip": skip,
        "limit": limit,
        "entreprises": data,
    }


# ============================================================
# 6. RÉCUPÉRER UNE ENTREPRISE PAR ID
# ============================================================

@app.get("/companies/{id_ent}")
def get_company(
    id_ent: int,
    current_user: dict = Depends(get_current_user),
):

    id_prof = current_user["id_prof"]

    # Un utilisateur ne peut récupérer que ses entreprises.
    company = execute_query(
        """
        SELECT
            id_ent,
            nom_ent,
            secteur,
            pays,
            creer_le,
            id_prof
        FROM public.company
        WHERE id_ent = %s
          AND id_prof = %s
        """,
        (id_ent, id_prof),
        fetch_one=True,
    )

    if company is None:
        raise HTTPException(
            status_code=404,
            detail="Entreprise introuvable."
        )

    return build_company_details(company)


# ============================================================
# 7. RÉCUPÉRER LES PRÉDICTIONS DU PROFIL CONNECTÉ
# ============================================================

@app.get("/predictions")
def list_predictions(
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    current_user: dict = Depends(get_current_user),
):

    id_prof = current_user["id_prof"]

    predictions = execute_query(
        """
        SELECT
            p.id_pred,
            p.id_ent,
            c.nom_ent,
            c.secteur,
            c.pays,
            p.date_pred,
            p.score_risque,
            p.seuil_utiliser,
            p.prediction_label
        FROM public.prediction p
        INNER JOIN public.company c
            ON c.id_ent = p.id_ent
        WHERE c.id_prof = %s
        ORDER BY
            p.date_pred DESC NULLS LAST,
            p.id_pred DESC
        OFFSET %s
        LIMIT %s
        """,
        (id_prof, skip, limit),
    )

    data = []

    for prediction in predictions:
        pred = serialize_row(prediction)

        ratios = execute_query(
            """
            SELECT
                ratio_id,
                id_pred,
                debt_ration,
                gross_margin,
                net_income_to_stock,
                roa
            FROM public.ratio_finance
            WHERE id_pred = %s
            ORDER BY ratio_id DESC
            """,
            (pred["id_pred"],),
        )

        pred["ratios_financiers"] = [
            serialize_row(ratio)
            for ratio in ratios
        ]

        data.append(pred)

    return {
        "nombre_retourne": len(data),
        "predictions": data,
    }


# ============================================================
# 8. RÉSUMÉ DES ENTREPRISES DU PROFIL CONNECTÉ
# ============================================================

@app.get("/predictions/summary")
def predictions_summary(
    current_user: dict = Depends(get_current_user),
):

    id_prof = current_user["id_prof"]

    companies = execute_query(
        """
        SELECT
            id_ent,
            nom_ent,
            secteur,
            pays,
            creer_le,
            id_prof
        FROM public.company
        WHERE id_prof = %s
        ORDER BY nom_ent ASC
        """,
        (id_prof,),
    )

    summaries = []

    for company in companies:
        details = build_company_details(company)

        summaries.append({
            "id_ent": details["entreprise"]["id_ent"],
            "nom_ent": details["entreprise"]["nom_ent"],
            "secteur": details["entreprise"]["secteur"],
            "pays": details["entreprise"]["pays"],
            **details["indicateurs"],
            "nombre_predictions": details["nombre_predictions"],
        })

    return {
        "nombre_entreprises": len(summaries),
        "entreprises": summaries,
    }


# ============================================================
# LANCEMENT SUR LE PORT 8005
# ============================================================

if __name__ == "__main__":
    uvicorn.run(
        "api:app",
        host="0.0.0.0",
        port=8005,
        reload=True,
        proxy_headers=True,
        forwarded_allow_ips="*"
    )
