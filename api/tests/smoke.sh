#!/usr/bin/env bash
set -euo pipefail

BASE="${BASE:-http://127.0.0.1:8000}"
HOST_CAMIRI="Host: camiri.localhost"
HOST_ROBORE="Host: robore.localhost"
CJ="$(mktemp)"
CA="$(mktemp)"
trap 'rm -f "$CJ" "$CA"' EXIT

pass() { printf '[PASS] %s\n' "$1"; }
fail() { printf '[FAIL] %s\n' "$1" >&2; exit 1; }

expect_code() {
  local name="$1" expected="$2" actual="$3"
  if [ "$actual" = "$expected" ]; then pass "$name ($actual)"; else fail "$name expected $expected got $actual"; fi
}

echo "== Docs =="
code=$(curl -s -o /tmp/nr_docs.txt -w '%{http_code}' "$BASE/")
expect_code "GET /" "200" "$code"
grep -q "NotiRed API v1" /tmp/nr_docs.txt && pass "Docs contain title" || fail "Docs missing title"

echo "== Health =="
code=$(curl -s -o /tmp/nr_health.json -w '%{http_code}' "$BASE/api/v1/health")
expect_code "GET /api/v1/health" "200" "$code"

echo "== Site =="
code=$(curl -s -o /tmp/nr_site_c.json -w '%{http_code}' -H "$HOST_CAMIRI" "$BASE/api/v1/site")
expect_code "GET /api/v1/site camiri" "200" "$code"
grep -q '"slug":"camiri"' /tmp/nr_site_c.json && pass "Camiri site" || fail "Camiri site wrong"
code=$(curl -s -o /tmp/nr_site_r.json -w '%{http_code}' -H "$HOST_ROBORE" "$BASE/api/v1/site")
expect_code "GET /api/v1/site robore" "200" "$code"
grep -q '"slug":"robore"' /tmp/nr_site_r.json && pass "Robore site" || fail "Robore site wrong"

echo "== Auth =="
code=$(curl -s -o /tmp/nr_login_bad.json -w '%{http_code}' -X POST "$BASE/api/v1/login" \
  -H 'Content-Type: application/json' -d '{"username":"admin","password":"mala"}')
expect_code "Login bad" "401" "$code"

code=$(curl -s -o /tmp/nr_login_admin.json -w '%{http_code}' -c "$CA" -X POST "$BASE/api/v1/login" \
  -H 'Content-Type: application/json' -d '{"username":"admin","password":"cambiar_esto_ya"}')
expect_code "Login admin" "200" "$code"

code=$(curl -s -o /tmp/nr_login_editor.json -w '%{http_code}' -c "$CJ" -X POST "$BASE/api/v1/login" \
  -H 'Content-Type: application/json' -d '{"username":"editor_camiri","password":"cambiar_esto_ya"}')
expect_code "Login editor_camiri" "200" "$code"

code=$(curl -s -o /tmp/nr_me_noauth.json -w '%{http_code}' "$BASE/api/v1/me")
expect_code "GET /me no auth" "401" "$code"

code=$(curl -s -o /tmp/nr_me.json -w '%{http_code}' -b "$CJ" "$BASE/api/v1/me")
expect_code "GET /me editor" "200" "$code"

echo "== Articles workflow =="
code=$(curl -s -o /tmp/nr_create.json -w '%{http_code}' -b "$CJ" -X POST "$BASE/api/v1/admin/articles" \
  -H 'Content-Type: application/json' \
  -d '{"titulo":"Smoke Camiri","contenido":"Contenido smoke","descripcion":"Desc","categoria_id":1,"fuente_tipo":"propia"}')
expect_code "Create article editor" "201" "$code"
ARTICLE_ID=$(python3 -c "import json; print(json.load(open('/tmp/nr_create.json'))['data']['id'])")

code=$(curl -s -o /tmp/nr_create_nat.json -w '%{http_code}' -b "$CJ" -X POST "$BASE/api/v1/admin/articles" \
  -H 'Content-Type: application/json' \
  -d '{"titulo":"Nacional no","contenido":"x","categoria_id":1,"fuente_tipo":"propia","ciudad_id":null}')
expect_code "Editor cannot create national" "403" "$code"

code=$(curl -s -o /tmp/nr_publish.json -w '%{http_code}' -b "$CJ" -X PATCH "$BASE/api/v1/admin/articles/$ARTICLE_ID" \
  -H 'Content-Type: application/json' -d '{"status":"publicado"}')
expect_code "Publish own article" "200" "$code"

echo "== Public visibility =="
code=$(curl -s -o /tmp/nr_public_camiri.json -w '%{http_code}' -H "$HOST_CAMIRI" "$BASE/api/v1/articles")
expect_code "Public camiri articles" "200" "$code"
grep -q '"enlace":"smoke-camiri"' /tmp/nr_public_camiri.json && pass "Camiri sees article" || fail "Camiri missing article"

code=$(curl -s -o /tmp/nr_public_robore.json -w '%{http_code}' -H "$HOST_ROBORE" "$BASE/api/v1/articles")
expect_code "Public robore articles" "200" "$code"
if grep -q '"enlace":"smoke-camiri"' /tmp/nr_public_robore.json; then fail "Robore should not see Camiri article"; else pass "Robore does not see Camiri article"; fi

echo "== Unknown route =="
code=$(curl -s -o /tmp/nr_404.json -w '%{http_code}' "$BASE/api/v1/nope")
expect_code "Unknown route JSON 404" "404" "$code"

echo "All smoke tests passed."
