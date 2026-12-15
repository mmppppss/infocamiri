<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Core\Database;
use PDO;

final class CityRepository
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::connection();
    }

    /** @return array<string, mixed>|null */
    public function findActiveBySlug(string $slug): ?array
    {
        $stmt = $this->db->prepare('SELECT * FROM ciudades WHERE slug = :slug AND activo = 1 LIMIT 1');
        $stmt->execute(['slug' => $slug]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** @return array<string, mixed>|null */
    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare('SELECT * FROM ciudades WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** @return list<array<string, mixed>> */
    public function listAll(): array
    {
        $stmt = $this->db->query('SELECT * FROM ciudades ORDER BY nombre ASC');
        return $stmt ? $stmt->fetchAll() : [];
    }

    /** @return list<array<string, mixed>> */
    public function listActive(): array
    {
        $stmt = $this->db->query('SELECT * FROM ciudades WHERE activo = 1 ORDER BY nombre ASC');
        return $stmt ? $stmt->fetchAll() : [];
    }

    /** @param array<string, mixed> $data */
    public function create(array $data): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO ciudades (slug, nombre, color_primary, color_secondary, logo_url, whatsapp, activo)
             VALUES (:slug, :nombre, :color_primary, :color_secondary, :logo_url, :whatsapp, :activo)'
        );
        $stmt->execute([
            'slug' => $data['slug'],
            'nombre' => $data['nombre'],
            'color_primary' => $data['color_primary'] ?? '#1a5a1a',
            'color_secondary' => $data['color_secondary'] ?? '#8aff8a',
            'logo_url' => $data['logo_url'] ?? '',
            'whatsapp' => $data['whatsapp'] ?? '',
            'activo' => (int) ($data['activo'] ?? 1),
        ]);
        return (int) $this->db->lastInsertId();
    }

    /** @param array<string, mixed> $data */
    public function update(int $id, array $data): void
    {
        $fields = [];
        $params = ['id' => $id];
        foreach (['slug', 'nombre', 'color_primary', 'color_secondary', 'logo_url', 'whatsapp', 'activo'] as $field) {
            if (array_key_exists($field, $data)) {
                $fields[] = $field . ' = :' . $field;
                $params[$field] = $field === 'activo' ? (int) $data[$field] : $data[$field];
            }
        }
        if ($fields === []) {
            return;
        }
        $sql = 'UPDATE ciudades SET ' . implode(', ', $fields) . ' WHERE id = :id';
        $stmt = $this->db->prepare($sql);
        $stmt->execute($params);
    }

    public function slugExists(string $slug, ?int $excludeId = null): bool
    {
        if ($excludeId !== null) {
            $stmt = $this->db->prepare('SELECT 1 FROM ciudades WHERE slug = :slug AND id != :id LIMIT 1');
            $stmt->execute(['slug' => $slug, 'id' => $excludeId]);
        } else {
            $stmt = $this->db->prepare('SELECT 1 FROM ciudades WHERE slug = :slug LIMIT 1');
            $stmt->execute(['slug' => $slug]);
        }
        return $stmt->fetchColumn() !== false;
    }
}
