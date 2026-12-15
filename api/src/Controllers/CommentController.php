<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Config;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Core\Tenant;
use App\Core\Validator;
use App\Repositories\ArticleRepository;
use App\Repositories\CommentRepository;

final class CommentController
{
    public function index(Request $request): void
    {
        $city = Tenant::require();
        $article = $this->articleOrFail($request, (int) $city['id']);

        $repo = new CommentRepository();
        $items = $repo->listApprovedByArticle((int) $article['id']);

        Response::json([
            'data' => array_map(fn (array $row): array => $this->format($row), $items),
        ], 200, ['Cache-Control' => 'no-store']);
    }

    public function store(Request $request): void
    {
        $city = Tenant::require();
        $article = $this->articleOrFail($request, (int) $city['id']);

        $body = $request->json();
        $data = Validator::validate($body, [
            'autor_nombre' => 'string|max:50',
            'contenido' => 'required|string|max:2000',
            'email' => 'string|max:190',
        ]);

        $autor = trim((string) ($data['autor_nombre'] ?? ''));
        if ($autor === '') {
            $autor = 'Anónimo';
        }

        $contenido = trim(strip_tags((string) $data['contenido']));
        if ($contenido === '') {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', [
                'contenido' => 'El comentario no puede estar vacío.',
            ]);
        }

        $email = trim((string) ($data['email'] ?? ''));
        if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', [
                'email' => 'Correo inválido.',
            ]);
        }

        $ipHash = $this->ipHash();

        $repo = new CommentRepository();
        if ($repo->countRecentByIp($ipHash, 60) >= 5) {
            throw new HttpException(429, 'RATE_LIMITED', 'Demasiados comentarios seguidos. Espera un minuto.');
        }

        $id = $repo->create([
            'articulo_id' => (int) $article['id'],
            'autor_nombre' => mb_substr($autor, 0, 50),
            'contenido' => mb_substr($contenido, 0, 2000),
            // Autoaprobado por ahora: se publica al instante. El default de la
            // tabla puede cambiar sin afectar a este flujo.
            'aprobado' => 1,
            'email' => $email !== '' ? $email : null,
            'ip_hash' => $ipHash,
        ]);

        $row = $repo->findById($id);
        if ($row === null) {
            throw new HttpException(500, 'INTERNAL_ERROR', 'No se pudo guardar el comentario.');
        }

        Response::json(['data' => $this->format($row)], 201, ['Cache-Control' => 'no-store']);
    }

    /** @return array<string, mixed> */
    private function articleOrFail(Request $request, int $cityId): array
    {
        $slug = (string) ($request->param('slug') ?? '');
        if ($slug === '') {
            throw new HttpException(404, 'NOT_FOUND', 'Artículo no encontrado.');
        }

        $article = (new ArticleRepository())->findPublicBySlug($slug, $cityId);
        if ($article === null) {
            throw new HttpException(404, 'NOT_FOUND', 'Artículo no encontrado.');
        }

        return $article;
    }

    private function ipHash(): string
    {
        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
        $secret = Config::get('COMMENT_HASH_SECRET', '');
        if ($secret === '') {
            $secret = Config::get('APP_URL', 'notired');
        }
        return hash('sha256', $ip . '|' . $secret);
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private function format(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'autor_nombre' => (string) ($row['autor_nombre'] ?? 'Anónimo'),
            'contenido' => (string) ($row['contenido'] ?? ''),
            'created_at' => $this->iso($row['created_at'] ?? null),
        ];
    }

    private function iso(mixed $value): ?string
    {
        if (!is_string($value) || $value === '') {
            return null;
        }
        $timestamp = strtotime($value);
        return $timestamp === false ? $value : gmdate('c', $timestamp);
    }
}
