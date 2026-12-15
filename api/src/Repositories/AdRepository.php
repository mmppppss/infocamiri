<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Core\Database;
use PDO;

final class AdRepository
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::connection();
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function listPublicByCity(int $cityId, ?string $location = null, int $limit = 20): array
    {
        $params = ['city_id' => $cityId];
        $where = [
            'activo = 1',
            '(ciudad_id = :city_id OR ciudad_id IS NULL)',
            '(fecha_inicio IS NULL OR fecha_inicio <= CURDATE())',
            '(fecha_fin IS NULL OR fecha_fin >= CURDATE())',
        ];
        if ($location !== null && $location !== '') {
            $where[] = 'ubicacion = :ubicacion';
            $params['ubicacion'] = $location;
        }
        $sql = 'SELECT * FROM anuncios WHERE ' . implode(' AND ', $where)
            . ' ORDER BY prioridad ASC, id DESC LIMIT :limit';
        $stmt = $this->db->prepare($sql);
        foreach ($params as $key => $value) {
            $stmt->bindValue(':' . $key, $value);
        }
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }

    /** @return array<string, mixed>|null */
    public function randomPublicByCity(int $cityId, ?string $location = null): ?array
    {
        $params = ['city_id' => $cityId];
        $where = [
            'activo = 1',
            '(ciudad_id = :city_id OR ciudad_id IS NULL)',
            '(fecha_inicio IS NULL OR fecha_inicio <= CURDATE())',
            '(fecha_fin IS NULL OR fecha_fin >= CURDATE())',
        ];
        if ($location !== null && $location !== '') {
            $where[] = 'ubicacion = :ubicacion';
            $params['ubicacion'] = $location;
        }
        $whereSql = implode(' AND ', $where);

        $countStmt = $this->db->prepare('SELECT COUNT(*) FROM anuncios WHERE ' . $whereSql);
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();
        if ($total < 1) {
            return null;
        }

        $offset = random_int(0, $total - 1);
        $sql = 'SELECT * FROM anuncios WHERE ' . $whereSql . ' ORDER BY prioridad ASC, id DESC LIMIT 1 OFFSET :offset';
        $stmt = $this->db->prepare($sql);
        foreach ($params as $key => $value) {
            $stmt->bindValue(':' . $key, $value);
        }
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /**
     * @return array{items:list<array<string,mixed>>,total:int}
     */
    public function listAdmin(?int $cityId, bool $isAdmin, int $page, int $perPage, ?string $location, ?bool $active): array
    {
        // Las columnas se cualifican con `a.` porque `ciudades` también tiene
        // `activo` y la consulta de listado hace LEFT JOIN con ella.
        $params = [];
        $where = [];
        if (!$isAdmin) {
            $where[] = 'a.ciudad_id = :city_id';
            $params['city_id'] = $cityId;
        }
        if ($location !== null && $location !== '') {
            $where[] = 'a.ubicacion = :ubicacion';
            $params['ubicacion'] = $location;
        }
        if ($active !== null) {
            $where[] = 'a.activo = :activo';
            $params['activo'] = $active ? 1 : 0;
        }

        $whereSql = $where === [] ? '1=1' : implode(' AND ', $where);
        $countStmt = $this->db->prepare('SELECT COUNT(*) FROM anuncios a WHERE ' . $whereSql);
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $offset = ($page - 1) * $perPage;
        $sql = 'SELECT a.*, c.slug AS ciudad_slug, c.nombre AS ciudad_nombre
                FROM anuncios a
                LEFT JOIN ciudades c ON c.id = a.ciudad_id
                WHERE ' . $whereSql . '
                ORDER BY a.prioridad ASC, a.id DESC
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
    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT a.*, c.slug AS ciudad_slug, c.nombre AS ciudad_nombre
             FROM anuncios a
             LEFT JOIN ciudades c ON c.id = a.ciudad_id
             WHERE a.id = :id LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    /** @param array<string, mixed> $data */
    public function create(array $data): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO anuncios (ciudad_id, titulo, imagen, enlace, ubicacion, descripcion, prioridad, activo, fecha_inicio, fecha_fin)
             VALUES (:ciudad_id, :titulo, :imagen, :enlace, :ubicacion, :descripcion, :prioridad, :activo, :fecha_inicio, :fecha_fin)'
        );
        $stmt->execute([
            'ciudad_id' => $data['ciudad_id'],
            'titulo' => $data['titulo'],
            'imagen' => $data['imagen'] ?? '',
            'enlace' => $data['enlace'] ?? '',
            'ubicacion' => $data['ubicacion'],
            'descripcion' => $data['descripcion'] ?? '',
            'prioridad' => (int) ($data['prioridad'] ?? 2),
            'activo' => (int) ($data['activo'] ?? 1),
            'fecha_inicio' => $data['fecha_inicio'] ?? null,
            'fecha_fin' => $data['fecha_fin'] ?? null,
        ]);
        return (int) $this->db->lastInsertId();
    }

    /** @param array<string, mixed> $data */
    public function update(int $id, array $data): void
    {
        $fields = [];
        $params = ['id' => $id];
        $map = ['ciudad_id', 'titulo', 'imagen', 'enlace', 'ubicacion', 'descripcion', 'prioridad', 'activo', 'fecha_inicio', 'fecha_fin'];
        foreach ($map as $field) {
            if (array_key_exists($field, $data)) {
                $fields[] = $field . ' = :' . $field;
                $value = $data[$field];
                if (in_array($field, ['prioridad', 'activo', 'ciudad_id'], true) && $value !== null) {
                    $value = (int) $value;
                }
                $params[$field] = $value;
            }
        }
        if ($fields === []) {
            return;
        }
        $stmt = $this->db->prepare('UPDATE anuncios SET ' . implode(', ', $fields) . ' WHERE id = :id');
        $stmt->execute($params);
    }

    public function delete(int $id): void
    {
        $stmt = $this->db->prepare('DELETE FROM anuncios WHERE id = :id');
        $stmt->execute(['id' => $id]);
    }
}
