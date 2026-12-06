FROM python:3.14-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Le contexte est maintenant la racine du projet (D:\dev\soutenance\FinGuard_AI)
COPY api/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copier tout le dossier api dans /app (ex: /app/prediction/api.py)
COPY . .

# Copier src à deux endroits ou au niveau attendu par ../../src/models/best_model.pkl
COPY src/ /app/src/.
COPY src/ /src/.

EXPOSE 8000

CMD ["uvicorn", "api.prediction.api:app", "--host", "0.0.0.0", "--port", "8000"]