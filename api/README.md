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
```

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
