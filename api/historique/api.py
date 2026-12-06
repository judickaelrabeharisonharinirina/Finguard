import os
from datetime import date, datetime
from decimal import Decimal
from typing import Any, Literal

import httpx
import psycopg2
from fastapi import FastAPI, HTTPException, Query, Request, Depends
from fastapi.middleware.cors import CORSMiddleware
from psycopg2 import errors as pg_errors
from psycopg2.extras import RealDictCursor

# ---------------------------------------------------------------------------
# Configuration PostgreSQL (variables d'environnement)
# ---------------------------------------------------------------------------
DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "port": int(os.getenv("DB_PORT", "5432")),
    "database": os.getenv("DB_NAME", "finguard_db"),
    "user": os.getenv("DB_USER", "ekynoxs"),
    "password": os.getenv("DB_PASSWORD", "Lauma123"),
}

# ---------------------------------------------------------------------------
# Configuration Authentification Centrale
# ---------------------------------------------------------------------------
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

# Seuils (en %) qui définissent les 3 niveaux affichés dans l'interface :
RISK_HIGH = 60.0
RISK_LOW = 40.0

Niveau = Literal["risque", "neutre", "peu_risque"]

app = FastAPI(
    title="FinGuard AI - API Historique",
    description="API de l'écran Historique (PostgreSQL avec authentification centralisée)",
    version="2.1.0",
)

try:
    from monitor import install_monitoring
    install_monitoring(app, "tableau")
except Exception as e:
    print(f"Monitoring non installé : {e}")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Fonction Centrale : Identification de l'utilisateur (via Login API)
# ---------------------------------------------------------------------------

def get_current_user(request: Request):

    token = request.cookies.get(COOKIE_NAME)

    print("\n========== AUTHENTIFICATION DASHBOARD ==========")
    print("COOKIE_NAME :", COOKIE_NAME)
    print("LOGIN_API_URL :", LOGIN_API_URL)
    print("Cookies reçus :", list(request.cookies.keys()))
    print("Token reçu :", "OUI" if token else "NON")

    if not token:
        print("ERREUR : aucun cookie reçu par Historique")
        raise HTTPException(
            status_code=401,
            detail="Cookie de session absent du Historique."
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
            status_code=503,
            detail="Le service Login ne répond pas."
        )

    except httpx.RequestError as e:
        print("ERREUR HTTPX :", str(e))
        raise HTTPException(
            status_code=503,
            detail="Impossible de contacter l'API Login."
        )

# ---------------------------------------------------------------------------
# Utilitaires PostgreSQL
# ---------------------------------------------------------------------------
def get_connection():
    try:
        return psycopg2.connect(**DB_CONFIG, connect_timeout=5, cursor_factory=RealDictCursor)
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Connexion PostgreSQL impossible. Vérifiez les paramètres de la base.",
        ) from exc


def run_query(sql: str, params: list[Any] | tuple = (), *, commit: bool = False, one: bool = False):
    conn = get_connection()
    try:
        with conn.cursor() as cur:
            cur.execute(sql, params)
            if commit:
                conn.commit()
                return cur.rowcount
            return cur.fetchone() if one else cur.fetchall()
    except HTTPException:
        raise
    except pg_errors.UndefinedColumn as exc:
        conn.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Colonne introuvable dans la base : {exc.pgerror or exc}.",
        ) from exc
    except Exception as exc:
        conn.rollback()
        raise HTTPException(status_code=500, detail=f"Erreur SQL : {type(exc).__name__}: {exc}") from exc
    finally:
        conn.close()


def json_value(value: Any):
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, Decimal):
        value = float(value)
    if isinstance(value, float) and value != value:  # NaN
        return None
    return value


def to_pct(score: float) -> float:
    return score * 100 if -1 <= score <= 1 else score


def niveau_from_pct(pct: float | None) -> str | None:
    if pct is None:
        return None
    if pct >= RISK_HIGH:
        return "risque"
    if pct <= RISK_LOW:
        return "peu_risque"
    return "neutre"


def history_row(row: dict) -> dict:
    item = {key: json_value(value) for key, value in row.items()}

    score = item.get("score_risque")
    pct = None
    if score is not None:
        pct = round(to_pct(float(score)), 2)
        item["score_risque"] = pct
    item["niveau"] = niveau_from_pct(pct)

    seuil = item.get("seuil_utiliser")
    item["seuil_niveau"] = niveau_from_pct(to_pct(float(seuil))) if seuil is not None else None

    label = item.get("prediction_label")
    if label is None:
        item["estimation"] = None
    else:
        item["estimation"] = "Risqué" if int(label) == 1 else "Faible risque"
    return item


SCORE_PCT_SQL = "(CASE WHEN p.score_risque BETWEEN -1 AND 1 THEN p.score_risque * 100 ELSE p.score_risque END)"


def niveau_sql(niveau: str) -> str:
    if niveau == "risque":
        return f"{SCORE_PCT_SQL} >= {RISK_HIGH}"
    if niveau == "peu_risque":
        return f"{SCORE_PCT_SQL} <= {RISK_LOW}"
    return f"({SCORE_PCT_SQL} > {RISK_LOW} AND {SCORE_PCT_SQL} < {RISK_HIGH})"


# ---------------------------------------------------------------------------
# Routes de l'API Historique (Filtrées par id_prof)
# ---------------------------------------------------------------------------
@app.get("/")
def root():
    return {
        "message": "FinGuard AI - API Historique (Sécurisée)",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health")
def health():
    run_query("SELECT 1 AS database_connected", one=True)
    return {"status": "ok", "database": DB_CONFIG["database"]}


@app.get("/api/historique/entreprises")
def list_entreprises(current_user: dict = Depends(get_current_user)):
    """Entreprises affichées dans la barre d'onglets (liées uniquement au profil connecté)."""
    id_prof = current_user["id_prof"]
    
    rows = run_query(
        """
        SELECT id_ent, nom_ent AS nom 
        FROM public.company 
        WHERE id_prof = %s 
        ORDER BY id_ent
        """,
        (id_prof,)
    )
    return [{key: json_value(value) for key, value in row.items()} for row in rows]


@app.get("/api/historique")
def list_historique(
    current_user: dict = Depends(get_current_user),
    id_ent: int | None = Query(default=None, description="Filtre sur l'entreprise sélectionnée"),
    limit: int = Query(default=200, ge=1, le=1000),
    offset: int = Query(default=0, ge=0),
    search: str | None = Query(default=None, description="Recherche par nom d'entreprise"),
):
    """Lignes de public.historique filtrées strictement par l'utilisateur connecté."""
    id_prof = current_user["id_prof"]

    where: list[str] = ["h.id_prof = %s"]
    params: list[Any] = [id_prof]

    if id_ent is not None:
        where.append("h.id_pred IN (SELECT p.id_pred FROM public.prediction p WHERE p.id_ent = %s)")
        params.append(id_ent)
    if search and search.strip():
        where.append("h.nom_ent ILIKE %s")
        params.append(f"%{search.strip()}%")

    where_sql = f"WHERE {' AND '.join(where)}"

    rows = run_query(
        f"""
        SELECT h.id_hist, h.nom_ent, h.date_pred, h.seuil_utiliser, h.score_risque,
               h.prediction_label, h.top_factor_1, h.top_factor_2, h.top_factor_3,
               h.id_pred, h.id_prof
        FROM public.historique h
        {where_sql}
        ORDER BY h.date_pred DESC NULLS LAST, h.id_hist DESC
        LIMIT %s OFFSET %s
        """,
        params + [limit, offset],
    )
    total = run_query(f"SELECT COUNT(*) AS total FROM public.historique h {where_sql}", params, one=True)["total"]
    return {"total": total, "limit": limit, "offset": offset, "data": [history_row(dict(r)) for r in rows]}


@app.get("/api/historique/summary")
def historique_summary(current_user: dict = Depends(get_current_user)):
    id_prof = current_user["id_prof"]

    row = dict(
        run_query(
            """
            SELECT
                COUNT(*) AS total_historique,
                COUNT(DISTINCT id_pred) AS predictions_distinctes,
                COUNT(*) FILTER (WHERE prediction_label = 1) AS predictions_a_risque,
                COUNT(*) FILTER (WHERE prediction_label = 0) AS predictions_stables,
                AVG(score_risque) AS risque_moyen
            FROM public.historique
            WHERE id_prof = %s
            """,
            (id_prof,),
            one=True,
        )
    )
    summary = {key: json_value(value) for key, value in row.items()}
    if summary["risque_moyen"] is not None:
        summary["risque_moyen"] = round(to_pct(float(summary["risque_moyen"])), 2)
    return summary


@app.get("/api/historique/facteurs")
def facteurs_principaux(
    current_user: dict = Depends(get_current_user),
    id_ent: int | None = Query(default=None),
    niveau: Niveau = Query(default="risque", description="risque | neutre | peu_risque"),
    limit: int = Query(default=11, ge=1, le=50),
):
    id_prof = current_user["id_prof"]

    where = [niveau_sql(niveau), "s.feature_nom IS NOT NULL", "s.valeur IS NOT NULL", "h.id_prof = %s"]
    params: list[Any] = [id_prof]

    if id_ent is not None:
        where.append("p.id_ent = %s")
        params.append(id_ent)

    rows = run_query(
        f"""
        SELECT s.feature_nom, AVG(ABS(s.valeur)) AS valeur
        FROM public.shap s
        JOIN public.prediction p ON p.id_pred = s.id_pred
        JOIN public.historique h ON h.id_pred = p.id_pred
        WHERE {' AND '.join(where)}
        GROUP BY s.feature_nom
        ORDER BY valeur DESC
        LIMIT %s
        """,
        params + [limit],
    )
    return [{key: json_value(value) for key, value in row.items()} for row in rows]


@app.get("/api/historique/evolution-predictions")
def evolution_predictions(
    current_user: dict = Depends(get_current_user),
    id_ent: int | None = Query(default=None)
):
    id_prof = current_user["id_prof"]

    where = ["p.date_pred IS NOT NULL", "h.id_prof = %s"]
    params: list[Any] = [id_prof]

    if id_ent is not None:
        where.append("p.id_ent = %s")
        params.append(id_ent)

    rows = run_query(
        f"""
        SELECT p.date_pred::date AS date_pred, COUNT(p.id_pred) AS nombre_predictions
        FROM public.prediction p
        JOIN public.historique h ON h.id_pred = p.id_pred
        WHERE {' AND '.join(where)}
        GROUP BY p.date_pred::date
        ORDER BY p.date_pred::date
        """,
        params,
    )
    return [{key: json_value(value) for key, value in row.items()} for row in rows]


@app.get("/api/historique/evolution-risque")
def evolution_risque(
    current_user: dict = Depends(get_current_user),
    id_ent: int | None = Query(default=None)
):
    id_prof = current_user["id_prof"]

    where = ["p.date_pred IS NOT NULL", "p.score_risque IS NOT NULL", "h.id_prof = %s"]
    params: list[Any] = [id_prof]

    if id_ent is not None:
        where.append("p.id_ent = %s")
        params.append(id_ent)

    rows = run_query(
        f"""
        SELECT p.date_pred::date AS date_pred, AVG({SCORE_PCT_SQL}) / 100.0 AS risque_moyen
        FROM public.prediction p
        JOIN public.historique h ON h.id_pred = p.id_pred
        WHERE {' AND '.join(where)}
        GROUP BY p.date_pred::date
        ORDER BY p.date_pred::date
        """,
        params,
    )
    return [{key: json_value(value) for key, value in row.items()} for row in rows]


@app.get("/api/historique/{id_hist}")
def get_historique(id_hist: int, current_user: dict = Depends(get_current_user)):
    id_prof = current_user["id_prof"]

    row = run_query(
        """
        SELECT id_hist, nom_ent, date_pred, seuil_utiliser, score_risque, prediction_label,
               top_factor_1, top_factor_2, top_factor_3, id_pred, id_prof
        FROM public.historique
        WHERE id_hist = %s AND id_prof = %s
        """,
        (id_hist, id_prof),
        one=True,
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Entrée historique introuvable.")
    return history_row(dict(row))


@app.delete("/api/historique/{id_hist}")
def delete_historique(id_hist: int, current_user: dict = Depends(get_current_user)):
    """Suppression d'une ligne d'historique appartenant à l'utilisateur connecté."""
    id_prof = current_user["id_prof"]

    deleted = run_query(
        "DELETE FROM public.historique WHERE id_hist = %s AND id_prof = %s",
        (id_hist, id_prof),
        commit=True
    )
    if not deleted:
        raise HTTPException(status_code=404, detail="Entrée historique introuvable.")
    return {"deleted": id_hist}

import uvicorn
if __name__ == "__main__":
    uvicorn.run(
        "api:app",
        host="0.0.0.0",
        port=8004,
        reload=True,
        proxy_headers=True,
        forwarded_allow_ips="*"
    )
