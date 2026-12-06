#!/bin/sh
set -e

case "${TARGET_APP:-service}" in
  api)
    exec uvicorn api:app --host 0.0.0.0 --port "${PORT:-8008}"
    ;;
  service)
    exec uvicorn service:app --host 0.0.0.0 --port "${PORT:-8090}"
    ;;
  db)
    exec uvicorn db:app --host 0.0.0.0 --port "${PORT:-8010}"
    ;;
  *)
    echo "TARGET_APP inconnu : ${TARGET_APP}"
    exit 1
    ;;
esac