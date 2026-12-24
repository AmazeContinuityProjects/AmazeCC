# Builds the browser encryption library used by Private sign-in, from source.
# Run ./build.sh rather than this file directly.
FROM ubuntu:24.04
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates git python3 make cmake emscripten autoconf automake libtool pkg-config wget xxd jq
# mbedTLS generates some of its sources with these.
RUN apt-get install -y --no-install-recommends python3-jinja2 python3-jsonschema
ARG LIBCURL_JS_COMMIT
WORKDIR /src
RUN git clone https://github.com/ading2210/libcurl.js . && git checkout "$LIBCURL_JS_COMMIT" && git submodule update --init client/wisp_client
COPY certs /certs
WORKDIR /src/client
# Trust only the certificate company VIT uses, instead of about 140 of them.
# VIT's servers leave their intermediate certificate out, so it is listed here.
RUN cat /certs/*.pem > /certs/all.pem && sed -i 's#^  wget .*#  cp /certs/all.pem "$CACERT_FILE"#' tools/generate_cert.sh && grep -q /certs/all.pem tools/generate_cert.sh
RUN ./build.sh release
