-- ============================================================================
-- db/schema.sql — NotiRed
-- Multi-ciudad: ciudad_id NULL = nacional (sale en todas)
-- Roles: admin = superadmin (ve todo), editor = solo su ciudad
-- Categorías: globales para todas las ciudades
-- Uso: docker exec -i mysql_notired mysql -u root -proot notired < db/schema.sql
-- ============================================================================

SET NAMES utf8mb4;
SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET time_zone = "+00:00";

CREATE DATABASE IF NOT EXISTS `notired` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `notired`;

-- 1. CIUDADES

CREATE TABLE `ciudades` (
  `id`              INT NOT NULL AUTO_INCREMENT,
  `slug`            VARCHAR(60) NOT NULL COMMENT 'Ej: robore, puertosuarez. Se usa en subdominio',
  `nombre`          VARCHAR(100) NOT NULL COMMENT 'Ej: Roboré',
  `color_primary`   VARCHAR(7) NOT NULL DEFAULT '#1a5a1a',
  `color_secondary` VARCHAR(7) NOT NULL DEFAULT '#8aff8a',
  `logo_url`        VARCHAR(255) DEFAULT '',
  `whatsapp`        VARCHAR(20) DEFAULT '' COMMENT 'WhatsApp para mandar noticias de esa ciudad',
  `activo`          TINYINT(1) NOT NULL DEFAULT 1,
  `created_at`      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ciudades_slug` (`slug`),
  KEY `idx_ciudades_activo` (`activo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. USERS
-- admin: ciudad_id = NULL, ve todo, superadmin
-- editor: ciudad_id = NOT NULL, ve solo su ciudad + nacionales

CREATE TABLE `users` (
  `id`         INT NOT NULL AUTO_INCREMENT,
  `username`   VARCHAR(50) NOT NULL,
  `password`   VARCHAR(255) NOT NULL COMMENT 'Hash bcrypt',
  `rol`        ENUM('admin','editor') NOT NULL DEFAULT 'editor',
  `ciudad_id`  INT DEFAULT NULL COMMENT 'NULL si admin, id de ciudad si editor',
  `activo`     TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_username` (`username`),
  KEY `idx_users_ciudad` (`ciudad_id`, `rol`),
  CONSTRAINT `fk_users_ciudad` FOREIGN KEY (`ciudad_id`) REFERENCES `ciudades` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. CATEGORIAS - GLOBALES

CREATE TABLE `categorias` (
  `id`     SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nombre` VARCHAR(60) NOT NULL,
  `slug`   VARCHAR(60) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_categorias_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. ARTICULOS
-- ciudad_id NULL = nacional, sale en todas las ciudades

CREATE TABLE `articulos` (
  `id`            INT NOT NULL AUTO_INCREMENT,
  `ciudad_id`     INT DEFAULT NULL COMMENT 'NULL = nacional',
  `titulo`        VARCHAR(200) NOT NULL,
  `autor_id`      INT DEFAULT NULL,
  `contenido`     MEDIUMTEXT NOT NULL,
  `descripcion`   VARCHAR(300) NOT NULL DEFAULT '',
  `categoria_id`  SMALLINT UNSIGNED DEFAULT NULL,
  `fuente_url`    VARCHAR(500) DEFAULT NULL COMMENT 'Link de verificación: Alcaldía, FB, radio',
  `fuente_tipo`   ENUM('alcaldia','facebook','radio','whatsapp','agente_ia','propia') DEFAULT 'propia',
  `enlace`        VARCHAR(100) NOT NULL COMMENT 'Slug único para URL',
  `img`           VARCHAR(200) NOT NULL DEFAULT '',
  `vistas`        INT NOT NULL DEFAULT 0,
  `status`        ENUM('borrador','pendiente','publicado','rechazado','archivado') NOT NULL DEFAULT 'borrador',
  `destacado`     TINYINT(1) NOT NULL DEFAULT 0,
  `created_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at`    DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_articulos_enlace` (`enlace`),
  KEY `idx_art_autor` (`autor_id`),
  KEY `idx_art_categoria` (`categoria_id`),
  -- Listado público: por ciudad + status + fecha
  KEY `idx_art_listado` (`ciudad_id`, `status`, `deleted_at`, `created_at`),
  -- Listado panel editor: pendientes por ciudad
  KEY `idx_art_moderacion` (`ciudad_id`, `status`, `created_at`),
  FULLTEXT KEY `ft_articulos` (`titulo`, `descripcion`, `contenido`),
  CONSTRAINT `fk_art_autor` FOREIGN KEY (`autor_id`) REFERENCES `users` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_art_ciudad` FOREIGN KEY (`ciudad_id`) REFERENCES `ciudades` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_art_categoria` FOREIGN KEY (`categoria_id`) REFERENCES `categorias` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. COMENTARIOS
-- Cuelga de articulos, por lo tanto hereda la ciudad del artículo

CREATE TABLE `comentarios` (
  `id`           INT NOT NULL AUTO_INCREMENT,
  `articulo_id`  INT NOT NULL,
  `autor_nombre` VARCHAR(50) NOT NULL DEFAULT 'Anonimo',
  `contenido`    TEXT NOT NULL,
  `aprobado`     TINYINT(1) NOT NULL DEFAULT 1,
  `email`        VARCHAR(190) DEFAULT NULL,
  `ip_hash`      CHAR(64) DEFAULT NULL,
  `created_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `deleted_at`   DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_com_art` (`articulo_id`, `aprobado`, `created_at`),
  CONSTRAINT `fk_com_articulo` FOREIGN KEY (`articulo_id`) REFERENCES `articulos` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. ANUNCIOS
-- ciudad_id NULL = nacional, sale en todas las ciudades
-- ubicacion = sidebar, top, entre_noticias, etc.

CREATE TABLE `anuncios` (
  `id`           INT NOT NULL AUTO_INCREMENT,
  `ciudad_id`    INT DEFAULT NULL COMMENT 'NULL = nacional',
  `titulo`       VARCHAR(200) NOT NULL,
  `imagen`       VARCHAR(255) NOT NULL DEFAULT '',
  `enlace`       VARCHAR(500) NOT NULL DEFAULT '',
  `ubicacion`    VARCHAR(60) NOT NULL COMMENT 'sidebar, top, entre_noticias',
  `descripcion`  VARCHAR(500) NOT NULL DEFAULT '',
  `prioridad`    TINYINT NOT NULL DEFAULT 2 COMMENT 'Mayor número = más arriba',
  `activo`       TINYINT(1) NOT NULL DEFAULT 1,
  `fecha_inicio` DATE DEFAULT NULL,
  `fecha_fin`    DATE DEFAULT NULL COMMENT 'NULL = sin caducidad',
  `impresiones`  INT NOT NULL DEFAULT 0,
  `clics`        INT NOT NULL DEFAULT 0,
  `created_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ad_serving` (`ciudad_id`, `activo`, `ubicacion`, `prioridad`, `fecha_fin`),
  CONSTRAINT `fk_ad_ciudad` FOREIGN KEY (`ciudad_id`) REFERENCES `ciudades` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


