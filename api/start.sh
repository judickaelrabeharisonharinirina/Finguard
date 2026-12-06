#!/bin/sh
set -e

uvicorn api:app --app-dir /app/prediction --host 0.0.0.0 --port 8000 &
uvicorn api:app --app-dir /app/database --host 0.0.0.0 --port 8001 &
uvicorn api:app --app-dir /app/company --host 0.0.0.0 --port 8002 &
uvicorn api:app --app-dir /app/dashboard --host 0.0.0.0 --port 8003 &
uvicorn api:app --app-dir /app/historique --host 0.0.0.0 --port 8004 &
uvicorn api:app --app-dir /app/entreprise --host 0.0.0.0 --port 8005 &
uvicorn api:app --app-dir /app/login --host 0.0.0.0 --port 8007 &
uvicorn api:app --app-dir /app/profile --host 0.0.0.0 --port 8008 &
uvicorn api:app --app-dir /app/profile --host 0.0.0.0 --port 8010 &
uvicorn api:app --app-dir /app/register --host 0.0.0.0 --port 8011 &
uvicorn api:app --app-dir /app/forgot --host 0.0.0.0 --port 8012 &
uvicorn api:app --app-dir /app/profile --host 0.0.0.0 --port 8090 &
wait