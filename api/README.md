# NotiRed API (MVP)

API REST multi-ciudad en PHP 8.2 (vanilla), sin framework ni ORM.

## Requisitos

- PHP 8.2+
- MySQL/MariaDB
- Extensiones: pdo_mysql, mbstring, json, gd (para uploads WebP)

## Instalación local

```bash
# 1) Base de datos (desde la raíz del repo)
mysql -h 127.0.0.1 -P 3306 -u root -proot --default-character-set=utf8mb4 < api/database/schema.sql
mysql -h 127.0.0.1 -P 3306 -u root -proot --default-character-set=utf8mb4 notired < api/database/seed.sql

# 2) Configuración
cd api
cp .env.example .env
# ajustar credenciales si hace falta

# 3) Levantar servidor
php -S 127.0.0.1:8000 -t public public/index.php

# 4) En otra terminal, servir las imágenes subidas (para el sitio en desarrollo)
php -S 127.0.0.1:8001 -t ../media
```

Cada parte tiene su propio `.env`: el API lee solo `api/.env`, el sitio `.env`
de la raíz y el panel `adminpanel/.env`.

El sitio público (Vite) proxya `/api` al puerto 8000 y `/media` al 8001
cuando `VITE_API_BASE`/`VITE_MEDIA_BASE` son relativas. Si en el `.env` del
sitio se configura una URL absoluta como `https://notired.alwaysdata.net/api/v1/`, el
navegador llama directamente a ese dominio.

En producción, si el API está en otro dominio que el sitio/panel:

- añade los orígenes del sitio y del panel a `CORS_ALLOWED_ORIGINS` en
  `api/.env`. Admite orígenes exactos (`https://camiri.mpps.qzz.io`) o
  comodines de subdominio (`https://*.mpps.qzz.io`); se ignoran la barra final
  y los espacios;
- usa `SESSION_SECURE=true` y `SESSION_SAME_SITE=None` para que la cookie de
  sesión viaje entre orígenes;
- configura `MEDIA_URL=https://tu-api.example/media` (URL absoluta) para que
  las imágenes subidas se vean desde el panel y desde el sitio;
- el sitio envía la ciudad en `?ciudad=camiri` (deducida del subdominio; es
  una petición CORS simple, sin preflight); el API también acepta la cabecera
  `X-City` y la resolución por `Host`.

Para comprobar el CORS en producción:

```bash
curl -i -H "Origin: https://camiri.mpps.qzz.io" \
  "https://notired.alwaysdata.net/api/v1/site?ciudad=camiri"
```

La respuesta debe incluir
`Access-Control-Allow-Origin: https://camiri.mpps.qzz.io`.

> **Importante:** los hostings gratuitos tipo InfinityFree/iFastNet añaden
> una verificación JavaScript obligatoria (`aes.js` + cookie `__test`) que
> intercepta todas las URLs antes de llegar al PHP y no se puede desactivar.
> Esa página HTML no lleva cabeceras CORS, así que bloquea las peticiones
> desde otro dominio. Por eso el API de producción está en alwaysdata, que no
> aplica esa verificación.

## Documentación

La API es autodocumentada en texto plano:

```bash
curl http://127.0.0.1:8000/
```

## Pruebas rápidas

```bash
# Documentación
curl http://127.0.0.1:8000/

# Ciudad por Host
curl -H "Host: camiri.localhost" http://127.0.0.1:8000/api/v1/site
curl -H "Host: robore.localhost" http://127.0.0.1:8000/api/v1/site

# Artículos públicos (ciudad + nacionales)
curl -H "Host: camiri.localhost" http://127.0.0.1:8000/api/v1/articles

# Imágenes subidas de una ciudad (requiere sesión de admin)
curl -b cookies.txt "http://127.0.0.1:8000/api/v1/admin/uploads?ciudad_id=1"

# Comentarios de un artículo (GET) y publicación (POST, autoaprobado)
curl -H "Host: camiri.localhost" http://127.0.0.1:8000/api/v1/articles/{slug}/comments
curl -H "Host: camiri.localhost" -X POST \
  -H "Content-Type: application/json" \
  -d '{"autor_nombre":"Lector","contenido":"Buen reportaje"}' \
  http://127.0.0.1:8000/api/v1/articles/{slug}/comments

# Login
curl -i -c cookies.txt -X POST http://127.0.0.1:8000/api/v1/login \
  -H "Content-Type: application/json" \
  -d '{"username":"editor_camiri","password":"cambiar_esto_ya"}'

# Usuario actual
curl -b cookies.txt http://127.0.0.1:8000/api/v1/me
```

## Usuarios seed (solo local)

- `admin` / `cambiar_esto_ya` (rol admin, global)
- `editor_camiri` / `cambiar_esto_ya` (rol editor, Camiri)
- `editor_robore` / `cambiar_esto_ya` (rol editor, Roboré)

## Notas

- La ciudad se resuelve por subdominio (`Host`). En local: `camiri.localhost`, `robore.localhost`, o `localhost` usa `DEFAULT_CITY`.
- `ciudad_id = NULL` significa contenido nacional (visible en todas las ciudades).
- Prioridad de anuncios: `1` = mayor prioridad.
- Slug de artículo: único global.
- Sin framework, sin ORM, sin Composer.
