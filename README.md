# NotiRed

Sitio público **multi-ciudad** de noticias locales: una sola plantilla React
que cambia de colores, logo y nombre según el subdominio (`camiri.*`,
`robore.*`, `puertosuarez.*`, `san-matias.*`). El contenido, las categorías,
los anuncios y los comentarios salen del API v1. El sitio se publica como
assets estáticos en Cloudflare Workers; el shell PHP (`api/site.php`) queda
para el despliegue alternativo en Apache.

- **Sitio público:** React 19 + Vite 7 (carpeta `src/`)
- **Panel de administración:** Preact + Vite + Tailwind (carpeta `adminpanel/`)
- **API:** PHP 8.2 sin framework (carpeta `api/`)
- **Base de datos:** MariaDB / MySQL

---

## 🚀 Características

- 🌐 Multi-ciudad por subdominio: nombre, título, logo y paleta por ciudad.
- 🎨 Plantilla única: cambian los colores y la marca, no la estructura.
- 📰 Artículos en Markdown, categorías, búsqueda y anuncios por ubicación.
- 💬 Comentarios públicos autoaprobados y visibles al instante.
- 🔎 SEO: `api/site.php` genera `<title>`, Open Graph, Twitter Card, JSON-LD,
  canonical, 404 real y `sitemap.xml` por ciudad en el despliegue Apache. En el
  Worker se sirven las metas base de `site.config.json`.
- 🖼️ Imágenes subidas convertidas a WebP y servidas desde `/media`.
- 📱 Diseño responsive con panel lateral fijo en pantallas grandes.

---

## 📁 Estructura

```
.
├── api/
│   ├── public/index.php      Punto de entrada del API (/api/v1)
│   ├── site.php              Shell SEO del sitio público (portada y artículo)
│   ├── sitemap.php           sitemap.xml por Host
│   ├── routes.php            Definición de rutas v1
│   ├── src/                  Core, controllers, services y repositories
│   ├── config/site.php       Lector de site.config.json
│   ├── database/             Schema, seed e importación
│   └── storage/              Rate limiting (no accesible por URL)
├── adminpanel/               Panel Preact, se publica en /panel/
├── src/                      Sitio público React
│   ├── api.js                Cliente de /api/v1 y normalización
│   └── components/           Menú, panel, tarjetas, artículo, comentarios…
├── public/brand/             Logo, favicon e imagen OG de la plantilla
├── media/                    Imágenes subidas (runtime, no versionado)
├── site.config.json          Identidad global de reserva y plantillas SEO
└── .htaccess                 Rewrites, caché, compresión y cabeceras
```

---

## 🛠️ Puesta en marcha

### 1. API y base de datos

```bash
mysql -h 127.0.0.1 -P 3306 -u root -proot --default-character-set=utf8mb4 \
  < api/database/schema.sql
mysql -h 127.0.0.1 -P 3306 -u root -proot --default-character-set=utf8mb4 notired \
  < api/database/seed.sql

cd api
cp .env.example .env
# Ajusta DB_*, APP_URL, BASE_DOMAIN y COMMENT_HASH_SECRET

php -S 127.0.0.1:8000 -t public public/index.php
```

En otra terminal, para servir las imágenes subidas en desarrollo:

```bash
php -S 127.0.0.1:8001 -t media
```

### 2. Variables de entorno: un `.env` por parte

Cada parte lee su propio archivo:

| Parte | Archivo | Ejemplo |
|---|---|---|
| Sitio público | `.env` (raíz) | `.env.example` |
| Panel | `adminpanel/.env` | `adminpanel/.env.example` |
| API | `api/.env` | `api/.env.example` |

**Sitio público** (`cp .env.example .env`):

```ini
VITE_API_BASE=https://notired.alwaysdata.net/api/v1/
VITE_MEDIA_BASE=https://notired.alwaysdata.net/media
VITE_SITE_URL=https://camiri.mpps.qzz.io/
VITE_BASE_DOMAIN=mpps.qzz.io
VITE_DEFAULT_CITY=camiri
```

- `VITE_API_BASE`: URL base de la API v1 (acepta barra final). Si es absoluta,
  el navegador llama directamente a ese dominio; si es relativa (`/api/v1`),
  usa el proxy de Vite o un reverse proxy del mismo origen.
- `VITE_MEDIA_BASE`: base pública de las imágenes subidas. Si el API está en
  otro dominio debe ser absoluta (`https://notired.alwaysdata.net/media`).
- `VITE_BASE_DOMAIN` y `VITE_DEFAULT_CITY`: se usan para deducir la ciudad del
  subdominio y enviarla al API en `?ciudad=` cuando el API está en otro
  dominio (los GET son CORS simples, sin preflight).

**Panel** (`cp adminpanel/.env.example adminpanel/.env`):

```ini
VITE_API_BASE=https://notired.alwaysdata.net/api/v1/
VITE_MEDIA_BASE=https://notired.alwaysdata.net/media
VITE_SITE_URL=https://camiri.mpps.qzz.io/
```

**API** (`cp api/.env.example api/.env`): base de datos, sesión, CORS y
medios. Ver [`api/README.md`](api/README.md). El API solo lee `api/.env`.
En producción, si el API está en otro dominio, `CORS_ALLOWED_ORIGINS` debe
incluir el origen del sitio/panel (o un comodín como
`https://*.mpps.qzz.io`), `MEDIA_URL` debe ser absoluta y la sesión del panel
necesita `SESSION_SECURE=true` y `SESSION_SAME_SITE=None`.

> **Hosting:** el API se migró de InfinityFree a alwaysdata porque los planes
> gratuitos de InfinityFree/iFastNet bloquean con una verificación JavaScript
> (`aes.js`) las peticiones AJAX desde otro dominio antes de que lleguen al
> PHP. alwaysdata no aplica esa verificación.

### 3. Sitio público

```bash
pnpm install
pnpm dev      # http://localhost:5173
pnpm build    # genera dist/
pnpm lint
```

Con `VITE_API_BASE` relativa, Vite proxya `/api` a `http://127.0.0.1:8000`
(sin cambiar el `Host`, para que el API resuelva la ciudad) y `/media` a
`http://127.0.0.1:8001`.

### 4. Panel de administración

```bash
cd adminpanel
pnpm install
pnpm dev      # http://localhost:5174
pnpm build    # genera dist/, se publica en /panel/
```

El panel lee su propio `adminpanel/.env` (no el `.env` de la raíz).

---

## 🏙️ Ciudades y marca

La ciudad active se resuelve en el servidor a partir del `Host`:

- `camiri.*` → Camiri
- `robore.*` → Roboré
- `puertosuarez.*` → Puerto Suárez
- `san-matias.*` → San Matías
- `localhost` o el dominio base → `DEFAULT_CITY` (por defecto `camiri`)

Cada ciudad guarda en la tabla `ciudades` su `nombre`, `color_primary`,
`color_secondary`, `logo_url` y `whatsapp`. Con eso:

- `GET /api/v1/site` devuelve la ciudad al frontend.
- `SiteProvider` aplica el tema (variables CSS), el logo y el título.
- `api/site.php` genera las metas SEO y el JSON-LD con esos mismos datos.

`site.config.json` es la identidad **global de reserva**: marca (`NotiRed`),
plantillas de título/descripción con `{nombre}`, favicon, imagen OG, redes,
idioma y keywords. Los recursos de plantilla viven en `public/brand/` y se
sirven como `/brand/…`; `media/` queda solo para subidas.

> En producción configura los subdominios en el DNS y el hosting apuntando al
> mismo directorio. El shell usa el `Host` de la petición para canonicals, OG
> y sitemap, así que no hay URLs fijas por ciudad en el código.

---

## 🔌 API v1

Todas las rutas públicas y privadas cuelgan de `/api/v1/`. La ciudad se
resuelve por `Host`; el contenido con `ciudad_id = NULL` es nacional y se ve
en todas.

### Público

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/v1/site` | Ciudad resuelta (nombre, colores, logo) |
| `GET` | `/api/v1/health` | Estado del servicio |
| `GET` | `/api/v1/articles` | Artículos publicados (`page`, `per_page`, `q`, `categoria`, `destacado`, `scope`) |
| `GET` | `/api/v1/articles/{slug}` | Detalle de artículo publicado |
| `GET` | `/api/v1/articles/{slug}/comments` | Comentarios visibles del artículo |
| `POST` | `/api/v1/articles/{slug}/comments` | Publicar comentario (`autor_nombre`, `contenido`; autoaprobado) |
| `GET` | `/api/v1/categories` | Categorías con conteo en la ciudad |
| `GET` | `/api/v1/ads` | Anuncios activos (`location`) |
| `GET` | `/api/v1/ads/random` | Un anuncio aleatorio activo (`location`) |

### Requiere sesión

| Método | Ruta | Rol |
|---|---|---|
| `POST` | `/api/v1/login` · `/logout` | — |
| `GET` | `/api/v1/me` | autenticado |
| `GET/POST` | `/api/v1/admin/articles` | autenticado (scoped por ciudad/rol) |
| `GET/PATCH/DELETE` | `/api/v1/admin/articles/{id}` | autenticado |
| `GET` | `/api/v1/admin/categories` | autenticado |
| `POST/PATCH/DELETE` | `/api/v1/admin/categories[/{id}]` | admin |
| `GET/POST/PATCH/DELETE` | `/api/v1/admin/ads[/{id}]` | autenticado |
| `GET/POST/PATCH` | `/api/v1/admin/cities[/{id}]` | admin |
| `GET/POST/PATCH` | `/api/v1/admin/users[/{id}]` | admin |
| `GET/POST` | `/api/v1/admin/uploads` | autenticado (scoped por ciudad) |

La autenticación es por cookie de sesión `HttpOnly` y `SameSite` configurable
(`Lax` por defecto; `None` + `SESSION_SECURE=true` si el panel está en otro
dominio que el API). El login tiene límite de intentos. La documentación viva
está en `GET /api/v1/docs`.

Si el API está en otro dominio, el sitio envía la ciudad en la query
`?ciudad=camiri` (deducida del subdominio). El API también acepta la cabecera
`X-City` y, si no se indica nada, resuelve la ciudad por `Host` como siempre.
La cabecera del sitio muestra la ciudad detectada y, si falla el API, aparece
un aviso con la ciudad detectada, la URL del API y el error.

---

## 🔐 Seguridad y datos

- **Escritura autenticada** en todos los endpoints del panel.
- **Comentarios**: se guardan con hash de IP (nunca la IP en claro) y límite de
  frecuencia. Por ahora se autoaprueban y se muestran al instante; no hay
  pantalla de moderación.
- **Subidas**: MIME real por contenido, límite de 8 MB, `getimagesize()` y
  conversión a WebP (requiere la extensión GD de PHP).
- **Borrado lógico** de artículos con `deleted_at`.
- `api/storage/`, `.env` y el código PHP no se sirven por URL; `.htaccess`
  bloquea archivos sensibles y listados de directorio.
- `site.php` solo sirve estáticos con extensiones conocidas y nunca rutas
  fuera del proyecto.

### Base de datos

`api/database/schema.sql` crea la base desde cero y `api/database/seed.sql`
carga las ciudades y usuarios de prueba. Los scripts
`api/database/migrate_from_notired_old.sql` e
`api/database/import_old_infocamiri_data.sql` documentan la importación de
los datos antiguos.

---

## ☁️ Despliegue del sitio (Cloudflare Workers)

El sitio público se publica como un Worker con static assets. La
configuración está en `wrangler.jsonc`:

```jsonc
{
  "name": "wild-river-e969",
  "compatibility_date": "2026-12-15",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application"
  }
}
```

`not_found_handling` sirve `index.html` en las rutas del cliente (por ejemplo
`/articulo/mi-nota`), así que no hace falta un `_redirects` comodín.

```bash
# Primera vez
npx wrangler login

# Compilar y publicar
pnpm build
npx wrangler deploy
```

Los dominios de cada ciudad se añaden en **Workers & Pages → wild-river-e969
→ Settings → Domains & Routes**. Cloudflare no admite comodines en los
*Custom Domains* de Workers ni de Pages: hay que añadir cada subdominio
(`camiri`, `robore`, etc.) individualmente. Para un comodín real
(`*.mpps.qzz.io`) habría que configurar un Worker con Routes.

El API sigue en su propio hosting (por ejemplo alwaysdata); el `.env` de la
raíz solo cambia `VITE_API_BASE` y `VITE_MEDIA_BASE` a las URLs del API.

## 🌍 Despliegue alternativo (Apache)

1. Configura los tres `.env`:
   - `.env` raíz con `VITE_API_BASE`, `VITE_MEDIA_BASE`, `VITE_BASE_DOMAIN`
     y `VITE_DEFAULT_CITY` del sitio;
   - `adminpanel/.env` con `VITE_API_BASE`, `VITE_MEDIA_BASE` y
     `VITE_SITE_URL` del panel;
   - `api/.env` con los datos del servidor y, si el API está en otro dominio,
     `CORS_ALLOWED_ORIGINS` con los orígenes del sitio/panel (o
     `https://*.tu-dominio`), `MEDIA_URL` absoluta, `SESSION_SECURE=true` y
     `SESSION_SAME_SITE=None`.
2. `pnpm build` en la raíz y `pnpm build` en `adminpanel/`; copia
   `adminpanel/dist/` a `/panel/`.
3. Sube `api/` con su `api/.env` de producción (`APP_ENV=production`,
   `APP_URL`, `BASE_DOMAIN`, credenciales y `COMMENT_HASH_SECRET`).
4. El `.htaccess` de la raíz envía `/api/v1/…` al front controller, deja pasar
   `/panel/`, los estáticos reales y manda el resto a `api/site.php`.
5. Verifica `https://camiri.tu-dominio/`, un artículo, `/sitemap.xml` y
   `/robots.txt`, y repite para cada subdominio.

---

## 📄 Licencia

Contenido bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
