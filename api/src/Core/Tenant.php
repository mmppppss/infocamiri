<?php

declare(strict_types=1);

namespace App\Core;

use App\Repositories\CityRepository;

final class Tenant
{
    /** @var array<string, mixed>|null */
    private static ?array $city = null;
    private static bool $resolved = false;

    public static function resolveAndStore(Request $request): void
    {
        if (self::$resolved) {
            return;
        }
        self::$resolved = true;

        // Cuando el API y el sitio están en dominios distintos, el navegador
        // no puede mandar el Host de la ciudad: el frontend envía la ciudad en
        // `X-City` (o `?ciudad=`). Si no llega, se mantiene la resolución por
        // Host/subdominio del mismo origen.
        $requested = strtolower(trim($request->header('X-City')));
        if ($requested === '') {
            $requested = strtolower(trim((string) $request->query('ciudad', '')));
        }
        if ($requested !== '') {
            if (preg_match('/^[a-z0-9][a-z0-9-]{0,59}$/', $requested) !== 1) {
                throw new HttpException(404, 'CITY_NOT_FOUND', 'Ciudad no encontrada o inactiva.');
            }
            self::$city = self::findCity($requested);
            return;
        }

        self::$city = self::resolve($request->host());
    }

    /** @return array<string, mixed>|null */
    public static function city(): ?array
    {
        return self::$city;
    }

    /** @return array<string, mixed> */
    public static function require(): array
    {
        if (self::$city === null) {
            throw new HttpException(404, 'CITY_NOT_FOUND', 'Ciudad no encontrada o inactiva.');
        }
        return self::$city;
    }

    /** @return array<string, mixed>|null */
    public static function resolve(string $host): ?array
    {
        $host = strtolower(trim($host));
        $host = explode(':', $host)[0];
        $host = preg_replace('/^www\./', '', $host) ?? $host;

        $baseDomain = strtolower(trim(Config::get('BASE_DOMAIN', 'localhost')));
        $defaultCity = trim(Config::get('DEFAULT_CITY', ''));

        if ($host === '' || $host === $baseDomain || $host === 'www.' . $baseDomain) {
            if ($defaultCity !== '' && in_array($host, ['localhost', '127.0.0.1', $baseDomain], true)) {
                // root/base domain: no tenant by default, except local default only for localhost
            }
            return null;
        }

        // Localhost / 127.0.0.1 direct access uses DEFAULT_CITY
        if (in_array($host, ['localhost', '127.0.0.1'], true)) {
            if ($defaultCity === '') {
                return null;
            }
            return self::findCity($defaultCity);
        }

        if ($baseDomain !== '' && str_ends_with($host, '.' . $baseDomain)) {
            $sub = substr($host, 0, -strlen('.' . $baseDomain));
            $sub = preg_replace('/^www\./', '', $sub) ?? $sub;
            if ($sub === '' || str_contains($sub, '.')) {
                return null;
            }
            // panel is not a city tenant
            if ($sub === 'panel' || $sub === 'api') {
                return null;
            }
            return self::findCity($sub);
        }

        // If host doesn't match base domain but DEFAULT_CITY is set and we're local-ish, try default
        if ($defaultCity !== '' && $baseDomain === 'localhost') {
            return self::findCity($defaultCity);
        }

        return null;
    }

    /** @return array<string, mixed>|null */
    private static function findCity(string $slug): ?array
    {
        $repo = new CityRepository();
        $city = $repo->findActiveBySlug($slug);
        if ($city === null) {
            throw new HttpException(404, 'CITY_NOT_FOUND', 'Ciudad no encontrada o inactiva.');
        }
        return $city;
    }

    public static function reset(): void
    {
        self::$city = null;
        self::$resolved = false;
    }
}
