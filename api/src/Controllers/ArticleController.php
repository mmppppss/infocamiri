<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Auth;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Core\Tenant;
use App\Core\Validator;
use App\Repositories\ArticleRepository;
use App\Repositories\CategoryRepository;
use App\Repositories\CityRepository;
use App\Services\ArticleService;
use App\Services\SlugService;

final class ArticleController
{
    public function index(Request $request): void
    {
        $city = Tenant::require();
        $cityId = (int) $city['id'];

        $page = $this->intQuery($request, 'page', 1, 1, 100000);
        $perPage = $this->intQuery($request, 'per_page', 20, 1, 50);
        $q = trim((string) ($request->query('q', '') ?? ''));
        $categoria = trim((string) ($request->query('categoria', '') ?? ''));
        $scope = trim((string) ($request->query('scope', 'todos') ?? 'todos'));
        if (!in_array($scope, ['local', 'nacional', 'todos'], true)) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['scope' => 'Scope inválido.']);
        }

        $destacado = null;
        $destacadoRaw = $request->query('destacado');
        if ($destacadoRaw !== null && $destacadoRaw !== '') {
            $parsed = filter_var($destacadoRaw, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if ($parsed === null) {
                throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['destacado' => 'Valor inválido.']);
            }
            $destacado = $parsed;
        }

        $repo = new ArticleRepository();
        $result = $repo->listPublic($cityId, $page, $perPage, $q !== '' ? $q : null, $categoria !== '' ? $categoria : null, $destacado, $scope);

        $items = array_map(fn (array $row): array => $this->formatPublicListItem($row), $result['items']);
        $total = $result['total'];
        $totalPages = (int) max(1, (int) ceil($total / $perPage));

        Response::json([
            'data' => $items,
            'meta' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => $totalPages,
            ],
        ]);
    }

    public function show(Request $request): void
    {
        $city = Tenant::require();
        $slug = (string) ($request->param('slug') ?? '');
        if ($slug === '') {
            throw new HttpException(404, 'NOT_FOUND', 'Artículo no encontrado.');
        }

        $repo = new ArticleRepository();
        $article = $repo->findPublicBySlug($slug, (int) $city['id']);
        if ($article === null) {
            throw new HttpException(404, 'NOT_FOUND', 'Artículo no encontrado.');
        }

        $repo->incrementViews((int) $article['id']);
        $article['vistas'] = (int) $article['vistas'] + 1;

        Response::json(['data' => $this->formatPublicDetail($article)]);
    }

    public function adminIndex(Request $request): void
    {
        $user = Auth::require();
        $isAdmin = $user['rol'] === 'admin';

        $page = $this->intQuery($request, 'page', 1, 1, 100000);
        $perPage = $this->intQuery($request, 'per_page', 20, 1, 50);
        $q = trim((string) ($request->query('q', '') ?? ''));
        $status = trim((string) ($request->query('status', '') ?? ''));
        $categoria = trim((string) ($request->query('categoria', '') ?? ''));
        $scope = trim((string) ($request->query('scope', 'todos') ?? 'todos'));
        $filterCityId = null;
        $cityIdRaw = $request->query('ciudad_id');
        if ($cityIdRaw !== null && $cityIdRaw !== '') {
            $filterCityId = Validator::positiveInt($cityIdRaw, 'ciudad_id');
        }

        if ($status !== '' && !in_array($status, ['borrador', 'pendiente', 'publicado', 'rechazado', 'archivado'], true)) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['status' => 'Estado inválido.']);
        }
        if (!in_array($scope, ['local', 'nacional', 'todos'], true)) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['scope' => 'Scope inválido.']);
        }

        $repo = new ArticleRepository();
        $result = $repo->listAdmin(
            $user['ciudad_id'] !== null ? (int) $user['ciudad_id'] : null,
            $isAdmin,
            $page,
            $perPage,
            $q !== '' ? $q : null,
            $status !== '' ? $status : null,
            $categoria !== '' ? $categoria : null,
            $scope,
            $filterCityId
        );

        $items = array_map(fn (array $row): array => $this->formatAdmin($row), $result['items']);
        $total = $result['total'];
        $totalPages = (int) max(1, (int) ceil($total / $perPage));

        Response::json([
            'data' => $items,
            'meta' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => $totalPages,
            ],
        ], 200, ['Cache-Control' => 'no-store']);
    }

    public function store(Request $request): void
    {
        $user = Auth::require();
        $body = $request->json();

        $service = $this->service();
        $article = $service->create($user, $body);

        Response::json(['data' => $this->formatAdmin($article)], 201, ['Cache-Control' => 'no-store']);
    }

    public function adminShow(Request $request): void
    {
        $user = Auth::require();
        $id = Validator::positiveInt((string) ($request->param('id') ?? ''), 'id');
        $service = $this->service();
        $article = $service->getForAdmin($user, $id);
        Response::json(['data' => $this->formatAdmin($article)], 200, ['Cache-Control' => 'no-store']);
    }

    public function update(Request $request): void
    {
        $user = Auth::require();
        $id = Validator::positiveInt((string) ($request->param('id') ?? ''), 'id');
        $body = $request->json();
        $service = $this->service();
        $article = $service->update($user, $id, $body);
        Response::json(['data' => $this->formatAdmin($article)], 200, ['Cache-Control' => 'no-store']);
    }

    public function destroy(Request $request): void
    {
        $user = Auth::require();
        $id = Validator::positiveInt((string) ($request->param('id') ?? ''), 'id');
        $service = $this->service();
        $service->delete($user, $id);
        Response::json(['data' => ['deleted' => true]], 200, ['Cache-Control' => 'no-store']);
    }

    private function service(): ArticleService
    {
        $articles = new ArticleRepository();
        return new ArticleService(
            $articles,
            new CategoryRepository(),
            new CityRepository(),
            new SlugService($articles)
        );
    }

    private function intQuery(Request $request, string $key, int $default, int $min, int $max): int
    {
        $raw = $request->query($key);
        if ($raw === null || $raw === '') {
            return $default;
        }
        if (filter_var($raw, FILTER_VALIDATE_INT) === false) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', [$key => 'Debe ser entero.']);
        }
        $value = (int) $raw;
        if ($value < $min || $value > $max) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', [$key => 'Fuera de rango.']);
        }
        return $value;
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private function formatPublicListItem(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'titulo' => (string) $row['titulo'],
            'enlace' => (string) $row['enlace'],
            'descripcion' => (string) ($row['descripcion'] ?? ''),
            'img' => (string) ($row['img'] ?? ''),
            'vistas' => (int) ($row['vistas'] ?? 0),
            'destacado' => (bool) ((int) ($row['destacado'] ?? 0) === 1),
            'categoria' => $row['categoria_id'] !== null ? [
                'id' => (int) $row['categoria_id'],
                'nombre' => (string) ($row['categoria_nombre'] ?? ''),
                'slug' => (string) ($row['categoria_slug'] ?? ''),
            ] : null,
            'ciudad' => $row['ciudad_id'] !== null ? [
                'id' => (int) $row['ciudad_id'],
                'slug' => (string) ($row['ciudad_slug'] ?? ''),
                'nombre' => (string) ($row['ciudad_nombre'] ?? ''),
            ] : null,
            'autor' => (string) ($row['autor'] ?? ''),
            'published_at' => $this->iso($row['published_at'] ?? null),
        ];
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private function formatPublicDetail(array $row): array
    {
        $item = $this->formatPublicListItem($row);
        $item['contenido'] = (string) ($row['contenido'] ?? '');
        $item['fuente_url'] = $row['fuente_url'] ?? null;
        $item['fuente_tipo'] = $row['fuente_tipo'] ?? null;
        $item['created_at'] = $this->iso($row['created_at'] ?? null);
        return $item;
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private function formatAdmin(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'titulo' => (string) $row['titulo'],
            'enlace' => (string) $row['enlace'],
            'descripcion' => (string) ($row['descripcion'] ?? ''),
            'contenido' => (string) ($row['contenido'] ?? ''),
            'img' => (string) ($row['img'] ?? ''),
            'vistas' => (int) ($row['vistas'] ?? 0),
            'destacado' => (bool) ((int) ($row['destacado'] ?? 0) === 1),
            'status' => (string) ($row['status'] ?? 'borrador'),
            'fuente_url' => $row['fuente_url'] ?? null,
            'fuente_tipo' => $row['fuente_tipo'] ?? null,
            'ciudad_id' => $row['ciudad_id'] !== null ? (int) $row['ciudad_id'] : null,
            'ciudad' => $row['ciudad_id'] !== null ? [
                'id' => (int) $row['ciudad_id'],
                'slug' => (string) ($row['ciudad_slug'] ?? ''),
                'nombre' => (string) ($row['ciudad_nombre'] ?? ''),
            ] : null,
            'categoria_id' => $row['categoria_id'] !== null ? (int) $row['categoria_id'] : null,
            'categoria' => $row['categoria_id'] !== null ? [
                'id' => (int) $row['categoria_id'],
                'nombre' => (string) ($row['categoria_nombre'] ?? ''),
                'slug' => (string) ($row['categoria_slug'] ?? ''),
            ] : null,
            'autor_id' => $row['autor_id'] !== null ? (int) $row['autor_id'] : null,
            'autor' => (string) ($row['autor'] ?? ''),
            'published_at' => $this->iso($row['published_at'] ?? null),
            'created_at' => $this->iso($row['created_at'] ?? null),
            'updated_at' => $this->iso($row['updated_at'] ?? null),
            'deleted_at' => $this->iso($row['deleted_at'] ?? null),
        ];
    }

    private function iso(mixed $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }
        $ts = strtotime((string) $value);
        if ($ts === false) {
            return null;
        }
        return gmdate('c', $ts);
    }
}
