<?php

declare(strict_types=1);

use App\Core\Autoload;
use App\Core\Config;
use App\Core\HttpException;
use App\Core\Response;

define('API_BASE_PATH', dirname(__FILE__));

require API_BASE_PATH . '/src/Core/Autoload.php';
Autoload::register(API_BASE_PATH);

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

function api_cors_headers(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if (!is_string($origin) || $origin === '') {
        return;
    }

    $allowed = array_filter(array_map('trim', explode(',', Config::get('CORS_ALLOWED_ORIGINS', ''))));
    if (!in_array($origin, $allowed, true)) {
        return;
    }

    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Headers: Content-Type, Accept, Authorization, X-Requested-With');
    header('Access-Control-Allow-Methods: GET, POST, PATCH, DELETE, OPTIONS');
    header('Vary: Origin');
}
