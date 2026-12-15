# Panel de administración

Panel de NotiRed construido con Preact 10, Vite 6, Tailwind CSS 4 y
`react-markdown`. Consume la API configurada en su propio `adminpanel/.env`
(puede estar en el mismo origen o en otro dominio, como
`https://notired.alwaysdata.net/api/v1/`).

## Desarrollo

Tres procesos:

```bash
# 1) API (desde api/)
cd api
php -S 127.0.0.1:8000 -t public public/index.php

# 2) medios (desde la raíz del repo)
php -S 127.0.0.1:8001 -t media

# 3) panel
cd adminpanel
pnpm install
pnpm dev
```

Abrir <http://localhost:5174>. Si `VITE_API_BASE` es relativa (`/api/v1`),
Vite hace proxy de `/api` al puerto 8000 y de `/media` al 8001. Si es absoluta,
el navegador llama directamente al dominio configurado.

La API necesita la extensión GD de PHP con soporte WebP para convertir las
imágenes subidas. Si el servidor no la tiene, solo se aceptan archivos WebP ya
convertidos y JPG/PNG devuelven un error explicativo.

Usuarios de prueba locales:

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin` | `cambiar_esto_ya` | admin global |
| `editor_camiri` | `cambiar_esto_ya` | editor de Camiri |
| `editor_robore` | `cambiar_esto_ya` | editor de Roboré |

## Variables de entorno

El panel lee su propio `adminpanel/.env` (no el `.env` de la raíz ni
`api/.env`). Copia `adminpanel/.env.example` a `adminpanel/.env`:

```ini
VITE_API_BASE=https://notired.alwaysdata.net/api/v1/
VITE_MEDIA_BASE=https://notired.alwaysdata.net/media
VITE_SITE_URL=https://camiri.mpps.qzz.io/
```

- `VITE_API_BASE`: base de la API. Absoluta si está en otro dominio; relativa
  (`/api/v1`) si se usa el proxy del mismo origen.
- `VITE_MEDIA_BASE`: base pública de las imágenes subidas. Si el API está en
  otro dominio debe ser absoluta para que las miniaturas y las imágenes
  insertadas carguen.
- `VITE_SITE_URL`: sitio público para el enlace «Ver sitio». Si se deja vacío
  se usa el origen actual.

## Build

```bash
pnpm build
```

Genera `dist/`. El panel usa un router por hash (`#/articulos`), así que se
puede servir desde un subdirectorio sin reglas de rewrite.

Antes de compilar para producción, ajusta `VITE_API_BASE`, `VITE_MEDIA_BASE` y
`VITE_SITE_URL` en `adminpanel/.env`. Las imágenes insertadas en los artículos
se guardan con la URL absoluta de `VITE_MEDIA_BASE`/`MEDIA_URL`
(`https://notired.alwaysdata.net/media/…`).

## Producción

Servir `dist/` (habitualmente en `/panel/`). El panel puede llamar
directamente al API de otro dominio (`VITE_API_BASE` absoluta):

- en el API, añade el origen del panel a `CORS_ALLOWED_ORIGINS`;
- usa `SESSION_SECURE=true` y `SESSION_SAME_SITE=None` para que la cookie de
  sesión viaje entre orígenes;
- configura `MEDIA_URL` con la URL pública absoluta de las imágenes.

La alternativa de mismo origen es poner un reverse proxy para `/api/*` y
`/media/*` y dejar `VITE_API_BASE=/api/v1`.

## Rutas del panel

```text
#/                     Resumen
#/articulos            Listado (filtros en la query: q, status, categoria, ciudad_id, scope, page)
#/articulos/nuevo      Crear artículo
#/articulos/:id        Editar artículo
#/anuncios             Listado (location, active, page)
#/anuncios/nuevo       Crear anuncio
#/anuncios/:id         Editar anuncio
#/categorias           Categorías (solo admin)
#/ciudades             Ciudades (solo admin)
#/usuarios             Usuarios (solo admin)
```

## Reglas de rol

- **Admin** (`ciudad_id = null`): ve todas las ciudades, puede crear contenido
  nacional y gestionar categorías, ciudades y usuarios.
- **Editor**: solo gestiona artículos y anuncios de su ciudad. Los artículos
  nacionales aparecen en el listado como “Solo lectura”.
- El editor no envía `ciudad_id`: la API usa su ciudad.
- El admin envía `ciudad_id: null` para contenido nacional o el ID de la ciudad.

## Detalles de la API que el panel respeta

- Un artículo nuevo siempre nace en `borrador`. Para publicarlo al crearlo se
  hace `POST` y después `PATCH { status: "publicado" }`.
- Para publicar se necesita `fuente_url` o `fuente_tipo = "propia"`.
- Los enlaces de anuncios deben ser URLs absolutas.
- Las categorías y ciudades usan `slug` único.
- Los usuarios y las ciudades no se borran: se desactivan.
- Un usuario `editor` debe tener ciudad; un `admin` se guarda con ciudad nula.
- El admin no puede desactivarse ni cambiarse el rol a sí mismo desde la UI.

## Imágenes

`POST /api/v1/admin/uploads` con el campo `file`:

- máximo 8 MB;
- JPG, PNG, WebP o GIF;
- el servidor convierte a WebP;
- el admin elige ciudad o nacional; el editor sube siempre a su ciudad;
- se guarda `data.path` (con `MEDIA_URL` absoluta será
  `https://notired.alwaysdata.net/media/ciudad/archivo.webp`) y se previsualiza con
  `data.url`.

`GET /api/v1/admin/uploads?ciudad_id=…` devuelve las imágenes ya subidas de esa
ciudad (máximo 200, las más recientes primero). El editor no necesita enviar
`ciudad_id`: la API usa la suya. Para contenido nacional se omite y se usa la
carpeta `media/nacional/`.

En el formulario de artículo, la galería «Imágenes del artículo» permite subir
varias imágenes y:

- insertarlas en el Markdown en la posición del cursor;
- copiar su URL completa (`https://…/media/…`);
- reutilizar las que ya existen en la ciudad.

La URL insertada es absoluta para que el artículo se vea igual en cualquier
subdominio y fuera del panel.

## Fuera de alcance

- Métricas de anuncios: la API no devuelve impresiones ni clics en admin.
- Restauración de artículos borrados.
- Autosave.

## Pruebas

Ver [`tests/manual.md`](tests/manual.md).
