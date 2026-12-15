<?php

declare(strict_types=1);

namespace App\Core;

final class Auth
{
    public static function start(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE) {
            return;
        }

        $secure = Config::bool('SESSION_SECURE', false);
        $domain = Config::get('SESSION_DOMAIN', '');
        $name = Config::get('SESSION_NAME', 'notired_sess');
        $sameSite = ucfirst(strtolower(trim(Config::get('SESSION_SAME_SITE', 'Lax'))));
        if (!in_array($sameSite, ['Lax', 'Strict', 'None'], true)) {
            $sameSite = 'Lax';
        }
        // Los navegadores solo aceptan SameSite=None en cookies Secure.
        if ($sameSite === 'None') {
            $secure = true;
        }

        session_name($name);
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'domain' => $domain !== '' ? $domain : '',
            'secure' => $secure,
            'httponly' => true,
            'samesite' => $sameSite,
        ]);
        session_start();
    }

    public static function check(): bool
    {
        self::start();
        return isset($_SESSION['user_id']) && is_numeric($_SESSION['user_id']);
    }

    /** @return array{id:int,username:string,rol:string,ciudad_id:int|null}|null */
    public static function user(): ?array
    {
        if (!self::check()) {
            return null;
        }

        $ciudadId = $_SESSION['ciudad_id'] ?? null;
        return [
            'id' => (int) $_SESSION['user_id'],
            'username' => (string) ($_SESSION['username'] ?? ''),
            'rol' => (string) ($_SESSION['rol'] ?? ''),
            'ciudad_id' => $ciudadId !== null && $ciudadId !== '' ? (int) $ciudadId : null,
        ];
    }

    /** @return array{id:int,username:string,rol:string,ciudad_id:int|null} */
    public static function require(): array
    {
        $user = self::user();
        if ($user === null) {
            throw new HttpException(401, 'UNAUTHORIZED', 'Debes iniciar sesión.');
        }

        if ($user['rol'] === 'editor' && $user['ciudad_id'] === null) {
            throw new HttpException(403, 'FORBIDDEN', 'El editor no tiene ciudad asignada.');
        }

        return $user;
    }

    /** @return array{id:int,username:string,rol:string,ciudad_id:int|null} */
    public static function requireAdmin(): array
    {
        $user = self::require();
        if ($user['rol'] !== 'admin') {
            throw new HttpException(403, 'FORBIDDEN', 'Se requiere rol administrador.');
        }
        return $user;
    }

    /** @param array{id:int,username:string,rol:string,ciudad_id:int|null} $user */
    public static function login(array $user): void
    {
        self::start();
        session_regenerate_id(true);
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['username'] = $user['username'];
        $_SESSION['rol'] = $user['rol'];
        $_SESSION['ciudad_id'] = $user['ciudad_id'];
    }

    public static function logout(): void
    {
        self::start();
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $params = session_get_cookie_params();
            setcookie(session_name(), '', [
                'expires' => time() - 42000,
                'path' => $params['path'] ?? '/',
                'domain' => $params['domain'] ?? '',
                'secure' => (bool) ($params['secure'] ?? false),
                'httponly' => (bool) ($params['httponly'] ?? true),
                'samesite' => $params['samesite'] ?? 'Lax',
            ]);
        }
        session_destroy();
    }
}
