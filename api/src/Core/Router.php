<?php

declare(strict_types=1);

namespace App\Core;

final class Router
{
    /** @var list<Route> */
    private array $routes = [];

    /** @param list<Route> $routes */
    public function __construct(array $routes)
    {
        $this->routes = $routes;
    }

    /** @return list<Route> */
    public function routes(): array
    {
        return $this->routes;
    }

    public function dispatch(Request $request): void
    {
        $method = $request->method();
        $path = $this->normalizePath($request->path());

        if ($method === 'OPTIONS') {
            $this->handleOptions($path);
            return;
        }

        $pathMatches = [];
        foreach ($this->routes as $route) {
            $params = $this->match($route->path, $path);
            if ($params === null) {
                continue;
            }
            $pathMatches[] = $route;
            if (strtoupper($route->method) !== $method) {
                continue;
            }

            $requestWithParams = $request->withParams($params);

            if ($route->tenant) {
                Tenant::resolveAndStore($requestWithParams);
            }
            if ($route->auth || $route->admin) {
                Auth::require();
            }
            if ($route->admin) {
                Auth::requireAdmin();
            }

            $handler = $route->handler;
            $controllerName = $handler[0];
            $action = $handler[1];
            $controller = new $controllerName();
            $controller->$action($requestWithParams);
            return;
        }

        if ($pathMatches !== []) {
            throw new HttpException(405, 'METHOD_NOT_ALLOWED', 'Método no permitido.');
        }

        throw new HttpException(404, 'NOT_FOUND', 'Ruta no encontrada.');
    }

    /** @return array<string, string>|null */
    private function match(string $routePath, string $requestPath): ?array
    {
        $routePath = $this->normalizePath($routePath);
        $routeParts = explode('/', trim($routePath, '/'));
        $requestParts = explode('/', trim($requestPath, '/'));

        if ($routePath === '/' && $requestPath === '/') {
            return [];
        }

        if (count($routeParts) !== count($requestParts)) {
            return null;
        }

        $params = [];
        foreach ($routeParts as $index => $routePart) {
            $requestPart = $requestParts[$index];
            if (preg_match('/^\{([a-zA-Z_][a-zA-Z0-9_]*)\}$/', $routePart, $matches) === 1) {
                $params[$matches[1]] = urldecode($requestPart);
                continue;
            }
            if ($routePart !== $requestPart) {
                return null;
            }
        }

        return $params;
    }

    private function handleOptions(string $path): void
    {
        $allowed = [];
        foreach ($this->routes as $route) {
            if ($this->match($route->path, $path) !== null) {
                $allowed[] = strtoupper($route->method);
            }
        }
        if ($allowed === []) {
            throw new HttpException(404, 'NOT_FOUND', 'Ruta no encontrada.');
        }
        $allowed = array_values(array_unique(array_merge($allowed, ['OPTIONS'])));
        header('Allow: ' . implode(', ', $allowed));
        http_response_code(204);
    }

    private function normalizePath(string $path): string
    {
        $path = '/' . trim($path, '/');
        return $path === '/' ? '/' : rtrim($path, '/');
    }
}
