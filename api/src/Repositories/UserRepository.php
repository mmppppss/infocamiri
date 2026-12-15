<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Core\Database;
use PDO;

final class UserRepository
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::connection();
    }

    /** @return array<string, mixed>|null */
    public function findByUsername(string $username): ?array
    {
        $stmt = $this->db->prepare('SELECT * FROM users WHERE username = :username LIMIT 1');
        $stmt->execute(['username' => $username]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** @return array<string, mixed>|null */
    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare('SELECT * FROM users WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** @return list<array<string, mixed>> */
    public function listAll(): array
    {
        $stmt = $this->db->query(
            'SELECT u.id, u.username, u.rol, u.ciudad_id, u.activo, u.created_at, u.updated_at,
                    c.slug AS ciudad_slug, c.nombre AS ciudad_nombre
             FROM users u
             LEFT JOIN ciudades c ON c.id = u.ciudad_id
             ORDER BY u.id ASC'
        );
        return $stmt ? $stmt->fetchAll() : [];
    }

    /** @param array<string, mixed> $data */
    public function create(array $data): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO users (username, password, rol, ciudad_id, activo)
             VALUES (:username, :password, :rol, :ciudad_id, :activo)'
        );
        $stmt->execute([
            'username' => $data['username'],
            'password' => $data['password'],
            'rol' => $data['rol'],
            'ciudad_id' => $data['ciudad_id'],
            'activo' => (int) ($data['activo'] ?? 1),
        ]);
        return (int) $this->db->lastInsertId();
    }

    /** @param array<string, mixed> $data */
    public function update(int $id, array $data): void
    {
        $fields = [];
        $params = ['id' => $id];
        foreach (['username', 'password', 'rol', 'ciudad_id', 'activo'] as $field) {
            if (array_key_exists($field, $data)) {
                $fields[] = $field . ' = :' . $field;
                $params[$field] = $field === 'activo' || $field === 'ciudad_id'
                    ? ($data[$field] === null ? null : (int) $data[$field])
                    : $data[$field];
            }
        }
        if ($fields === []) {
            return;
        }
        $stmt = $this->db->prepare('UPDATE users SET ' . implode(', ', $fields) . ' WHERE id = :id');
        $stmt->execute($params);
    }

    public function usernameExists(string $username, ?int $excludeId = null): bool
    {
        if ($excludeId !== null) {
            $stmt = $this->db->prepare('SELECT 1 FROM users WHERE username = :username AND id != :id LIMIT 1');
            $stmt->execute(['username' => $username, 'id' => $excludeId]);
        } else {
            $stmt = $this->db->prepare('SELECT 1 FROM users WHERE username = :username LIMIT 1');
            $stmt->execute(['username' => $username]);
        }
        return $stmt->fetchColumn() !== false;
    }
}
