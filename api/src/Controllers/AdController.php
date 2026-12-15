<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Auth;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Core\Tenant;
use App\Core\Validator;
use App\Repositories\AdRepository;
use App\Repositories\CityRepository;

final class AdController
{
    public function index(Request $request): void
    {
        $city = Tenant::require();
        $location = trim((string) ($request->query('location', '') ?? ''));
        $repo = new AdRepository();
        $items = $repo->listPublicByCity((int) $city['id'], $location !== '' ? $location : null, 20);
        Response::json(['data' => array_map(fn (array $row): array => $this->formatPublic($row), $items)]);
    }

    public function random(Request $request): void
    {
        $city = Tenant::require();
        $location = trim((string) ($request->query('location', '') ?? ''));
        $repo = new AdRepository();
        $item = $repo->randomPublicByCity((int) $city['id'], $location !== '' ? $location : null);
        if ($item === null) {
            throw new HttpException(404, 'NOT_FOUND', 'No hay anuncios disponibles.');
        }
        Response::json(['data' => $this->formatPublic($item)]);
    }

    public function adminIndex(Request $request): void
    {
        $user = Auth::require();
        $isAdmin = $user['rol'] === 'admin';
        $page = $this->intQuery($request, 'page', 1, 1, 100000);
        $perPage = $this->intQuery($request, 'per_page', 20, 1, 50);
        $location = trim((string) ($request->query('location', '') ?? ''));
        $activeRaw = $request->query('active');
        $active = null;
        if ($activeRaw !== null && $activeRaw !== '') {
            $parsed = filter_var($activeRaw, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if ($parsed === null) {
                throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['active' => 'Valor inválido.']);
            }
            $active = $parsed;
        }

        $repo = new AdRepository();
        $result = $repo->listAdmin($user['ciudad_id'] !== null ? (int) $user['ciudad_id'] : null, $isAdmin, $page, $perPage, $location !== '' ? $location : null, $active);
        $items = array_map(fn (array $row): array => $this->formatAdmin($row), $result['items']);
        $total = $result['total'];
        $totalPages = (int) max(1, (int) ceil($total / $perPage));

        Response::json([
            'data' => $items,
            'meta' => ['page' => $page, 'per_page' => $perPage, 'total' => $total, 'total_pages' => $totalPages],
        ], 200, ['Cache-Control' => 'no-store']);
    }

    public function adminShow(Request $request): void
    {
        $user = Auth::require();
        $id = Validator::positiveInt((string) ($request->param('id') ?? ''), 'id');
        $repo = new AdRepository();
        $row = $repo->findById($id);
        if ($row === null) {
            throw new HttpException(404, 'NOT_FOUND', 'Anuncio no encontrado.');
        }
        $this->assertCanManage($user, $row);
        Response::json(['data' => $this->formatAdmin($row)], 200, ['Cache-Control' => 'no-store']);
    }

    public function store(Request $request): void
    {
        $user = Auth::require();
        $body = $request->json();
        $data = $this->validateAd($body, false);
        $data['ciudad_id'] = $this->resolveCiudadIdForWrite($user, $body['ciudad_id'] ?? null);

        $repo = new AdRepository();
        $id = $repo->create($data);
        $row = $repo->findById($id);
        if ($row === null) {
            throw new HttpException(500, 'INTERNAL_ERROR', 'No se pudo crear el anuncio.');
        }
        Response::json(['data' => $this->formatAdmin($row)], 201, ['Cache-Control' => 'no-store']);
    }

    public function update(Request $request): void
    {
        $user = Auth::require();
        $id = Validator::positiveInt((string) ($request->param('id') ?? ''), 'id');
        $repo = new AdRepository();
        $existing = $repo->findById($id);
        if ($existing === null) {
            throw new HttpException(404, 'NOT_FOUND', 'Anuncio no encontrado.');
        }
        $this->assertCanManage($user, $existing);

        $body = $request->json();
        $data = $this->validateAd($body, true);

        if (array_key_exists('ciudad_id', $body)) {
            if ($user['rol'] !== 'admin') {
                throw new HttpException(403, 'FORBIDDEN', 'El editor no puede cambiar la ciudad del anuncio.');
            }
            $data['ciudad_id'] = $this->resolveCiudadIdForWrite($user, $body['ciudad_id']);
        }

        if ($data !== []) {
            $repo->update($id, $data);
        }
        $row = $repo->findById($id);
        Response::json(['data' => $this->formatAdmin($row ?? $existing)], 200, ['Cache-Control' => 'no-store']);
    }

    public function destroy(Request $request): void
    {
        $user = Auth::require();
        $id = Validator::positiveInt((string) ($request->param('id') ?? ''), 'id');
        $repo = new AdRepository();
        $existing = $repo->findById($id);
        if ($existing === null) {
            throw new HttpException(404, 'NOT_FOUND', 'Anuncio no encontrado.');
        }
        $this->assertCanManage($user, $existing);
        $repo->delete($id);
        Response::json(['data' => ['deleted' => true]], 200, ['Cache-Control' => 'no-store']);
    }

    /**
     * @param array<string, mixed> $body
     * @return array<string, mixed>
     */
    private function validateAd(array $body, bool $partial): array
    {
        $data = [];
        if (!$partial || array_key_exists('titulo', $body)) {
            $data = array_merge($data, Validator::validate($body, ['titulo' => 'required|string|max:200']));
        }
        if (!$partial || array_key_exists('ubicacion', $body)) {
            $data = array_merge($data, Validator::validate($body, ['ubicacion' => 'required|string|max:60']));
        }
        foreach (['imagen', 'enlace', 'descripcion'] as $field) {
            if (array_key_exists($field, $body)) {
                $value = $body[$field];
                if ($value === null) {
                    $data[$field] = '';
                    continue;
                }
                if (!is_string($value)) {
                    throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', [$field => 'Debe ser texto.']);
                }
                $max = $field === 'enlace' ? 500 : ($field === 'descripcion' ? 500 : 255);
                if (mb_strlen($value) > $max) {
                    throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', [$field => 'Máximo ' . $max . ' caracteres.']);
                }
                $data[$field] = trim($value);
                if ($field === 'enlace' && $data[$field] !== '' && filter_var($data[$field], FILTER_VALIDATE_URL) === false) {
                    throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['enlace' => 'URL inválida.']);
                }
            } elseif (!$partial) {
                $data[$field] = '';
            }
        }
        if (array_key_exists('prioridad', $body)) {
            $value = $body['prioridad'];
            if (filter_var($value, FILTER_VALIDATE_INT) === false || (int) $value < 1 || (int) $value > 127) {
                throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['prioridad' => 'Prioridad inválida (1 = mayor).']);
            }
            $data['prioridad'] = (int) $value;
        } elseif (!$partial) {
            $data['prioridad'] = 2;
        }
        if (array_key_exists('activo', $body)) {
            $parsed = filter_var($body['activo'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if ($parsed === null && !is_bool($body['activo'])) {
                throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['activo' => 'Valor inválido.']);
            }
            $data['activo'] = is_bool($body['activo']) ? $body['activo'] : $parsed;
        } elseif (!$partial) {
            $data['activo'] = true;
        }
        foreach (['fecha_inicio', 'fecha_fin'] as $field) {
            if (array_key_exists($field, $body)) {
                $value = $body[$field];
                if ($value === null || $value === '') {
                    $data[$field] = null;
                } elseif (is_string($value) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
                    $data[$field] = $value;
                } else {
                    throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', [$field => 'Fecha inválida (YYYY-MM-DD).']);
                }
            }
        }
        return $data;
    }

    /**
     * @param array<string, mixed> $user
     */
    private function resolveCiudadIdForWrite(array $user, mixed $requestedCiudadId): ?int
    {
        if ($user['rol'] === 'admin') {
            if ($requestedCiudadId === null || $requestedCiudadId === '') {
                return null;
            }
            if (filter_var($requestedCiudadId, FILTER_VALIDATE_INT) === false || (int) $requestedCiudadId <= 0) {
                throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['ciudad_id' => 'Ciudad inválida.']);
            }
            $city = (new CityRepository())->findById((int) $requestedCiudadId);
            if ($city === null) {
                throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['ciudad_id' => 'Ciudad no existe.']);
            }
            return (int) $city['id'];
        }

        $editorCityId = $user['ciudad_id'] !== null ? (int) $user['ciudad_id'] : null;
        if ($editorCityId === null) {
            throw new HttpException(403, 'FORBIDDEN', 'El editor no tiene ciudad asignada.');
        }
        if ($requestedCiudadId === null || $requestedCiudadId === '') {
            // default to own city for editors
            return $editorCityId;
        }
        if (filter_var($requestedCiudadId, FILTER_VALIDATE_INT) === false || (int) $requestedCiudadId !== $editorCityId) {
            throw new HttpException(403, 'FORBIDDEN', 'No puedes gestionar anuncios de otra ciudad o nacionales.');
        }
        return $editorCityId;
    }

    /**
     * @param array<string, mixed> $user
     * @param array<string, mixed> $ad
     */
    private function assertCanManage(array $user, array $ad): void
    {
        if ($user['rol'] === 'admin') {
            return;
        }
        $adCity = $ad['ciudad_id'] !== null ? (int) $ad['ciudad_id'] : null;
        $userCity = $user['ciudad_id'] !== null ? (int) $user['ciudad_id'] : null;
        if ($adCity !== null && $adCity === $userCity) {
            return;
        }
        throw new HttpException(403, 'FORBIDDEN', 'No puedes gestionar este anuncio.');
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private function formatPublic(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'titulo' => (string) $row['titulo'],
            'imagen' => (string) ($row['imagen'] ?? ''),
            'enlace' => (string) ($row['enlace'] ?? ''),
            'ubicacion' => (string) ($row['ubicacion'] ?? ''),
            'descripcion' => (string) ($row['descripcion'] ?? ''),
            'prioridad' => (int) ($row['prioridad'] ?? 2),
            'ciudad_id' => $row['ciudad_id'] !== null ? (int) $row['ciudad_id'] : null,
        ];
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
            'imagen' => (string) ($row['imagen'] ?? ''),
            'enlace' => (string) ($row['enlace'] ?? ''),
            'ubicacion' => (string) ($row['ubicacion'] ?? ''),
            'descripcion' => (string) ($row['descripcion'] ?? ''),
            'prioridad' => (int) ($row['prioridad'] ?? 2),
            'activo' => (bool) ((int) ($row['activo'] ?? 0) === 1),
            'fecha_inicio' => $row['fecha_inicio'] ?? null,
            'fecha_fin' => $row['fecha_fin'] ?? null,
            'ciudad_id' => $row['ciudad_id'] !== null ? (int) $row['ciudad_id'] : null,
            'ciudad' => $row['ciudad_id'] !== null ? [
                'id' => (int) $row['ciudad_id'],
                'slug' => (string) ($row['ciudad_slug'] ?? ''),
                'nombre' => (string) ($row['ciudad_nombre'] ?? ''),
            ] : null,
            'created_at' => $row['created_at'] ?? null,
            'updated_at' => $row['updated_at'] ?? null,
        ];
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
}
