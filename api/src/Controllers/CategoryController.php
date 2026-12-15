<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Core\Tenant;
use App\Core\Validator;
use App\Repositories\CategoryRepository;

final class CategoryController
{
    public function index(Request $request): void
    {
        $city = Tenant::require();
        $repo = new CategoryRepository();
        $rows = $repo->listWithCountsForCity((int) $city['id']);
        $items = array_map(static fn (array $row): array => [
            'id' => (int) $row['id'],
            'nombre' => (string) $row['nombre'],
            'slug' => (string) $row['slug'],
            'total' => (int) ($row['total'] ?? 0),
        ], $rows);
        Response::json(['data' => $items]);
    }

    public function adminIndex(Request $request): void
    {
        $repo = new CategoryRepository();
        $rows = $repo->listAll();
        $items = array_map(static fn (array $row): array => [
            'id' => (int) $row['id'],
            'nombre' => (string) $row['nombre'],
            'slug' => (string) $row['slug'],
        ], $rows);
        Response::json(['data' => $items], 200, ['Cache-Control' => 'no-store']);
    }

    public function store(Request $request): void
    {
        $body = $request->json();
        $data = Validator::validate($body, [
            'nombre' => 'required|string|max:60',
            'slug' => 'required|string|max:60|slug',
        ]);

        $repo = new CategoryRepository();
        if ($repo->slugExists($data['slug'])) {
            throw new HttpException(409, 'CONFLICT', 'El slug de categoría ya existe.');
        }
        $id = $repo->create($data);
        $row = $repo->findById($id);
        Response::json(['data' => $row], 201, ['Cache-Control' => 'no-store']);
    }

    public function update(Request $request): void
    {
        $id = Validator::positiveInt((string) ($request->param('id') ?? ''), 'id');
        $repo = new CategoryRepository();
        $existing = $repo->findById($id);
        if ($existing === null) {
            throw new HttpException(404, 'NOT_FOUND', 'Categoría no encontrada.');
        }

        $body = $request->json();
        $data = [];
        if (array_key_exists('nombre', $body)) {
            $data = array_merge($data, Validator::validate($body, ['nombre' => 'required|string|max:60']));
        }
        if (array_key_exists('slug', $body)) {
            $data = array_merge($data, Validator::validate($body, ['slug' => 'required|string|max:60|slug']));
            if ($repo->slugExists((string) $data['slug'], $id)) {
                throw new HttpException(409, 'CONFLICT', 'El slug de categoría ya existe.');
            }
        }

        if ($data !== []) {
            $repo->update($id, $data);
        }
        $row = $repo->findById($id);
        Response::json(['data' => $row], 200, ['Cache-Control' => 'no-store']);
    }

    public function destroy(Request $request): void
    {
        $id = Validator::positiveInt((string) ($request->param('id') ?? ''), 'id');
        $repo = new CategoryRepository();
        $existing = $repo->findById($id);
        if ($existing === null) {
            throw new HttpException(404, 'NOT_FOUND', 'Categoría no encontrada.');
        }
        $repo->delete($id);
        Response::json(['data' => ['deleted' => true]], 200, ['Cache-Control' => 'no-store']);
    }
}
