<?php

declare(strict_types=1);

namespace App\Core;

final class Docs
{
    /** @param list<Route> $routes */
    public static function render(array $routes): string
    {
        $lines = [];
        $lines[] = 'NotiRed API v1';
        $lines[] = '==============';
        $lines[] = '';
        $lines[] = 'API REST multi-ciudad para NotiRed.';
        $lines[] = 'La ciudad se resuelve por subdominio (Host):';
        $lines[] = '  camiri.notired.com   -> camiri';
        $lines[] = '  robore.notired.com   -> robore';
        $lines[] = '  camiri.localhost     -> camiri (local)';
        $lines[] = '  localhost            -> DEFAULT_CITY (local)';
        $lines[] = '';
        $lines[] = 'Si el API está en otro dominio, envía la ciudad explícitamente:';
        $lines[] = '  ?ciudad=camiri       (query, petición CORS simple sin preflight)';
        $lines[] = '  X-City: camiri       (cabecera, requiere preflight)';
        $lines[] = '';
        $lines[] = 'Formato:';
        $lines[] = '  - JSON en /api/v1/* (excepto esta documentación)';
        $lines[] = '  - Esta documentación: text/plain; charset=utf-8';
        $lines[] = '  - Fechas en ISO 8601 (UTC)';
        $lines[] = '';
        $lines[] = 'Autenticación:';
        $lines[] = '  Sesión por cookie (PHP session).';
        $lines[] = '  POST /api/v1/login   -> inicia sesión';
        $lines[] = '  POST /api/v1/logout  -> cierra sesión';
        $lines[] = '  GET  /api/v1/me      -> usuario actual';
        $lines[] = '';
        $lines[] = 'Roles:';
        $lines[] = '  admin  -> global (ciudad_id NULL), gestiona todo';
        $lines[] = '  editor -> solo su ciudad; puede publicar en su ciudad';
        $lines[] = '';
        $lines[] = 'Endpoints:';
        $lines[] = '';

        $groups = [
            'Documentación' => [],
            'Público' => [],
            'Autenticación' => [],
            'Administración' => [],
        ];

        foreach ($routes as $route) {
            $line = sprintf('  %-6s %-35s %s', $route->method, $route->path, $route->description);
            $meta = [];
            if ($route->auth) {
                $meta[] = 'auth';
            }
            if ($route->admin) {
                $meta[] = 'admin';
            }
            if ($route->tenant) {
                $meta[] = 'tenant';
            }
            if ($route->query !== []) {
                $meta[] = 'query: ' . implode(', ', $route->query);
            }
            if ($meta !== []) {
                $line .= ' [' . implode(' | ', $meta) . ']';
            }

            if (str_starts_with($route->path, '/api/v1/admin')) {
                $groups['Administración'][] = $line;
            } elseif (str_starts_with($route->path, '/api/v1/login') || str_starts_with($route->path, '/api/v1/logout') || str_starts_with($route->path, '/api/v1/me')) {
                $groups['Autenticación'][] = $line;
            } elseif (str_starts_with($route->path, '/api/v1/')) {
                $groups['Público'][] = $line;
            } else {
                $groups['Documentación'][] = $line;
            }
        }

        foreach ($groups as $name => $items) {
            if ($items === []) {
                continue;
            }
            $lines[] = $name . ':';
            foreach ($items as $item) {
                $lines[] = $item;
            }
            $lines[] = '';
        }

        $lines[] = 'Ejemplos:';
        $lines[] = '  curl http://127.0.0.1:8000/';
        $lines[] = '  curl -H "Host: camiri.localhost" http://127.0.0.1:8000/api/v1/site';
        $lines[] = '  curl -H "Host: camiri.localhost" http://127.0.0.1:8000/api/v1/articles?page=1&per_page=20';
        $lines[] = '  curl -H "Host: robore.localhost" http://127.0.0.1:8000/api/v1/articles?scope=nacional';
        $lines[] = '  curl "https://notired.alwaysdata.net/api/v1/articles?ciudad=camiri"';
        $lines[] = '  curl -i -c cookies.txt -X POST http://127.0.0.1:8000/api/v1/login \\';
        $lines[] = '    -H "Content-Type: application/json" \\';
        $lines[] = '    -d \'{"username":"editor_camiri","password":"cambiar_esto_ya"}\'';
        $lines[] = '  curl -b cookies.txt http://127.0.0.1:8000/api/v1/me';
        $lines[] = '';
        $lines[] = 'Formato de error:';
        $lines[] = '  {';
        $lines[] = '    "error": {';
        $lines[] = '      "code": "VALIDATION_ERROR",';
        $lines[] = '      "message": "Datos inválidos.",';
        $lines[] = '      "details": {"campo": "mensaje"}';
        $lines[] = '    }';
        $lines[] = '  }';
        $lines[] = '';
        $lines[] = 'Notas:';
        $lines[] = '  - ciudad_id NULL = contenido nacional (visible en todas las ciudades).';
        $lines[] = '  - prioridad de anuncios: 1 = mayor prioridad.';
        $lines[] = '  - slug de artículo: único global.';
        $lines[] = '';

        return implode("\n", $lines);
    }
}
