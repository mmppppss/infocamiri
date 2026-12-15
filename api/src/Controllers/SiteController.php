<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Request;
use App\Core\Response;
use App\Core\Tenant;

final class SiteController
{
    public function health(Request $request): void
    {
        Response::json([
            'data' => [
                'status' => 'ok',
                'service' => 'notired-api',
                'version' => 'v1',
                'time' => gmdate('c'),
            ],
        ]);
    }

    public function show(Request $request): void
    {
        $city = Tenant::require();
        Response::json([
            'data' => [
                'city' => $this->formatCity($city),
            ],
        ]);
    }

    /**
     * @param array<string, mixed> $city
     * @return array<string, mixed>
     */
    private function formatCity(array $city): array
    {
        return [
            'id' => (int) $city['id'],
            'slug' => (string) $city['slug'],
            'nombre' => (string) $city['nombre'],
            'color_primary' => (string) ($city['color_primary'] ?? ''),
            'color_secondary' => (string) ($city['color_secondary'] ?? ''),
            'logo_url' => (string) ($city['logo_url'] ?? ''),
            'whatsapp' => (string) ($city['whatsapp'] ?? ''),
            'activo' => (bool) ((int) ($city['activo'] ?? 0) === 1),
        ];
    }
}
