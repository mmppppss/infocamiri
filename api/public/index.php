<?php

declare(strict_types=1);

require dirname(__DIR__) . '/bootstrap.php';

use App\Core\Request;
use App\Core\Response;
use App\Core\Router;

api_cors_headers();

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
if ($method === 'OPTIONS') {
    // api_cors_headers() ya emitió los encabezados si el origen está permitido.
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
