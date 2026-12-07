FROM python:3.14-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copie monitoring.py, start.sh et tous les sous-dossiers d'APIs (login, etc.)
COPY . .

RUN if [ -f /app/start.sh ]; then \
      sed -i 's/\r$//' /app/start.sh && chmod +x /app/start.sh; \
    elif [ -f /app/api/start.sh ]; then \
      cp /app/api/start.sh /app/start.sh && sed -i 's/\r$//' /app/start.sh && chmod +x /app/start.sh; \
    fi

CMD ["./start.sh"]