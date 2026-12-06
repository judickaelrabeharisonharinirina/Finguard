
import os
import httpx

from datetime import date, datetime
from decimal import Decimal
from typing import Any

import psycopg2
import socket
from psycopg2.extras import RealDictCursor
from fastapi import (
    FastAPI,
    HTTPException,
    Query,
    Depends,
    Request
)
from fastapi.middleware.cors import CORSMiddleware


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
# CONFIGURATION AUTHENTIFICATION CENTRALE
# ============================================================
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
# APPLICATION FASTAPI
# ============================================================

app = FastAPI(
    title="FinGuard AI - Dashboard API",
    description="Dashboard PostgreSQL avec authentification centralisée",
    version="2.0.0",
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
# CORS
# ============================================================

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
# FONCTION CENTRALE : IDENTIFICATION DE L'UTILISATEUR
# ============================================================


def get_current_user(request: Request):

    token = request.cookies.get(COOKIE_NAME)

    print("\n========== AUTHENTIFICATION DASHBOARD ==========")
    print("COOKIE_NAME :", COOKIE_NAME)
    print("LOGIN_API_URL :", LOGIN_API_URL)
    print("Cookies reçus :", list(request.cookies.keys()))
    print("Token reçu :", "OUI" if token else "NON")

    if not token:
        print("ERREUR : aucun cookie reçu par Dashboard")
        raise HTTPException(
            status_code=401,
            detail="Cookie de session absent du Dashboard."
        )

    try:
        response = httpx.get(
            f"{LOGIN_API_URL}/auth/verify",
            cookies={COOKIE_NAME: token},
            timeout=5.0
        )

        print("LOGIN STATUS :", response.status_code)
        print("LOGIN RESPONSE :", response.text)

        if response.status_code != 200:
            raise HTTPException(
                status_code=401,
                detail=f"Login refuse la session : {response.text}"
            )

        user = response.json()

        print("USER JSON :", user)

        if not user.get("authenticated"):
            raise HTTPException(
                status_code=401,
                detail="Login indique authenticated=false."
            )

        if user.get("id_prof") is None:
            raise HTTPException(
                status_code=401,
                detail="id_prof absent de la réponse Login."
            )

        current_user = {
            "id_prof": int(user["id_prof"]),
            "prenom": user.get("prenom")
        }

        print("UTILISATEUR AUTHENTIFIÉ :", current_user)
        print("================================================\n")

        return current_user

    except httpx.TimeoutException:
        print("ERREUR : délai dépassé")
        raise HTTPException(
            status_code=401,
            detail="Le service Login ne répond pas."
        )

    except httpx.RequestError as e:
        print("ERREUR HTTPX :", str(e))
        raise HTTPException(
            status_code=401, 
            detail="Impossible de contacter l'API Login."
        )

# ============================================================
# CONNEXION POSTGRESQL
# ============================================================

def get_connection():

    try:
        return psycopg2.connect(**DB_CONFIG)

    except psycopg2.Error as exc:

        print(f"Erreur PostgreSQL : {exc}")

        raise HTTPException(
            status_code=503,
            detail=(
                "Connexion PostgreSQL impossible. Vérifie Docker "
                "et les variables DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD."
            ),
        )


# ============================================================
# EXECUTION SQL : UNE LIGNE
# ============================================================

def fetch_one(sql: str, params: tuple = ()):

    conn = get_connection()

    try:

        with conn.cursor(
            cursor_factory=RealDictCursor
        ) as cur:

            cur.execute(sql, params)

            row = cur.fetchone()

            return dict(row) if row else {}

    except psycopg2.Error as exc:

        raise HTTPException(
            status_code=500,
            detail=f"Erreur SQL : {exc.pgerror or str(exc)}"
        )

    finally:
        conn.close()


# ============================================================
# EXECUTION SQL : PLUSIEURS LIGNES
# ============================================================

def fetch_all(sql: str, params: tuple = ()):

    conn = get_connection()

    try:

        with conn.cursor(
            cursor_factory=RealDictCursor
        ) as cur:

            cur.execute(sql, params)

            return [
                dict(row)
                for row in cur.fetchall()
            ]

    except psycopg2.Error as exc:

        raise HTTPException(
            status_code=500,
            detail=f"Erreur SQL : {exc.pgerror or str(exc)}"
        )

    finally:
        conn.close()


# ============================================================
# CONVERSION DES DONNEES JSON
# ============================================================

def json_safe(value: Any):

    if isinstance(value, (date, datetime)):
        return value.isoformat()

    if isinstance(value, Decimal):
        return float(value)

    return value


def normalize_rows(rows: list[dict[str, Any]]):

    return [
        {
            key: json_safe(value)
            for key, value in row.items()
        }
        for row in rows
    ]


# ============================================================
# ROUTE RACINE
# ============================================================

@app.get("/")
def root():

    return {
        "message": "FinGuard AI Dashboard API",
        "docs": "/docs",
        "health": "/health",
        "dashboard": "/api/dashboard",
        "authentication": "Login API - Port 8007",
    }


# ============================================================
# HEALTH CHECK
# ============================================================

@app.get("/health")
def health():

    row = fetch_one("""
        SELECT
            current_database() AS database,
            NOW() AS server_time
    """)

    return {
        "status": "ok",
        **{
            key: json_safe(value)
            for key, value in row.items()
        }
    }


# ============================================================
# DASHBOARD : STATISTIQUES PRINCIPALES
# ============================================================

@app.get("/api/dashboard/summary")
def dashboard_summary(
    current_user: dict = Depends(get_current_user)
):

    id_prof = current_user["id_prof"]

    sql = """
        SELECT

            (
                SELECT COUNT(*)
                FROM public.company c
                WHERE c.id_prof = %s
            ) AS nombre_entreprises,

            (
                SELECT COUNT(p.id_pred)
                FROM public.prediction p
                INNER JOIN public.company c
                    ON c.id_ent = p.id_ent
                WHERE c.id_prof = %s
            ) AS nombre_predictions,

            (
                SELECT COUNT(DISTINCT p.id_ent)
                FROM public.prediction p
                INNER JOIN public.company c
                    ON c.id_ent = p.id_ent
                WHERE c.id_prof = %s
                AND p.prediction_label = 1
            ) AS entreprises_risquees,

            (
                SELECT COUNT(DISTINCT p.id_ent)
                FROM public.prediction p
                INNER JOIN public.company c
                    ON c.id_ent = p.id_ent
                WHERE c.id_prof = %s
                AND p.prediction_label = 0
            ) AS entreprises_stables,

            (
                SELECT AVG(p.score_risque)
                FROM public.prediction p
                INNER JOIN public.company c
                    ON c.id_ent = p.id_ent
                WHERE c.id_prof = %s
            ) AS risque_moyen

    """

    row = fetch_one(
        sql,
        (
            id_prof,
            id_prof,
            id_prof,
            id_prof,
            id_prof,
        )
    )

    if row.get("risque_moyen") is not None:
        row["risque_moyen"] = float(row["risque_moyen"])

    return row


# ============================================================
# ENTREPRISES : UNIQUEMENT CELLES DE L'UTILISATEUR
# ============================================================

@app.get("/api/companies")
def companies(

    search: str | None = Query(
        default=None,
        description="Recherche dans le nom, secteur ou pays"
    ),

    limit: int = Query(default=500, ge=1, le=5000),

    offset: int = Query(default=0, ge=0),

    current_user: dict = Depends(get_current_user)

):

    id_prof = current_user["id_prof"]

    sql = """
        SELECT
            id_ent,
            nom_ent AS nom,
            secteur,
            pays

        FROM public.company

        WHERE id_prof = %(id_prof)s

        AND (
            %(search)s IS NULL

            OR nom_ent ILIKE %(pattern)s

            OR COALESCE(secteur, '') ILIKE %(pattern)s

            OR COALESCE(pays, '') ILIKE %(pattern)s
        )

        ORDER BY id_ent

        LIMIT %(limit)s

        OFFSET %(offset)s
    """

    conn = get_connection()

    try:

        with conn.cursor(
            cursor_factory=RealDictCursor
        ) as cur:

            cur.execute(
                sql,
                {
                    "id_prof": id_prof,
                    "search": search,
                    "pattern": f"%{search}%" if search else None,
                    "limit": limit,
                    "offset": offset,
                }
            )

            rows = [
                dict(row)
                for row in cur.fetchall()
            ]

            return normalize_rows(rows)

    except psycopg2.Error as exc:

        raise HTTPException(
            status_code=500,
            detail=f"Erreur SQL : {exc.pgerror or str(exc)}"
        )

    finally:
        conn.close()


# ============================================================
# GRAPHIQUE : REPARTITION DES RISQUES
# ============================================================

@app.get("/api/charts/risk-distribution")
def risk_distribution(
    current_user: dict = Depends(get_current_user)
):

    id_prof = current_user["id_prof"]

    rows = fetch_all(
        """
        SELECT

            CASE
                WHEN p.prediction_label = 1
                THEN 'À risque'

                ELSE 'Faible risque'

            END AS niveau_risque,

            COUNT(*) AS nombre_predictions

        FROM public.prediction p

        INNER JOIN public.company c
            ON c.id_ent = p.id_ent

        WHERE c.id_prof = %s

        AND p.prediction_label IN (0, 1)

        GROUP BY p.prediction_label

        ORDER BY p.prediction_label DESC
        """,
        (id_prof,)
    )

    return normalize_rows(rows)


# ============================================================
# GRAPHIQUE : PREDICTIONS DANS LE TEMPS
# ============================================================

@app.get("/api/charts/predictions-over-time")
def predictions_over_time(
    current_user: dict = Depends(get_current_user)
):

    id_prof = current_user["id_prof"]

    rows = fetch_all(
        """
        SELECT

            p.date_pred::date AS date_pred,

            COUNT(*) AS nombre_predictions

        FROM public.prediction p

        INNER JOIN public.company c
            ON c.id_ent = p.id_ent

        WHERE c.id_prof = %s

        AND p.date_pred IS NOT NULL

        GROUP BY p.date_pred::date

        ORDER BY p.date_pred::date
        """,
        (id_prof,)
    )

    return normalize_rows(rows)


# ============================================================
# GRAPHIQUE : IMPORTANCE SHAP
# ============================================================

@app.get("/api/charts/shap-importance")
def shap_importance(

    limit: int = Query(
        default=15,
        ge=1,
        le=100
    ),

    current_user: dict = Depends(get_current_user)

):

    id_prof = current_user["id_prof"]

    rows = fetch_all(
        """
        SELECT

            s.feature_nom,

            AVG(ABS(s.valeur)) AS importance_shap

        FROM public.shap s

        INNER JOIN public.prediction p
            ON p.id_pred = s.id_pred

        INNER JOIN public.company c
            ON c.id_ent = p.id_ent

        WHERE c.id_prof = %s

        AND s.feature_nom IS NOT NULL

        AND s.valeur IS NOT NULL

        GROUP BY s.feature_nom

        ORDER BY importance_shap DESC

        LIMIT %s
        """,
        (id_prof, limit)
    )

    return normalize_rows(rows)


# ============================================================
# GRAPHIQUE : EVOLUTION DU RISQUE MOYEN
# ============================================================

@app.get("/api/charts/risk-evolution")
def risk_evolution(
    current_user: dict = Depends(get_current_user)
):

    id_prof = current_user["id_prof"]

    rows = fetch_all(
        """
        SELECT

            p.date_pred::date AS date_pred,

            AVG(p.score_risque) AS risque_moyen

        FROM public.prediction p

        INNER JOIN public.company c
            ON c.id_ent = p.id_ent

        WHERE c.id_prof = %s

        AND p.date_pred IS NOT NULL

        AND p.score_risque IS NOT NULL

        GROUP BY p.date_pred::date

        ORDER BY p.date_pred::date
        """,
        (id_prof,)
    )

    return normalize_rows(rows)


# ============================================================
# DASHBOARD COMPLET : UN SEUL APPEL
# ============================================================

@app.get("/api/dashboard")
def dashboard(
    current_user: dict = Depends(get_current_user)
):

    return {

        "summary": dashboard_summary(
            current_user
        ),

        "risk_distribution": risk_distribution(
            current_user
        ),

        "predictions_over_time": predictions_over_time(
            current_user
        ),

        "shap_importance": shap_importance(
            limit=15,
            current_user=current_user
        ),

        "risk_evolution": risk_evolution(
            current_user
        ),

    }


# ============================================================
# DEMARRAGE
# ============================================================

if __name__ == "__main__":

    import uvicorn

    uvicorn.run(
        "api:app",
        host="0.0.0.0",
        port=8003,
        reload=True,
        proxy_headers=True,
        forwarded_allow_ips="*"
        
    )
