-- Migra DATOS desde una BD temporal `notired_old` (dump viejo cargado tal cual)
-- hacia la BD nueva `notired` (esquema multi-ciudad).
-- NO modifica esquema. Solo inserta datos mapeados.
--
-- Pasos (manual):
--   mysql -h 127.0.0.1 -P 3306 -u root -proot --default-character-set=utf8mb4 -e "DROP DATABASE IF EXISTS notired_old; CREATE DATABASE notired_old DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
--   mysql -h 127.0.0.1 -P 3306 -u root -proot --default-character-set=utf8mb4 notired_old < /ruta/al/dump_viejo.sql
--   mysql -h 127.0.0.1 -P 3306 -u root -proot --default-character-set=utf8mb4 notired < api/database/migrate_from_notired_old.sql

SET NAMES utf8mb4;
SET time_zone = '+00:00';
START TRANSACTION;

-- 1) Categorías faltantes (por slug)
INSERT INTO notired.categorias (nombre, slug)
SELECT o.nombre, o.slug
FROM notired_old.categorias o
LEFT JOIN notired.categorias n ON n.slug = o.slug
WHERE n.id IS NULL;

-- 2) Usuarios legacy (por username, conserva existentes)
INSERT INTO notired.users (username, password, rol, ciudad_id, activo, created_at, updated_at)
SELECT
  o.username,
  o.password,
  o.rol,
  CASE WHEN o.rol = 'admin' THEN NULL ELSE (SELECT id FROM notired.ciudades WHERE slug = 'camiri' LIMIT 1) END,
  COALESCE(o.activo, 1),
  COALESCE(o.created_at, NOW()),
  COALESCE(o.updated_at, NOW())
FROM notired_old.users o
LEFT JOIN notired.users n ON n.username = o.username
WHERE n.id IS NULL;

-- 3) Artículos (mapeados a Camiri)
-- autor: mapea por username viejo->nuevo; si no existe, NULL
-- categoria: mapea por slug (old.categorias.slug)
-- status: se conserva (borrador/publicado)
-- published_at: fecha (old.fecha) para publicados, NULL para borradores
INSERT INTO notired.articulos (
  id, ciudad_id, titulo, autor_id, contenido, descripcion, categoria_id,
  fuente_url, fuente_tipo, enlace, img, vistas, status, published_at,
  destacado, created_at, updated_at, deleted_at
)
SELECT
  o.id,
  (SELECT id FROM notired.ciudades WHERE slug = 'camiri' LIMIT 1) AS ciudad_id,
  o.titulo,
  (
    SELECT nu.id
    FROM notired_old.users ou
    JOIN notired.users nu ON nu.username = ou.username
    WHERE ou.id = o.autor_id
    LIMIT 1
  ) AS autor_id,
  o.contenido,
  COALESCE(o.descripcion, ''),
  (
    SELECT nc.id
    FROM notired.categorias nc
    LEFT JOIN notired_old.categorias oc ON oc.slug = nc.slug
    WHERE oc.nombre = o.categoria
    LIMIT 1
  ) AS categoria_id,
  NULL AS fuente_url,
  'propia' AS fuente_tipo,
  o.enlace,
  COALESCE(o.img, ''),
  COALESCE(o.vistas, 0),
  o.status,
  CASE WHEN o.status = 'publicado' THEN CONCAT(o.fecha, ' 00:00:00') ELSE NULL END AS published_at,
  COALESCE(o.destacado, 0),
  COALESCE(o.created_at, CONCAT(o.fecha, ' 00:00:00')),
  COALESCE(o.updated_at, CONCAT(o.fecha, ' 00:00:00')),
  o.deleted_at
FROM notired_old.articulos o
ON DUPLICATE KEY UPDATE
  titulo = VALUES(titulo),
  contenido = VALUES(contenido),
  descripcion = VALUES(descripcion),
  img = VALUES(img),
  vistas = VALUES(vistas),
  status = VALUES(status),
  published_at = VALUES(published_at),
  destacado = VALUES(destacado),
  updated_at = VALUES(updated_at),
  deleted_at = VALUES(deleted_at);

-- 4) Anuncios (mapeados a Camiri)
INSERT INTO notired.anuncios (
  id, ciudad_id, titulo, imagen, enlace, ubicacion, descripcion,
  prioridad, activo, fecha_inicio, fecha_fin, impresiones, clics
)
SELECT
  o.id,
  (SELECT id FROM notired.ciudades WHERE slug = 'camiri' LIMIT 1) AS ciudad_id,
  o.titulo,
  COALESCE(o.imagen, ''),
  COALESCE(o.enlace, ''),
  COALESCE(o.ubicacion, 'footer'),
  COALESCE(o.descripcion, ''),
  COALESCE(o.prioridad, 2),
  COALESCE(o.activo, 1),
  o.fecha_inicio,
  o.fecha_fin,
  0,
  0
FROM notired_old.anuncios o
ON DUPLICATE KEY UPDATE
  titulo = VALUES(titulo),
  imagen = VALUES(imagen),
  enlace = VALUES(enlace),
  ubicacion = VALUES(ubicacion),
  descripcion = VALUES(descripcion),
  prioridad = VALUES(prioridad),
  activo = VALUES(activo),
  fecha_inicio = VALUES(fecha_inicio),
  fecha_fin = VALUES(fecha_fin);

-- 5) Comentarios (id viejo era 0 en dump; se regeneran IDs)
INSERT INTO notired.comentarios (
  articulo_id, autor_nombre, contenido, aprobado, email, ip_hash, created_at, deleted_at
)
SELECT
  o.id_art,
  COALESCE(NULLIF(o.autor, ''), 'Anonimo'),
  o.contenido,
  COALESCE(o.aprobado, 0),
  o.email,
  o.ip_hash,
  COALESCE(o.created_at, NOW()),
  o.deleted_at
FROM notired_old.comentarios o
WHERE EXISTS (SELECT 1 FROM notired.articulos a WHERE a.id = o.id_art);

COMMIT;

-- Verificación sugerida:
-- SELECT COUNT(*) AS articulos FROM notired.articulos;
-- SELECT COUNT(*) AS anuncios  FROM notired.anuncios;
-- SELECT COUNT(*) AS comentarios FROM notired.comentarios;
-- SELECT id,enlace,ciudad_id,categoria_id,status,published_at FROM notired.articulos ORDER BY id;
