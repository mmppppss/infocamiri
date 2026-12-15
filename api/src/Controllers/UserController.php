<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Core\Validator;
use App\Repositories\CityRepository;
use App\Repositories\UserRepository;

final class UserController
{
    public function index(Request $request): void
    {
        $repo = new UserRepository();
        $items = array_map(fn (array $row): array => $this->format($row), $repo->listAll());
        Response::json(['data' => $items], 200, ['Cache-Control' => 'no-store']);
    }

    public function store(Request $request): void
    {
        $body = $request->json();
        $username = $this->stringField($body, 'username', true, 50);
        $password = $this->stringField($body, 'password', true, 255);
        $rol = $this->stringField($body, 'rol', true, 20);
        if (!in_array($rol, ['admin', 'editor'], true)) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['rol' => 'Rol inválido.']);
        }

        $ciudadId = $this->resolveCiudadId($rol, $body['ciudad_id'] ?? null);

        $repo = new UserRepository();
        if ($repo->usernameExists($username)) {
            throw new HttpException(409, 'CONFLICT', 'El nombre de usuario ya existe.');
        }

        $id = $repo->create([
            'username' => $username,
            'password' => password_hash($password, PASSWORD_BCRYPT),
            'rol' => $rol,
            'ciudad_id' => $ciudadId,
            'activo' => $this->boolField($body, 'activo', true),
        ]);

        $row = $repo->findById($id);
        if ($row === null) {
            throw new HttpException(500, 'INTERNAL_ERROR', 'No se pudo crear el usuario.');
        }
        Response::json(['data' => $this->format($row)], 201, ['Cache-Control' => 'no-store']);
    }

    public function update(Request $request): void
    {
        $id = Validator::positiveInt((string) ($request->param('id') ?? ''), 'id');
        $repo = new UserRepository();
        $existing = $repo->findById($id);
        if ($existing === null) {
            throw new HttpException(404, 'NOT_FOUND', 'Usuario no encontrado.');
        }

        $body = $request->json();
        $data = [];

        if (array_key_exists('username', $body)) {
            $username = $this->stringField($body, 'username', true, 50);
            if ($repo->usernameExists($username, $id)) {
                throw new HttpException(409, 'CONFLICT', 'El nombre de usuario ya existe.');
            }
            $data['username'] = $username;
        }
        if (array_key_exists('password', $body)) {
            $password = $this->stringField($body, 'password', true, 255);
            $data['password'] = password_hash($password, PASSWORD_BCRYPT);
        }

        $rol = array_key_exists('rol', $body) ? $this->stringField($body, 'rol', true, 20) : (string) $existing['rol'];
        if (!in_array($rol, ['admin', 'editor'], true)) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['rol' => 'Rol inválido.']);
        }
        if (array_key_exists('rol', $body)) {
            $data['rol'] = $rol;
        }

        $ciudadIdInput = array_key_exists('ciudad_id', $body) ? $body['ciudad_id'] : $existing['ciudad_id'];
        $ciudadId = $this->resolveCiudadId($rol, $ciudadIdInput);
        if (array_key_exists('rol', $body) || array_key_exists('ciudad_id', $body)) {
            $data['ciudad_id'] = $ciudadId;
        }

        if (array_key_exists('activo', $body)) {
            $data['activo'] = $this->boolField($body, 'activo', true) ? 1 : 0;
        }

        if ($data !== []) {
            $repo->update($id, $data);
        }
        $row = $repo->findById($id);
        Response::json(['data' => $this->format($row ?? $existing)], 200, ['Cache-Control' => 'no-store']);
    }

    private function resolveCiudadId(string $rol, mixed $ciudadId): ?int
    {
        if ($rol === 'admin') {
            return null;
        }
        if ($ciudadId === null || $ciudadId === '' || filter_var($ciudadId, FILTER_VALIDATE_INT) === false || (int) $ciudadId <= 0) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['ciudad_id' => 'El editor debe tener ciudad.']);
        }
        $city = (new CityRepository())->findById((int) $ciudadId);
        if ($city === null) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['ciudad_id' => 'Ciudad no existe.']);
        }
        return (int) $city['id'];
    }

    /**
     * @param array<string, mixed> $body
     */
    private function stringField(array $body, string $field, bool $required, int $max): string
    {
        $value = $body[$field] ?? null;
        if (!is_string($value) || trim($value) === '') {
            if ($required) {
                throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', [$field => 'Campo requerido.']);
            }
            return '';
        }
        $value = trim($value);
        if (mb_strlen($value) > $max) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', [$field => 'Máximo ' . $max . ' caracteres.']);
        }
        return $value;
    }

    /**
     * @param array<string, mixed> $body
     */
    private function boolField(array $body, string $field, bool $default): bool
    {
        if (!array_key_exists($field, $body)) {
            return $default;
        }
        $value = $body[$field];
        if (is_bool($value)) {
            return $value;
        }
        $parsed = filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
        if ($parsed === null) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', [$field => 'Valor inválido.']);
        }
        return $parsed;
    }

    /**
     * @param array<string, mixed> $row
     * @return array<string, mixed>
     */
    private function format(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'username' => (string) $row['username'],
            'rol' => (string) $row['rol'],
            'ciudad_id' => $row['ciudad_id'] !== null ? (int) $row['ciudad_id'] : null,
            'ciudad_slug' => $row['ciudad_slug'] ?? null,
            'ciudad_nombre' => $row['ciudad_nombre'] ?? null,
            'activo' => (bool) ((int) ($row['activo'] ?? 0) === 1),
            'created_at' => $row['created_at'] ?? null,
            'updated_at' => $row['updated_at'] ?? null,
        ];
    }
}
