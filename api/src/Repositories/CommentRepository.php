<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Core\Database;
use PDO;

final class CommentRepository
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::connection();
    }

    /** @return list<array<string, mixed>> */
    public function listApprovedByArticle(int $articleId, int $limit = 100): array
    {
        $limit = max(1, min($limit, 200));
        $sql = 'SELECT id, autor_nombre, contenido, created_at
                FROM comentarios
                WHERE articulo_id = :article_id
                  AND aprobado = 1
                  AND deleted_at IS NULL
                ORDER BY created_at DESC, id DESC
                LIMIT :limit';
        $stmt = $this->db->prepare($sql);
        $stmt->bindValue(':article_id', $articleId, PDO::PARAM_INT);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();
        return $stmt->fetchAll();
    }

    /** @return array<string, mixed>|null */
    public function findById(int $id): ?array
    {
        $stmt = $this->db->prepare(
            'SELECT id, autor_nombre, contenido, created_at
             FROM comentarios
             WHERE id = :id
             LIMIT 1'
        );
        $stmt->execute(['id' => $id]);
        $row = $stmt->fetch();
        return $row === false ? null : $row;
    }

    public function countRecentByIp(string $ipHash, int $seconds = 60): int
    {
        $seconds = max(1, min($seconds, 3600));
        $stmt = $this->db->prepare(
            'SELECT COUNT(*)
             FROM comentarios
             WHERE ip_hash = :ip_hash
               AND created_at >= (NOW() - INTERVAL :seconds SECOND)'
        );
        $stmt->bindValue(':ip_hash', $ipHash);
        $stmt->bindValue(':seconds', $seconds, PDO::PARAM_INT);
        $stmt->execute();
        return (int) $stmt->fetchColumn();
    }

    /** @param array<string, mixed> $data */
    public function create(array $data): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO comentarios (articulo_id, autor_nombre, contenido, aprobado, email, ip_hash)
             VALUES (:articulo_id, :autor_nombre, :contenido, :aprobado, :email, :ip_hash)'
        );
        $stmt->execute([
            'articulo_id' => (int) $data['articulo_id'],
            'autor_nombre' => (string) $data['autor_nombre'],
            'contenido' => (string) $data['contenido'],
            'aprobado' => (int) ($data['aprobado'] ?? 1),
            'email' => $data['email'] !== null && $data['email'] !== '' ? (string) $data['email'] : null,
            'ip_hash' => $data['ip_hash'] !== null && $data['ip_hash'] !== '' ? (string) $data['ip_hash'] : null,
        ]);
        return (int) $this->db->lastInsertId();
    }
}
