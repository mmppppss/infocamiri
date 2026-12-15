<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Core\Database;
use PDO;

final class ArticleRepository
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::connection();
    }

    /**
     * @return array{items:list<array<string,mixed>>,total:int}
     */
    public function listPublic(int $cityId, int $page, int $perPage, ?string $q, ?string $categoriaSlug, ?bool $destacado, string $scope): array
    {
        $where = ['a.status = :status', 'a.deleted_at IS NULL'];
        $params = ['status' => 'publicado'];

        if ($scope === 'local') {
            $where[] = 'a.ciudad_id = :city_id';
            $params['city_id'] = $cityId;
        } elseif ($scope === 'nacional') {
            $where[] = 'a.ciudad_id IS NULL';
        } else {
            $where[] = '(a.ciudad_id = :city_id OR a.ciudad_id IS NULL)';
            $params['city_id'] = $cityId;
        }

        if ($q !== null && $q !== '') {
            $where[] = '(a.titulo LIKE :q OR a.descripcion LIKE :q2)';
            $params['q'] = '%' . $q . '%';
            $params['q2'] = '%' . $q . '%';
        }

        if ($categoriaSlug !== null && $categoriaSlug !== '') {
            $where[] = 'c.slug = :categoria_slug';
            $params['categoria_slug'] = $categoriaSlug;
        }

        if ($destacado !== null) {
            $where[] = 'a.destacado = :destacado';
            $params['destacado'] = $destacado ? 1 : 0;
        }

        $whereSql = implode(' AND ', $where);

        $countSql = 'SELECT COUNT(*)
                     FROM articulos a
                     LEFT JOIN categorias c ON c.id = a.categoria_id
                     WHERE ' . $whereSql;
        $countStmt = $this->db->prepare($countSql);
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $offset = ($page - 1) * $perPage;
        $sql = 'SELECT a.id, a.titulo, a.enlace, a.descripcion, a.img, a.vistas, a.destacado,
                       a.fuente_url, a.fuente_tipo, a.published_at, a.created_at,
                       a.ciudad_id, ci.slug AS ciudad_slug, ci.nombre AS ciudad_nombre,
                       a.categoria_id, c.nombre AS categoria_nombre, c.slug AS categoria_slug,
                       u.username AS autor
                FROM articulos a
                LEFT JOIN ciudades ci ON ci.id = a.ciudad_id
                LEFT JOIN categorias c ON c.id = a.categoria_id
                LEFT JOIN users u ON u.id = a.autor_id
                WHERE ' . $whereSql . '
                ORDER BY a.published_at DESC, a.id DESC
                LIMIT :limit OFFSET :offset';
        $stmt = $this->db->prepare($sql);
        foreach ($params as $key => $value) {
            $stmt->bindValue(':' . $key, $value);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        return ['items' => $stmt->fetchAll(), 'total' => $total];
    }

    /** @return array<string, mixed>|null */
    public function findPublicBySlug(string $slug, int $cityId): ?array
    {
        $sql = 'SELECT a.id, a.titulo, a.enlace, a.descripcion, a.contenido, a.img, a.vistas, a.destacado,
                       a.fuente_url, a.fuente_tipo, a.published_at, a.created_at, a.updated_at,
                       a.ciudad_id, ci.slug AS ciudad_slug, ci.nombre AS ciudad_nombre,
                       a.categoria_id, c.nombre AS categoria_nombre, c.slug AS categoria_slug,
                       u.username AS autor
                FROM articulos a
                LEFT JOIN ciudades ci ON ci.id = a.ciudad_id
                LEFT JOIN categorias c ON c.id = a.categoria_id
                LEFT JOIN users u ON u.id = a.autor_id
                WHERE a.enlace = :slug
                  AND a.status = "publicado"
                  AND a.deleted_at IS NULL
                  AND (a.ciudad_id = :city_id OR a.ciudad_id IS NULL)
                LIMIT 1';
        $stmt = $this->db->prepare($sql);
        $stmt->execute(['slug' => $slug, 'city_id' => $cityId]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** @return array<string, mixed>|null */
    public function findById(int $id): ?array
    {
        $sql = 'SELECT a.*, ci.slug AS ciudad_slug, ci.nombre AS ciudad_nombre,
                       c.nombre AS categoria_nombre, c.slug AS categoria_slug,
                       u.username AS autor
                FROM articulos a
                LEFT JOIN ciudades ci ON ci.id = a.ciudad_id
                LEFT JOIN categorias c ON c.id = a.categoria_id
                LEFT JOIN users u ON u.id = a.autor_id
                WHERE a.id = :id
                LIMIT 1';
        $stmt = $this->db->prepare($sql);
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /**
     * @return array{items:list<array<string,mixed>>,total:int}
     */
    public function listAdmin(?int $cityId, bool $isAdmin, int $page, int $perPage, ?string $q, ?string $status, ?string $categoriaSlug, ?string $scope, ?int $filterCityId): array
    {
        $where = ['a.deleted_at IS NULL'];
        $params = [];

        if (!$isAdmin) {
            // Editor: only own city + national visible (read)
            $where[] = '(a.ciudad_id = :city_id OR a.ciudad_id IS NULL)';
            $params['city_id'] = $cityId;
        } else {
            if ($filterCityId !== null) {
                $where[] = 'a.ciudad_id = :filter_city_id';
                $params['filter_city_id'] = $filterCityId;
            }
            if ($scope === 'nacional') {
                $where[] = 'a.ciudad_id IS NULL';
            } elseif ($scope === 'local') {
                $where[] = 'a.ciudad_id IS NOT NULL';
            }
        }

        if ($q !== null && $q !== '') {
            $where[] = '(a.titulo LIKE :q OR a.descripcion LIKE :q2)';
            $params['q'] = '%' . $q . '%';
            $params['q2'] = '%' . $q . '%';
        }
        if ($status !== null && $status !== '') {
            $where[] = 'a.status = :status';
            $params['status'] = $status;
        }
        if ($categoriaSlug !== null && $categoriaSlug !== '') {
            $where[] = 'c.slug = :categoria_slug';
            $params['categoria_slug'] = $categoriaSlug;
        }

        $whereSql = implode(' AND ', $where);
        $countStmt = $this->db->prepare('SELECT COUNT(*) FROM articulos a LEFT JOIN categorias c ON c.id = a.categoria_id WHERE ' . $whereSql);
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $offset = ($page - 1) * $perPage;
        $sql = 'SELECT a.id, a.titulo, a.enlace, a.descripcion, a.img, a.vistas, a.destacado,
                       a.status, a.fuente_url, a.fuente_tipo, a.published_at, a.created_at, a.updated_at, a.deleted_at,
                       a.ciudad_id, ci.slug AS ciudad_slug, ci.nombre AS ciudad_nombre,
                       a.categoria_id, c.nombre AS categoria_nombre, c.slug AS categoria_slug,
                       a.autor_id, u.username AS autor
                FROM articulos a
                LEFT JOIN ciudades ci ON ci.id = a.ciudad_id
                LEFT JOIN categorias c ON c.id = a.categoria_id
                LEFT JOIN users u ON u.id = a.autor_id
                WHERE ' . $whereSql . '
                ORDER BY a.updated_at DESC, a.id DESC
                LIMIT :limit OFFSET :offset';
        $stmt = $this->db->prepare($sql);
        foreach ($params as $key => $value) {
            $stmt->bindValue(':' . $key, $value);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        return ['items' => $stmt->fetchAll(), 'total' => $total];
    }

    /** @param array<string, mixed> $data */
    public function create(array $data): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO articulos
                (ciudad_id, titulo, autor_id, contenido, descripcion, categoria_id, fuente_url, fuente_tipo, enlace, img, status, destacado, published_at)
             VALUES
                (:ciudad_id, :titulo, :autor_id, :contenido, :descripcion, :categoria_id, :fuente_url, :fuente_tipo, :enlace, :img, :status, :destacado, :published_at)'
        );
        $stmt->execute([
            'ciudad_id' => $data['ciudad_id'],
            'titulo' => $data['titulo'],
            'autor_id' => $data['autor_id'],
            'contenido' => $data['contenido'],
            'descripcion' => $data['descripcion'] ?? '',
            'categoria_id' => $data['categoria_id'],
            'fuente_url' => $data['fuente_url'] ?? null,
            'fuente_tipo' => $data['fuente_tipo'] ?? 'propia',
            'enlace' => $data['enlace'],
            'img' => $data['img'] ?? '',
            'status' => $data['status'] ?? 'borrador',
            'destacado' => (int) ($data['destacado'] ?? 0),
            'published_at' => $data['published_at'] ?? null,
        ]);
        return (int) $this->db->lastInsertId();
    }

    /** @param array<string, mixed> $data */
    public function update(int $id, array $data): void
    {
        $fields = [];
        $params = ['id' => $id];
        $map = ['ciudad_id', 'titulo', 'contenido', 'descripcion', 'categoria_id', 'fuente_url', 'fuente_tipo', 'enlace', 'img', 'status', 'destacado', 'published_at'];
        foreach ($map as $field) {
            if (array_key_exists($field, $data)) {
                $fields[] = $field . ' = :' . $field;
                $value = $data[$field];
                if (in_array($field, ['ciudad_id', 'categoria_id', 'destacado'], true) && $value !== null) {
                    $value = (int) $value;
                }
                $params[$field] = $value;
            }
        }
        if ($fields === []) {
            return;
        }
        $stmt = $this->db->prepare('UPDATE articulos SET ' . implode(', ', $fields) . ' WHERE id = :id');
        $stmt->execute($params);
    }

    public function softDelete(int $id): void
    {
        $stmt = $this->db->prepare('UPDATE articulos SET deleted_at = NOW(), status = "archivado" WHERE id = :id AND deleted_at IS NULL');
        $stmt->execute(['id' => $id]);
    }

    public function slugExists(string $slug, ?int $excludeId = null): bool
    {
        if ($excludeId !== null) {
            $stmt = $this->db->prepare('SELECT 1 FROM articulos WHERE enlace = :slug AND id != :id LIMIT 1');
            $stmt->execute(['slug' => $slug, 'id' => $excludeId]);
        } else {
            $stmt = $this->db->prepare('SELECT 1 FROM articulos WHERE enlace = :slug LIMIT 1');
            $stmt->execute(['slug' => $slug]);
        }
        return $stmt->fetchColumn() !== false;
    }

    public function incrementViews(int $id): void
    {
        $stmt = $this->db->prepare('UPDATE articulos SET vistas = vistas + 1 WHERE id = :id');
        $stmt->execute(['id' => $id]);
    }
}
