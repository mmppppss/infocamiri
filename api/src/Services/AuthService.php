<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\Auth;
use App\Core\Config;
use App\Core\HttpException;
use App\Repositories\UserRepository;

final class AuthService
{
    public function __construct(private readonly UserRepository $users)
    {
    }

    /**
     * @return array{id:int,username:string,rol:string,ciudad_id:int|null}
     */
    public function login(string $username, string $password, string $ip): array
    {
        $this->assertNotRateLimited($username, $ip);

        $user = $this->users->findByUsername($username);
        if ($user === null || (int) ($user['activo'] ?? 0) !== 1) {
            $this->recordFailure($username, $ip);
            throw new HttpException(401, 'UNAUTHORIZED', 'Credenciales inválidas.');
        }

        $hash = (string) ($user['password'] ?? '');
        if (!password_verify($password, $hash)) {
            $this->recordFailure($username, $ip);
            throw new HttpException(401, 'UNAUTHORIZED', 'Credenciales inválidas.');
        }

        $this->clearFailures($username, $ip);

        $authUser = [
            'id' => (int) $user['id'],
            'username' => (string) $user['username'],
            'rol' => (string) $user['rol'],
            'ciudad_id' => $user['ciudad_id'] !== null ? (int) $user['ciudad_id'] : null,
        ];

        if ($authUser['rol'] === 'editor' && $authUser['ciudad_id'] === null) {
            throw new HttpException(403, 'FORBIDDEN', 'El editor no tiene ciudad asignada.');
        }

        Auth::login($authUser);
        return $authUser;
    }

    public function logout(): void
    {
        Auth::logout();
    }

    private function attemptsFile(): string
    {
        return API_BASE_PATH . '/storage/login_attempts.json';
    }

    /** @return array<string, list<int>> */
    private function readAttempts(): array
    {
        $file = $this->attemptsFile();
        if (!is_file($file)) {
            return [];
        }
        $content = file_get_contents($file);
        if (!is_string($content) || trim($content) === '') {
            return [];
        }
        $decoded = json_decode($content, true);
        return is_array($decoded) ? $decoded : [];
    }

    /** @param array<string, list<int>> $data */
    private function writeAttempts(array $data): void
    {
        $file = $this->attemptsFile();
        $dir = dirname($file);
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        $fp = fopen($file, 'c+');
        if ($fp === false) {
            return;
        }
        try {
            if (flock($fp, LOCK_EX)) {
                ftruncate($fp, 0);
                rewind($fp);
                fwrite($fp, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
                fflush($fp);
                flock($fp, LOCK_UN);
            }
        } finally {
            fclose($fp);
        }
    }

    private function key(string $username, string $ip): string
    {
        return mb_strtolower(trim($username)) . '|' . $ip;
    }

    private function assertNotRateLimited(string $username, string $ip): void
    {
        $data = $this->readAttempts();
        $key = $this->key($username, $ip);
        $now = time();
        $window = 15 * 60;
        $attempts = array_values(array_filter(
            array_map('intval', $data[$key] ?? []),
            static fn (int $ts): bool => $ts >= ($now - $window)
        ));
        $data[$key] = $attempts;
        $this->writeAttempts($data);

        if (count($attempts) >= 5) {
            throw new HttpException(429, 'RATE_LIMITED', 'Demasiados intentos. Intenta más tarde.');
        }
    }

    private function recordFailure(string $username, string $ip): void
    {
        $data = $this->readAttempts();
        $key = $this->key($username, $ip);
        $now = time();
        $window = 15 * 60;
        $attempts = array_values(array_filter(
            array_map('intval', $data[$key] ?? []),
            static fn (int $ts): bool => $ts >= ($now - $window)
        ));
        $attempts[] = $now;
        $data[$key] = $attempts;
        $this->writeAttempts($data);
    }

    private function clearFailures(string $username, string $ip): void
    {
        $data = $this->readAttempts();
        $key = $this->key($username, $ip);
        if (isset($data[$key])) {
            unset($data[$key]);
            $this->writeAttempts($data);
        }
    }
}
