#!/bin/bash
set -eu
: "${DB_URL:?DB_URL required}" "${DB_USERNAME:?DB_USERNAME required}" "${DB_PASSWORD:?DB_PASSWORD required}"
: "${CLOUDINARY_CLOUD_NAME:?required}" "${CLOUDINARY_API_KEY:?required}" "${CLOUDINARY_API_SECRET:?required}"
: "${HATCH_VAPID_PUBLIC:?required}" "${HATCH_VAPID_PRIVATE:?required}" "${HATCH_VAPID_SUBJECT:?required}"
[[ "$DB_URL" == *sslMode=VERIFY_IDENTITY* ]] || { echo 'Production DB_URL must use sslMode=VERIFY_IDENTITY'; exit 1; }
[[ "${PORT:-8080}" =~ ^[0-9]+$ ]] || exit 1
[[ "${PORT:-8080}" != 8081 ]] || exit 1
sed "s/__PORT__/${PORT:-8080}/g" /app/nginx.conf >/tmp/hatch-nginx.conf
java -jar /app/app.jar --server.port=8081 --server.address=127.0.0.1 &
backend=$!
nginx -c /tmp/hatch-nginx.conf -g 'daemon off;' &
proxy=$!
trap 'kill -TERM "$backend" "$proxy" 2>/dev/null || true; wait || true' EXIT
trap 'exit 0' TERM INT
wait -n "$backend" "$proxy"
exit 1
