<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Repositories\CityRepository;

final class CityController
{
    public function index(Request $request): void
    {
        $repo = new CityRepository();
        $items = array_map(fn (array $row): array => $this->format($row), $repo->listAll());
        Response::json(['data' => $items], 200, ['Cache-Control' => 'no-store']);
    }

    public function store(Request $request): void
    {
        $body = $request->json();
        $data = Validator::validate($body, [
            'slug' => 'required|string|max:60|slug',
            'nombre' => 'required|string|max:100',
        ]);
        $optional = $this->optionalFields($body);
        $data = array_merge($data, $optional);

        $repo = new CityRepository();
        if ($repo->slugExists($data['slug'])) {
            throw new HttpException(409, 'CONFLICT', 'El slug de ciudad ya existe.');
        }

        $id = $repo->create($data);
        $row = $repo->findById($id);
        if ($row === null) {
            throw new HttpException(500, 'INTERNAL_ERROR', 'No se pudo crear la ciudad.');
        }
        Response::json(['data' => $this->format($row)], 201, ['Cache-Control' => 'no-store']);
    }

    public function update(Request $request): void
    {
        $id = Validator::positiveInt((string) ($request->param('id') ?? ''), 'id');
        $repo = new CityRepository();
        $existing = $repo->findById($id);
        if ($existing === null) {
            throw new HttpException(404, 'NOT_FOUND', 'Ciudad no encontrada.');
        }

        $body = $request->json();
        $data = [];
        if (array_key_exists('slug', $body)) {
            $data = array_merge($data, Validator::validate($body, ['slug' => 'required|string|max:60|slug']));
            if ($repo->slugExists((string) $data['slug'], $id)) {
                throw new HttpException(409, 'CONFLICT', 'El slug de ciudad ya existe.');
            }
        }
        if (array_key_exists('nombre', $body)) {
            $data = array_merge($data, Validator::validate($body, ['nombre' => 'required|string|max:100']));
        }
        $data = array_merge($data, $this->optionalFields($body));

        if ($data !== []) {
            $repo->update($id, $data);
        }
        $row = $repo->findById($id);
        Response::json(['data' => $this->format($row ?? $existing)], 200, ['Cache-Control' => 'no-store']);
    }

    /**
     * @param array<string, mixed> $body
     * @return array<string, mixed>
     */
    private function optionalFields(array $body): array
    {
        $data = [];
        foreach (['color_primary', 'color_secondary'] as $field) {
            if (array_key_exists($field, $body)) {
                $value = $body[$field];
                if (!is_string($value) || !preg_match('/^#[0-9a-fA-F]{6}$/', $value)) {
                    throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', [$field => 'Color inválido (#RRGGBB).']);
                }
                $data[$field] = strtolower($value);
            }
        }
        foreach (['logo_url', 'whatsapp'] as $field) {
            if (array_key_exists($field, $body)) {
                $value = $body[$field];
                if ($value === null) {
                    $data[$field] = '';
                    continue;
                }
                if (!is_string($value) || mb_strlen($value) > 255) {
                    throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', [$field => 'Valor inválido.']);
                }
                $data[$field] = trim($value);
            }
        }
        if (array_key_exists('activo', $body)) {
            $parsed = filter_var($body['activo'], FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if ($parsed === null && !is_bool($body['activo'])) {
                throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['activo' => 'Valor inválido.']);
            }
            $data['activo'] = is_bool($body['activo']) ? $body['activo'] : $parsed;
        }
        return $data;
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private function format(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'slug' => (string) $row['slug'],
            'nombre' => (string) $row['nombre'],
            'color_primary' => (string) ($row['color_primary'] ?? ''),
            'color_secondary' => (string) ($row['color_secondary'] ?? ''),
            'logo_url' => (string) ($row['logo_url'] ?? ''),
            'whatsapp' => (string) ($row['whatsapp'] ?? ''),
            'activo' => (bool) ((int) ($row['activo'] ?? 0) === 1),
            'created_at' => $row['created_at'] ?? null,
            'updated_at' => $row['updated_at'] ?? null,
        ];
    }
}
