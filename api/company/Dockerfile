# Utiliser une image Python officielle légère
FROM python:3.14-slim

# Définir le répertoire de travail dans le conteneur
WORKDIR /app

# Installer les dépendances système nécessaires (ex: pour compiler certains modules si besoin)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Copier le fichier des dépendances et les installer
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copier TOUT le contenu du dossier (le code FastAPI, le fichier monitoring.py, 
# et les 3 fichiers du front-end si ton API les sert directement via StaticFiles)
COPY . .

# Exposer le port 8000 pour ton API
EXPOSE 8002

# Commande pour lancer l'application avec Uvicorn (en écoutant sur 0.0.0.0 pour Docker)
CMD ["uvicorn", "api:app", "--host", "0.0.0.0", "--port", "8002"]


