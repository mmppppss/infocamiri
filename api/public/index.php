<?php

declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap.php';

use App\Core\Request;
use App\Core\Response;
use App\Core\Router;

api_cors_headers();

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if ($method === 'OPTIONS') {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $allowed = array_filter(array_map('trim', explode(',', App\Core\Config::get('CORS_ALLOWED_ORIGINS', ''))));
    if (is_string($origin) && $origin !== '' && in_array($origin, $allowed, true)) {
        http_response_code(204);
        exit;
    }
    // Even without CORS origin, respond 204 for OPTIONS to be safe.
    http_response_code(204);
    exit;
}

$request = Request::fromGlobals();
$routes = require dirname(__DIR__) . '/routes.php';
$router = new Router($routes);

try {
    $router->dispatch($request);
} catch (App\Core\HttpException $e) {
    Response::error($e->getStatus(), $e->getErrorCode(), $e->getMessage(), $e->getDetails());
} catch (Throwable $e) {
    error_log('Unhandled error: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
    Response::error(500, 'INTERNAL_ERROR', 'Error interno del servidor.');
}
