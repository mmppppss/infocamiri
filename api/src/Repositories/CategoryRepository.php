<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Core\Database;
use PDO;

final class CategoryRepository
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::connection();
    }

    /** @return list<array<string, mixed>> */
    public function listAll(): array
    {
        $stmt = $this->db->query('SELECT id, nombre, slug FROM categorias ORDER BY nombre ASC');
        return $stmt ? $stmt->fetchAll() : [];
    }

    /** @return list<array<string, mixed>> */
    public function listWithCountsForCity(int $cityId): array
    {
        $sql = 'SELECT c.id, c.nombre, c.slug,
                       COUNT(a.id) AS total
                FROM categorias c
                LEFT JOIN articulos a
                    ON a.categoria_id = c.id
                    AND a.status = "publicado"
                    AND a.deleted_at IS NULL
                    AND (a.ciudad_id = :city_id OR a.ciudad_id IS NULL)
                GROUP BY c.id, c.nombre, c.slug
                ORDER BY c.nombre ASC';
        $stmt = $this->db->prepare($sql);
        $stmt->execute(['city_id' => $cityId]);
        return $stmt->fetchAll();
    }

    /** @return array<string, mixed>|null */
    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare('SELECT id, nombre, slug FROM categorias WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** @return array<string, mixed>|null */
    public function findBySlug(string $slug): ?array
    {
        $stmt = $this->db->prepare('SELECT id, nombre, slug FROM categorias WHERE slug = :slug LIMIT 1');
        $stmt->execute(['slug' => $slug]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** @param array<string, mixed> $data */
    public function create(array $data): int
    {
        $stmt = $this->db->prepare('INSERT INTO categorias (nombre, slug) VALUES (:nombre, :slug)');
        $stmt->execute(['nombre' => $data['nombre'], 'slug' => $data['slug']]);
        return (int) $this->db->lastInsertId();
    }

    /** @param array<string, mixed> $data */
    public function update(int $id, array $data): void
    {
        $fields = [];
        $params = ['id' => $id];
        foreach (['nombre', 'slug'] as $field) {
            if (array_key_exists($field, $data)) {
                $fields[] = $field . ' = :' . $field;
                $params[$field] = $data[$field];
            }
        }
        if ($fields === []) {
            return;
        }
        $stmt = $this->db->prepare('UPDATE categorias SET ' . implode(', ', $fields) . ' WHERE id = :id');
        $stmt->execute($params);
    }

    public function delete(int $id): void
    {
        $stmt = $this->db->prepare('DELETE FROM categorias WHERE id = :id');
        $stmt->execute(['id' => $id]);
    }

    public function slugExists(string $slug, ?int $excludeId = null): bool
    {
        if ($excludeId !== null) {
            $stmt = $this->db->prepare('SELECT 1 FROM categorias WHERE slug = :slug AND id != :id LIMIT 1');
            $stmt->execute(['slug' => $slug, 'id' => $excludeId]);
        } else {
            $stmt = $this->db->prepare('SELECT 1 FROM categorias WHERE slug = :slug LIMIT 1');
            $stmt->execute(['slug' => $slug]);
        }
        return $stmt->fetchColumn() !== false;
    }
}
