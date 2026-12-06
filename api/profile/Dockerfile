# Utiliser une image Python officielle légère
FROM python:3.14-slim


# Définir le répertoire de travail dans le conteneur
WORKDIR /app

# Installer les dépendances système nécessaires
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Copier et installer le fichier requirements.txt
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copier tout le code du dossier (tes fichiers python, monitoring.py et start.sh)
COPY . .

# Rendre le script de démarrage exécutable à l'intérieur de l'image
RUN chmod +x start.sh

# Exposer les 3 ports utilisés par tes 3 API
EXPOSE 8008 8090 8010

# Lancer le script qui démarre les 3 API en même temps
CMD ["./start.sh"]