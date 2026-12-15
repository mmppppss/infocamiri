<?php

declare(strict_types=1);

use App\Core\Autoload;
use App\Core\Config;
use App\Core\HttpException;
use App\Core\Response;

define('API_BASE_PATH', dirname(__FILE__));

require API_BASE_PATH . '/src/Core/Autoload.php';
Autoload::register(API_BASE_PATH);

// Cada parte tiene su propio .env: el API solo lee api/.env.
Config::load(API_BASE_PATH . '/.env');

date_default_timezone_set('UTC');

error_reporting(E_ALL);
ini_set('display_errors', Config::get('APP_ENV', 'local') === 'local' ? '0' : '0');
ini_set('log_errors', '1');

set_error_handler(static function (int $severity, string $message, string $file, int $line): bool {
    if (!(error_reporting() & $severity)) {
        return false;
    }
    throw new ErrorException($message, 0, $severity, $file, $line);
});

set_exception_handler(static function (Throwable $e): void {
    if ($e instanceof HttpException) {
        Response::error($e->getStatus(), $e->getErrorCode(), $e->getMessage(), $e->getDetails());
        return;
    }

    error_log('Unhandled error: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
    Response::error(500, 'INTERNAL_ERROR', 'Error interno del servidor.');
});

/**
 * Normaliza un origen para compararlo con `CORS_ALLOWED_ORIGINS`.
 *
 * El navegador manda `Origin` como `https://host[:puerto]`, sin `/`. Si en el
 * `.env` se copió la URL con barra final, mayúsculas o sin esquema, la
 * comparación exacta fallaba y el navegador bloqueaba la respuesta.
 */
function api_normalize_origin(string $origin): string
{
    $origin = strtolower(trim($origin));
    if ($origin === '') {
        return '';
    }
    if ($origin !== '*' && !str_contains($origin, '://')) {
        $origin = 'https://' . $origin;
    }
    return rtrim($origin, '/');
}

/**
 * Orígenes permitidos desde `CORS_ALLOWED_ORIGINS`.
 *
 * Admite orígenes exactos (`https://camiri.mpps.qzz.io`), comodines de
 * subdominio (`https://*.mpps.qzz.io`) y `*` (se refleja el Origin recibido;
 * nunca se envía `Access-Control-Allow-Origin: *` con credenciales).
 *
 * @return list<string>
 */
function api_allowed_origins(): array
{
    $origins = [];
    foreach (explode(',', Config::get('CORS_ALLOWED_ORIGINS', '')) as $item) {
        $origin = api_normalize_origin((string) $item);
        if ($origin !== '') {
            $origins[] = $origin;
        }
    }
    return $origins;
}

function api_origin_allowed(string $origin): bool
{
    $normalized = api_normalize_origin($origin);
    if ($normalized === '' || preg_match('#^https?://[^/\s]+$#', $normalized) !== 1) {
        return false;
    }

    foreach (api_allowed_origins() as $pattern) {
        if ($pattern === '*' || $pattern === $normalized) {
            return true;
        }
        if (!str_contains($pattern, '*')) {
            continue;
        }
        $regex = '#^' . str_replace('\*', '[a-z0-9-]+', preg_quote($pattern, '#')) . '$#';
        if (preg_match($regex, $normalized) === 1) {
            return true;
        }
    }
    return false;
}

function api_cors_headers(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if (!is_string($origin) || trim($origin) === '') {
        return;
    }

    $origin = api_normalize_origin($origin);
    if (!api_origin_allowed($origin)) {
        return;
    }

    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Headers: Content-Type, Accept, Authorization, X-Requested-With, X-City');
    header('Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS');
    header('Access-Control-Max-Age: 86400');
    header('Vary: Origin');
}
