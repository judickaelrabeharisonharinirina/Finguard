import os
import joblib
import pandas as pd
import psycopg2
import httpx
import shap
import uvicorn

from fastapi import (
    FastAPI,
    HTTPException,
    Request,
    Depends
)

from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict

# ============================================================
# FASTAPI
# ============================================================
from fastapi.middleware.cors import CORSMiddleware
app = FastAPI(
    title="FinGuard AI - API de Détection des Risques de Faillite",
    version="1.0.0",
    description="API FastAPI pour prédire la santé financière des entreprises"
)

try:
    from api.prediction.monitor import install_monitoring
    install_monitoring(app, "tableau")
except Exception as e:
    print(f"Monitoring non installé : {e}")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://192.168.88.5:3000",
        "*"
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

# ============================================================
# AUTHENTIFICATION
# ============================================================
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
# CONFIGURATION POSTGRESQL
# ============================================================
DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "port": int(os.getenv("DB_PORT", "5432")),
    "database": os.getenv("DB_NAME", "finguard_db"),
    "user": os.getenv("DB_USER", "ekynoxs"),
    "password": os.getenv("DB_PASSWORD", "Lauma123"),
}
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_NAME = os.getenv("DB_NAME", "finguard_db")
DB_USER = os.getenv("DB_USER", "ekynoxs")
DB_PASS = os.getenv("DB_PASS", "Lauma123")
DB_PORT = os.getenv("DB_PORT", "5432")


# ============================================================
# CHARGEMENT DU MODELE
# ============================================================

from pathlib import Path

BASE_DIR = Path(__file__).resolve().parents[2]

MODEL_PATH = BASE_DIR / "src" / "models" / "best_model.pkl"

if not MODEL_PATH.exists():
    raise FileNotFoundError(
        f"Fichier modèle introuvable : {MODEL_PATH}"
    )

print(f"Chargement du modèle : {MODEL_PATH}")
model = joblib.load(MODEL_PATH)

if not os.path.exists(MODEL_PATH):
    raise FileNotFoundError(
        f"Fichier modèle introuvable : {MODEL_PATH}"
    )

print("Chargement du modèle...")

model = joblib.load(MODEL_PATH)

MODEL_FEATURES = getattr(model, "feature_noms_in_", None)

print("Modèle chargé.")


# ============================================================
# INITIALISATION SHAP
# ============================================================

print("Initialisation de l'explainer SHAP...")

try:
    explainer = shap.TreeExplainer(model)
    print("Explainer SHAP Tree prêt.")

except Exception as e:

    print(f"TreeExplainer impossible : {e}")

    try:
        predict_fn = (
            model.predict_proba
            if hasattr(model, "predict_proba")
            else model.predict
        )

        explainer = shap.Explainer(predict_fn)

        print("Explainer SHAP générique prêt.")

    except Exception as e:

        explainer = None

        print(
            f"Attention : SHAP non disponible : {e}"
        )


# ============================================================
# MODELE DE DONNEES
# ============================================================

class CompanyData(BaseModel):

    id_ent: int = 1

    features: dict

    model_config = ConfigDict(extra="allow")


# ============================================================
# CONNEXION POSTGRESQL
# ============================================================

def get_connection():

    return psycopg2.connect(
        host=DB_HOST,
        database=DB_NAME,
        user=DB_USER,
        password=DB_PASS,
        port=DB_PORT
    )


# ============================================================
# ENREGISTRER LA PREDICTION
# ============================================================

def save_prediction_to_db(
    id_ent: int,
    score_risque: float,
    prediction_label: int,
    top_factors: dict,
    seuil: float = 0.50
):

    conn = None
    cursor = None

    try:

        conn = get_connection()
        cursor = conn.cursor()

        # ----------------------------------------------------
        # Vérification entreprise
        # ----------------------------------------------------

        cursor.execute(
            "SELECT id_ent FROM public.company WHERE id_ent = %s;",
            (id_ent,)
        )

        entreprise = cursor.fetchone()

        if entreprise is None:

            raise ValueError(
                f"L'entreprise avec id_ent={id_ent} "
                f"n'existe pas dans la table company."
            )

        # ----------------------------------------------------
        # Top facteurs
        # ----------------------------------------------------

        top_factors_keys = list(top_factors.keys())

        top_1 = (
            top_factors_keys[0]
            if len(top_factors_keys) > 0
            else None
        )

        top_2 = (
            top_factors_keys[1]
            if len(top_factors_keys) > 1
            else None
        )

        top_3 = (
            top_factors_keys[2]
            if len(top_factors_keys) > 2
            else None
        )

        # ----------------------------------------------------
        # INSERTION PREDICTION
        # ----------------------------------------------------

        query = """
            INSERT INTO prediction
            (
                id_ent,
                score_risque,
                prediction_label,
                seuil_utiliser,
                top_factor_1,
                top_factor_2,
                top_factor_3
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            RETURNING id_pred;
        """

        cursor.execute(
            query,
            (
                id_ent,
                score_risque,
                prediction_label,
                seuil,
                top_1,
                top_2,
                top_3
            )
        )

        prediction_id = cursor.fetchone()[0]

        print(
            f"Prediction enregistrée avec id_pred={prediction_id}"
        )

        conn.commit()

        return prediction_id

    except Exception:

        if conn:
            conn.rollback()

        raise

    finally:

        if cursor:
            cursor.close()

        if conn:
            conn.close()


# ============================================================
# ENREGISTRER LES SHAP
# ============================================================

def save_shap_to_db(
    prediction_id: int,
    input_df: pd.DataFrame,
    shap_contributions: dict
):

    conn = None
    cursor = None

    try:

        conn = get_connection()
        cursor = conn.cursor()

        for feature_nom, shap_value in shap_contributions.items():

            # Valeur réelle envoyée au modèle
            valeur = input_df.iloc[0][feature_nom]

            # Détermination de la direction
            if shap_value > 0:
                impact_direction = "Augmente Risque"

            elif shap_value < 0:
                impact_direction = "Réduit Risque"

            else:
                impact_direction = "Neutre"

            query = """
                INSERT INTO shap
                (
                    id_pred,
                    feature_nom,
                    valeur,
                    feature_valeur,
                    impact_direction
                )
                VALUES (%s, %s, %s, %s, %s);
            """

            cursor.execute(
                query,
                (
                    prediction_id,
                    feature_nom,
                    float(shap_value),
                    float(valeur),
                    impact_direction
                )
            )

        conn.commit()

        print(
            f"{len(shap_contributions)} explications SHAP enregistrées."
        )

    except Exception:

        if conn:
            conn.rollback()

        raise

    finally:

        if cursor:
            cursor.close()

        if conn:
            conn.close()


# ============================================================
# ENREGISTRER LES RATIOS FINANCIERS
# ============================================================

def save_ratios_to_db(
    prediction_id: int,
    features: dict
):
    conn = None
    cursor = None

    try:
        # Afficher ce que l'API reçoit réellement
        print("\n========== RATIOS REÇUS ==========")
        print(features)

        # Normalisation des noms
        feats_lower = {
            str(k).strip().lower(): v
            for k, v in features.items()
        }

        print("========== CLÉS NORMALISÉES ==========")
        print(list(feats_lower.keys()))

        # ----------------------------------------------------
        # Extraction des ratios
        # ----------------------------------------------------

        roa = feats_lower.get(
    "roa(c) before interest and depreciation before interest")

        debt_ratio = feats_lower.get(
    "debt ratio %")

        net_income_to_stock = feats_lower.get(
    "net income to stockholder's equity")

        gross_margin = feats_lower.get(
    "operating gross margin")

        # ----------------------------------------------------
        # DEBUG
        # ----------------------------------------------------

        print("\n========== VALEURS RATIOS ==========")
        print("ROA                 :", roa)
        print("Debt Ratio          :", debt_ratio)
        print("Net Income to Stock :", net_income_to_stock)
        print("Gross Margin        :", gross_margin)

        # ----------------------------------------------------
        # Connexion PostgreSQL
        # ----------------------------------------------------

        conn = get_connection()
        cursor = conn.cursor()

        # ----------------------------------------------------
        # INSERT
        # ----------------------------------------------------

        query = """
            INSERT INTO ratio_finance
            (
                id_pred,
                roa,
                debt_ration,
                net_income_to_stock,
                gross_margin
            )
            VALUES (%s, %s, %s, %s, %s);
        """

        cursor.execute(
            query,
            (
                prediction_id,
                float(roa) if roa is not None else None,
                float(debt_ratio) if debt_ratio is not None else None,
                float(net_income_to_stock) if net_income_to_stock is not None else None,
                float(gross_margin) if gross_margin is not None else None
            )
        )

        conn.commit()

        print("✅ Ratios financiers enregistrés avec succès.")

    except Exception as e:

        if conn:
            conn.rollback()

        print(f"❌ Erreur enregistrement ratios : {e}")

        raise

    finally:

        if cursor:
            cursor.close()

        if conn:
            conn.close()
# ============================================================
# ROUTE HOME
# ============================================================

@app.get("/")
def home():

    return {
        "status": "Healthy",
        "message": "L'API FinGuard AI est opérationnelle."
    }

# ============================================================
# RECHERCHE DES ENTREPRISES DE L'UTILISATEUR CONNECTÉ
# ============================================================

@app.get("/companies")
def get_companies(
    current_user: dict = Depends(get_current_user)
):

    conn = None
    cursor = None

    try:

        id_prof = current_user["id_prof"]

        conn = get_connection()
        cursor = conn.cursor()

        query = """
            SELECT
                id_ent,
                nom_ent,
                secteur,
                pays,
                creer_le
            FROM public.company
            WHERE id_prof = %s
            ORDER BY id_ent DESC;
        """

        cursor.execute(
            query,
            (id_prof,)
        )

        entreprises = cursor.fetchall()

        result = []

        for entreprise in entreprises:

            result.append({
                "id_ent": entreprise[0],
                "nom_ent": entreprise[1],
                "secteur": entreprise[2],
                "pays": entreprise[3],
                "creer_le": (
                    entreprise[4].isoformat()
                    if entreprise[4] is not None
                    else None
                )
            })

        return {
            "success": True,
            "id_prof": id_prof,
            "total": len(result),
            "entreprises": result
        }

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=f"Erreur lors de la récupération des entreprises : {str(e)}"
        )

    finally:

        if cursor:
            cursor.close()

        if conn:
            conn.close()
# ============================================================
# ROUTE PREDICTION
# ============================================================

@app.post("/predict")
def predict(data: CompanyData):

    try:

        # ====================================================
        # CREATION DU DATAFRAME
        # ====================================================

        input_df = pd.DataFrame(
            [data.features]
        )

        # ====================================================
        # ALIGNEMENT AVEC LES FEATURES DU MODELE
        # ====================================================

        if MODEL_FEATURES is not None:

            input_df = input_df.reindex(
                columns=MODEL_FEATURES,
                fill_value=0
            )

        # ====================================================
        # PREDICTION
        # ====================================================

        prediction = int(
            model.predict(input_df)[0]
        )

        # ====================================================
        # PROBABILITE DE FAILLITE
        # ====================================================

        if hasattr(model, "predict_proba"):

            bankruptcy_prob = float(
                model.predict_proba(input_df)[0][1]
            )

        else:

            bankruptcy_prob = 0.0

        # ====================================================
        # LABEL
        # ====================================================

        status_label = (
            "FAILLITE"
            if prediction == 1
            else "SAINE"
        )

        # ====================================================
        # SHAP
        # ====================================================

        sorted_shap = {}

        if explainer is not None:

            shap_output = explainer(input_df)

            vals = (
                shap_output.values
                if hasattr(shap_output, "values")
                else shap_output
            )

            # ------------------------------------------------
            # Cas classification avec 3 dimensions
            # ------------------------------------------------

            if vals.ndim == 3:

                raw_values = vals[0, :, 1]

            # ------------------------------------------------
            # Cas normal
            # ------------------------------------------------

            elif vals.ndim == 2:

                raw_values = vals[0]

            else:

                raw_values = vals

            feature_noms = input_df.columns.tolist()

            shap_contributions = {

                feature_noms[i]: float(raw_values[i])

                for i in range(len(feature_noms))

            }

            # ------------------------------------------------
            # Top 5 pour la réponse API
            # ------------------------------------------------

            sorted_shap = dict(
                sorted(
                    shap_contributions.items(),
                    key=lambda x: abs(x[1]),
                    reverse=True
                )[:5]
            )

        else:

            shap_contributions = {}

        # ====================================================
        # SAUVEGARDE PREDICTION
        # ====================================================

        prediction_id = save_prediction_to_db(

            id_ent=data.id_ent,

            score_risque=bankruptcy_prob,

            prediction_label=prediction,

            top_factors=sorted_shap,

            seuil=0.50
        )

        # ====================================================
        # SAUVEGARDE SHAP
        # ====================================================

        if shap_contributions:

            save_shap_to_db(

                prediction_id=prediction_id,

                input_df=input_df,

                shap_contributions=shap_contributions
            )

        # ====================================================
        # SAUVEGARDE RATIOS
        # ====================================================

        save_ratios_to_db(

            prediction_id=prediction_id,

            features=data.features
        )

        # ====================================================
        # REPONSE API
        # ====================================================

        return {

            "id_ent": data.id_ent,

            "prediction_id": prediction_id,

            "prediction": prediction,

            "bankruptcy_status": status_label,

            "probability": bankruptcy_prob,

            "top_risk_factors": sorted_shap
        }

    except Exception as e:

        raise HTTPException(
            status_code=400,
            detail=f"Erreur de prédiction : {str(e)}"
        )


# ============================================================
# LANCEMENT
# ============================================================
if __name__ == "__main__":
    uvicorn.run(
        "api.prediction.api:app",
        host="0.0.0.0",
        port=8000,
        reload=False
    )