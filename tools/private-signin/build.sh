#!/bin/bash
# Rebuilds public/private-signin from source. Needs Docker.
set -euo pipefail
cd "$(dirname "$0")"
COMMIT=2b6cff872414dd248437a9a9fe5cf84d62ecd64c
OUT=../../public/private-signin
docker build --build-arg LIBCURL_JS_COMMIT="$COMMIT" -t amazecc-private-signin .
id=$(docker create amazecc-private-signin)
trap 'docker rm "$id" >/dev/null' EXIT
mkdir -p "$OUT"
docker cp "$id:/src/client/out/libcurl.mjs" "$OUT/libcurl.mjs"
docker cp "$id:/src/client/out/libcurl.wasm" "$OUT/libcurl.wasm"
docker cp "$id:/src/LICENSE" "$OUT/LICENSE.txt"
(cd "$OUT" && sha256sum libcurl.mjs libcurl.wasm | tee SHA256SUMS)
