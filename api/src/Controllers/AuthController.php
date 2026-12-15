<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Auth;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Repositories\UserRepository;
use App\Services\AuthService;

final class AuthController
{
    public function login(Request $request): void
    {
        $body = $request->json();
        $username = isset($body['username']) && is_string($body['username']) ? trim($body['username']) : '';
        $password = isset($body['password']) && is_string($body['password']) ? (string) $body['password'] : '';

        if ($username === '' || $password === '') {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', [
                'username' => $username === '' ? 'Usuario requerido.' : '',
                'password' => $password === '' ? 'Contraseña requerida.' : '',
            ]);
        }

        $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
        $service = new AuthService(new UserRepository());
        $user = $service->login($username, $password, is_string($ip) ? $ip : '0.0.0.0');

        Response::json([
            'data' => [
                'user' => $this->formatUser($user),
            ],
        ], 200, ['Cache-Control' => 'no-store']);
    }

    public function logout(Request $request): void
    {
        $service = new AuthService(new UserRepository());
        $service->logout();
        Response::json(['data' => ['ok' => true]], 200, ['Cache-Control' => 'no-store']);
    }

    public function me(Request $request): void
    {
        $user = Auth::user();
        if ($user === null) {
            throw new HttpException(401, 'UNAUTHORIZED', 'Debes iniciar sesión.');
        }

        // Refresh from DB to reflect active/role changes.
        $repo = new UserRepository();
        $fresh = $repo->findById((int) $user['id']);
        if ($fresh === null || (int) ($fresh['activo'] ?? 0) !== 1) {
            Auth::logout();
            throw new HttpException(401, 'UNAUTHORIZED', 'Sesión inválida.');
        }

        $payload = [
            'id' => (int) $fresh['id'],
            'username' => (string) $fresh['username'],
            'rol' => (string) $fresh['rol'],
            'ciudad_id' => $fresh['ciudad_id'] !== null ? (int) $fresh['ciudad_id'] : null,
        ];

        Response::json(['data' => ['user' => $this->formatUser($payload)]], 200, ['Cache-Control' => 'no-store']);
    }

    /**
     * @param array{id:int,username:string,rol:string,ciudad_id:int|null} $user
     * @return array<string, mixed>
     */
    private function formatUser(array $user): array
    {
        return [
            'id' => $user['id'],
            'username' => $user['username'],
            'rol' => $user['rol'],
            'ciudad_id' => $user['ciudad_id'],
        ];
    }
}
