
import os
from contextlib import asynccontextmanager

import psycopg2
from psycopg2.extras import RealDictCursor
from fastapi import FastAPI, HTTPException, Path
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



def get_connection():
    try:
        return psycopg2.connect(**DB_CONFIG)
    except psycopg2.Error:
        raise HTTPException(
            status_code=503,
            detail="Impossible de se connecter à PostgreSQL."
        )


# ============================================================
# APPLICATION FASTAPI
# ============================================================

app = FastAPI(
    title="FinGuard AI - API de Gestion des Entreprises",
    description="Consultation et sélection des entreprises enregistrées.",
    version="1.0.0",
)

# Autoriser Next.js en développement.
# En production, remplace les origines par celles de ton application.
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
# ROUTE : VERIFIER L'API
# ============================================================

@app.get("/")
def accueil():
    return {
        "message": "API de gestion des entreprises FinGuard AI",
        "status": "active",
    }


# ============================================================
# ROUTE : NOMBRE TOTAL D'ENTREPRISES
# ============================================================

@app.get("/entreprises/count")
def compter_entreprises():
    conn = get_connection()

    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT COUNT(*) FROM public.company"
            )
            total = cur.fetchone()[0]

        return {"total": total}

    except psycopg2.Error:
        raise HTTPException(
            status_code=500,
            detail="Erreur lors du comptage des entreprises."
        )
    finally:
        conn.close()


# ============================================================
# ROUTE : LISTE DES ENTREPRISES
# ============================================================

@app.get("/entreprises")
def lister_entreprises():
    conn = get_connection()

    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute("""
                SELECT id_ent, nom_ent, secteur, pays
                FROM public.company
                ORDER BY id_ent ASC
            """)
            entreprises = cur.fetchall()

        return {
            "total": len(entreprises),
            "entreprises": [
                dict(entreprise)
                for entreprise in entreprises
            ],
        }

    except psycopg2.Error:
        raise HTTPException(
            status_code=500,
            detail="Erreur lors de la récupération des entreprises."
        )
    finally:
        conn.close()


# ============================================================
# ROUTE : UNE ENTREPRISE PAR ID
# ============================================================

@app.get("/entreprises/{id_ent}")
def obtenir_entreprise(
    id_ent: int = Path(..., ge=1, description="ID de l'entreprise")
):
    conn = get_connection()

    try:
        with conn.cursor(cursor_factory=RealDictCursor) as cur:
            cur.execute("""
                SELECT id_ent, nom_ent, secteur, pays
                FROM public.company
                WHERE id_ent = %s
            """, (id_ent,))

            entreprise = cur.fetchone()

        if entreprise is None:
            raise HTTPException(
                status_code=404,
                detail=f"Aucune entreprise trouvée avec l'ID {id_ent}."
            )

        return dict(entreprise)

    except psycopg2.Error:
        raise HTTPException(
            status_code=500,
            detail="Erreur lors de la recherche de l'entreprise."
        )
    finally:
        conn.close()


# ============================================================
# LANCEMENT
# ============================================================

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "api:app",
        host="0.0.0.0",
        port=8002,
        reload=True,
        proxy_headers=True,
        forwarded_allow_ips="*"
    )
