<?php

declare(strict_types=1);

/**
 * Shell del sitio público.
 *
 * En producción, .htaccess manda aquí todo lo que no es un archivo real ni
 * /api/ ni /panel/. Este archivo:
 *   1. sirve los estáticos del build (assets/, brand/, media/…);
 *   2. resuelve la ciudad por Host (Tenant) y el artículo por slug;
 *   3. genera el HTML con <title>, Open Graph, Twitter Card y JSON-LD;
 *   4. deja el <div id="root"> y el bundle para que React hidrate el resto.
 *
 * La identidad visible (nombre, colores, logo) sale de la ciudad. Los textos
 * base y las redes salen de site.config.json, que sigue siendo la identidad
 * global de reserva.
 */

use App\Core\Config;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Tenant;
use App\Repositories\ArticleRepository;
use App\Repositories\CityRepository;

$enApi = is_file(__DIR__ . '/bootstrap.php');
$apiDir = $enApi ? __DIR__ : __DIR__ . '/api';
$raiz = $enApi ? dirname(__DIR__) : __DIR__;

require_once $apiDir . '/bootstrap.php';
require_once $apiDir . '/config/site.php';

/* ── Utilidades ──────────────────────────────────────────────────────────── */

function h(mixed $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES, 'UTF-8');
}

function absolute_url(string $base, string $path): string
{
    if ($path === '') {
        return $base;
    }
    if (preg_match('#^https?://#i', $path) === 1) {
        return $path;
    }
    return rtrim($base, '/') . '/' . ltrim($path, '/');
}

/**
 * URL absoluta de una imagen del artículo/ciudad. Las rutas bajo `media/`
 * pueden vivir en otro dominio (el del API): si MEDIA_URL de api/.env es
 * absoluta se usa esa base; el resto de recursos propios (/brand/…) sigue el
 * dominio público actual.
 */
function media_absolute_url(string $siteBase, string $path): string
{
    $path = trim($path);
    if ($path === '') {
        return '';
    }
    if (preg_match('#^https?://#i', $path) === 1) {
        return $path;
    }

    $normalized = ltrim($path, '/');
    if (str_starts_with($normalized, 'media/')) {
        $mediaBase = rtrim(Config::get('MEDIA_URL', '/media'), '/');
        if (preg_match('#^https?://#i', $mediaBase) === 1) {
            return $mediaBase . '/' . substr($normalized, strlen('media/'));
        }
    }

    return absolute_url($siteBase, $path);
}

/** @return array{0:int,1:int,2:int} */
function theme_hex_rgb(string $hex): array
{
    $clean = ltrim(trim($hex), '#');
    if (strlen($clean) === 3) {
        $clean = $clean[0] . $clean[0] . $clean[1] . $clean[1] . $clean[2] . $clean[2];
    }
    if (preg_match('/^[0-9a-fA-F]{6}$/', $clean) !== 1) {
        return [2, 132, 199];
    }
    return [
        (int) hexdec(substr($clean, 0, 2)),
        (int) hexdec(substr($clean, 2, 2)),
        (int) hexdec(substr($clean, 4, 2)),
    ];
}

/** @param array{0:int,1:int,2:int} $rgb */
function theme_rgb_hex(array $rgb): string
{
    return sprintf(
        '#%02x%02x%02x',
        max(0, min(255, (int) round($rgb[0]))),
        max(0, min(255, (int) round($rgb[1]))),
        max(0, min(255, (int) round($rgb[2])))
    );
}

/**
 * @param array{0:int,1:int,2:int} $a
 * @param array{0:int,1:int,2:int} $b
 * @return array{0:int,1:int,2:int}
 */
function theme_mix(array $a, array $b, float $amount): array
{
    $weight = max(0.0, min(1.0, $amount));
    return [
        (int) round($a[0] + ($b[0] - $a[0]) * $weight),
        (int) round($a[1] + ($b[1] - $a[1]) * $weight),
        (int) round($a[2] + ($b[2] - $a[2]) * $weight),
    ];
}

/** @param array{0:int,1:int,2:int} $rgb */
function theme_luminance(array $rgb): float
{
    $channel = static function (int $value): float {
        $s = $value / 255;
        return $s <= 0.03928 ? $s / 12.92 : (($s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * $channel($rgb[0]) + 0.7152 * $channel($rgb[1]) + 0.0722 * $channel($rgb[2]);
}

/** @param array{0:int,1:int,2:int} $rgb */
function theme_rgba(array $rgb, float $alpha): string
{
    return sprintf('rgba(%d, %d, %d, %s)', $rgb[0], $rgb[1], $rgb[2], rtrim(rtrim(number_format($alpha, 3, '.', ''), '0'), '.'));
}

/**
 * @param array{0:int,1:int,2:int} $rgb
 * @return array{0:int,1:int,2:int}
 */
function theme_readable(array $rgb): array
{
    $out = $rgb;
    $guard = 0;
    while (theme_luminance($out) > 0.5 && $guard < 12) {
        $out = theme_mix($out, [0, 0, 0], 0.12);
        $guard++;
    }
    return $out;
}

/** @param array{0:int,1:int,2:int} $rgb */
function theme_on_color(array $rgb): string
{
    $l = theme_luminance($rgb);
    $dark = ($l + 0.05) / 0.05;
    $light = 1.05 / ($l + 0.05);
    return $dark >= $light ? '#0b0b0b' : '#ffffff';
}

/** @param array{0:int,1:int,2:int} $primary @param array{0:int,1:int,2:int} $secondary */
function theme_texture(array $primary, array $secondary): string
{
    $spots = [
        [26, 14, 18, 0.14],
        [34, 82, 8, 0.12],
        [30, 44, 52, 0.09],
        [22, 92, 62, 0.12],
        [38, 6, 78, 0.08],
        [18, 66, 88, 0.10],
        [24, 30, 34, 0.06],
        [28, 72, 38, 0.10],
    ];
    $parts = [];
    foreach ($spots as $index => $spot) {
        [$size, $x, $y, $alpha] = $spot;
        $color = $index % 2 === 0 ? $primary : $secondary;
        $parts[] = sprintf(
            'radial-gradient(%1$drem %1$drem at %2$d%% %3$d%%, %4$s, transparent 65%%)',
            $size,
            $x,
            $y,
            theme_rgba($color, (float) $alpha)
        );
    }
    return implode(', ', $parts);
}

function theme_css(string $primaryHex, string $secondaryHex): string
{
    $primary = theme_hex_rgb($primaryHex);
    $secondary = theme_hex_rgb($secondaryHex);
    $white = [255, 255, 255];
    $accent = theme_readable($primary);
    $accent2 = theme_readable($secondary);

    $vars = [
        '--accent' => theme_rgb_hex($accent),
        '--accent-2' => theme_rgb_hex($accent2),
        '--accent-cool' => theme_rgb_hex(theme_mix($primary, $white, 0.35)),
        '--ring' => theme_rgb_hex($accent),
        '--border' => theme_rgba($primary, 0.16),
        '--border-strong' => theme_rgba($primary, 0.32),
        '--glass-border' => theme_rgba($primary, 0.14),
        '--bg-header' => theme_rgba($primary, 0.18),
        '--bg-soft' => theme_rgb_hex(theme_mix($primary, $white, 0.92)),
        '--bg-deeper' => theme_rgb_hex(theme_mix($primary, $white, 0.84)),
        '--bg-texture' => theme_texture($primary, $secondary),
        '--on-accent' => theme_on_color($accent),
        '--on-accent-2' => theme_on_color($accent2),
    ];

    $css = ':root{';
    foreach ($vars as $name => $value) {
        $css .= $name . ':' . $value . ';';
    }
    return $css . '}';
}

/* ── Ruta y estáticos ────────────────────────────────────────────────────── */

$requestPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$enlace = trim(rawurldecode(is_string($requestPath) ? $requestPath : '/'), '/');

$mimeTypes = [
    'js' => 'application/javascript; charset=utf-8',
    'css' => 'text/css; charset=utf-8',
    'png' => 'image/png',
    'jpg' => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'webp' => 'image/webp',
    'avif' => 'image/avif',
    'gif' => 'image/gif',
    'svg' => 'image/svg+xml',
    'ico' => 'image/x-icon',
    'json' => 'application/json',
    'woff' => 'font/woff',
    'woff2' => 'font/woff2',
    'txt' => 'text/plain; charset=utf-8',
    'xml' => 'application/xml',
    'webmanifest' => 'application/manifest+json',
];

if ($enlace === 'sitemap.xml') {
    require $apiDir . '/sitemap.php';
    exit;
}

if ($enlace === 'robots.txt') {
    $robots = $raiz . '/robots.txt';
    header('Content-Type: text/plain; charset=utf-8');
    header('Cache-Control: public, max-age=3600');
    if (is_file($robots)) {
        readfile($robots);
        exit;
    }
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $host = (string) ($_SERVER['HTTP_HOST'] ?? 'localhost');
    echo "User-agent: *\n";
    echo "Allow: /\n";
    echo "Disallow: /panel/\n";
    echo "Disallow: /api/\n";
    echo "\nSitemap: " . $scheme . '://' . $host . "/sitemap.xml\n";
    exit;
}

// Solo se sirven extensiones conocidas: nunca el código PHP ni un .env.
if ($enlace !== '' && !str_contains(str_replace('\\', '/', $enlace), '..')) {
    foreach ([$raiz, $raiz . '/dist', $raiz . '/public'] as $base) {
        $path = $base . '/' . $enlace;
        if (!is_file($path)) {
            continue;
        }
        $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
        if (!isset($mimeTypes[$ext])) {
            continue;
        }
        header('Content-Type: ' . $mimeTypes[$ext]);
        header('X-Content-Type-Options: nosniff');
        if ($ext === 'woff' || $ext === 'woff2'
            || in_array($ext, ['png', 'jpg', 'jpeg', 'webp', 'avif', 'gif'], true)
        ) {
            header('Cache-Control: public, max-age=31536000, immutable');
        }
        readfile($path);
        exit;
    }
}

/* ── Ciudad y artículo ───────────────────────────────────────────────────── */

$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
if (strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https') {
    $scheme = 'https';
}
$host = (string) ($_SERVER['HTTP_HOST'] ?? 'localhost');
$host = preg_replace('/[^a-zA-Z0-9.:\-\[\]]/', '', $host) ?: 'localhost';
$baseUrl = $scheme . '://' . $host;

$city = null;
$tenantError = null;
try {
    $request = Request::fromGlobals();
    Tenant::resolveAndStore($request);
    $city = Tenant::city();
} catch (HttpException $e) {
    $tenantError = $e;
} catch (Throwable $e) {
    error_log('site.php tenant: ' . $e->getMessage());
    $tenantError = $e;
}

if ($city === null && $tenantError === null) {
    $defaultSlug = trim(Config::get('DEFAULT_CITY', ''));
    if ($defaultSlug !== '') {
        try {
            $city = (new CityRepository())->findActiveBySlug($defaultSlug);
        } catch (Throwable $e) {
            error_log('site.php default city: ' . $e->getMessage());
        }
    }
}

$siteName = (string) ($city['nombre'] ?? '');
if ($siteName === '') {
    $siteName = Site::nombre() !== '' ? Site::nombre() : 'NotiRed';
}

$titleTemplate = (string) Site::get('tituloPlantilla', '');
$descriptionTemplate = (string) Site::get('descripcionPlantilla', '');
$siteTitle = $titleTemplate !== ''
    ? str_replace('{nombre}', $siteName, $titleTemplate)
    : $siteName . ' - Noticias';
$siteDescription = $descriptionTemplate !== ''
    ? str_replace('{nombre}', $siteName, $descriptionTemplate)
    : (string) Site::get('descripcion', '');

$primary = (string) (($city['color_primary'] ?? '') !== '' ? $city['color_primary'] : Site::get('themeColor', '#0284c7'));
$secondary = (string) (($city['color_secondary'] ?? '') !== '' ? $city['color_secondary'] : Site::get('colorSecundario', '#0ea5e9'));

$logoPath = (string) (($city['logo_url'] ?? '') !== '' ? $city['logo_url'] : Site::get('imagenPorDefecto', '/brand/logo.webp'));
$logo = media_absolute_url($baseUrl, $logoPath);
$favicon = media_absolute_url($baseUrl, (string) Site::get('favicon', '/brand/favicon.webp'));
$shareImage = media_absolute_url($baseUrl, (string) Site::get('imagenCompartir', '/brand/logo-og.webp'));

$esPortada = ($enlace === '' || $enlace === 'index.html');
$es404 = $tenantError !== null;
$articulo = null;

if (!$esPortada && !$es404) {
    if ($city === null) {
        $es404 = true;
    } else {
        try {
            $articulo = (new ArticleRepository())->findPublicBySlug($enlace, (int) $city['id']);
        } catch (Throwable $e) {
            error_log('site.php articulo: ' . $e->getMessage());
        }
        if ($articulo === null) {
            $es404 = true;
        }
    }
}

$idioma = (string) Site::get('idioma', 'es');
$locale = (string) Site::get('locale', 'es_BO');
$autor = $siteName;
$categoria = '';
$fecha = date('c');
$fechaMod = $fecha;
$url = $baseUrl . '/';
$imagen = $shareImage;
$titulo = $siteTitle;
$descripcion = $siteDescription;

if ($es404) {
    http_response_code(404);
    $titulo = 'Página no encontrada';
    $descripcion = 'La página que buscas no existe o fue movida.';
    $url = $baseUrl . '/' . $enlace;
} elseif (!$esPortada && $articulo !== null) {
    $titulo = (string) $articulo['titulo'];
    $descripcion = trim((string) ($articulo['descripcion'] ?? ''));
    if ($descripcion === '') {
        $descripcion = mb_substr(trim(strip_tags((string) ($articulo['contenido'] ?? ''))), 0, 155);
    }
    $url = $baseUrl . '/' . rawurlencode((string) $articulo['enlace']);
    $imagen = (string) ($articulo['img'] ?? '') !== ''
        ? media_absolute_url($baseUrl, (string) $articulo['img'])
        : $shareImage;
    $autor = (string) ($articulo['autor'] ?? '') !== '' ? (string) $articulo['autor'] : $siteName;
    $categoria = (string) ($articulo['categoria_nombre'] ?? '');
    $fecha = !empty($articulo['published_at'])
        ? date('c', strtotime((string) $articulo['published_at']))
        : date('c');
    $fechaMod = !empty($articulo['updated_at'])
        ? date('c', strtotime((string) $articulo['updated_at']))
        : $fecha;
}

$descripcion = mb_substr($descripcion, 0, 160);

$keywords = trim((string) Site::get('keywords', ''));
$keywords = $siteName . ($keywords !== '' ? ', ' . $keywords : '');

/* ── Dimensiones de la imagen social ─────────────────────────────────────── */

$imgAncho = 0;
$imgAlto = 0;
$imgTipo = '';

if ($imagen !== '' && str_starts_with($imagen, $baseUrl . '/') && function_exists('getimagesize')) {
    $relImagen = rawurldecode(substr($imagen, strlen($baseUrl) + 1));
    foreach ([$raiz . '/' . $relImagen, $raiz . '/dist/' . $relImagen, $raiz . '/public/' . $relImagen] as $candidato) {
        if (!is_file($candidato)) {
            continue;
        }
        $info = @getimagesize($candidato);
        if (is_array($info)) {
            $imgAncho = (int) $info[0];
            $imgAlto = (int) $info[1];
            $imgTipo = (string) ($info['mime'] ?? '');
        }
        break;
    }
}

/* ── JSON-LD ─────────────────────────────────────────────────────────────── */

$redes = array_values((array) Site::get('redes', []));
$grafoLd = [];

if (!$es404 && $esPortada) {
    $grafoLd = [
        '@context' => 'https://schema.org',
        '@graph' => [
            [
                '@type' => 'WebSite',
                '@id' => $baseUrl . '/#website',
                'url' => $baseUrl . '/',
                'name' => $siteTitle,
                'inLanguage' => $idioma,
                'description' => $descripcion,
            ],
            [
                '@type' => 'Organization',
                '@id' => $baseUrl . '/#organization',
                'name' => $siteName,
                'url' => $baseUrl . '/',
                'logo' => $logo,
                'sameAs' => $redes,
            ],
        ],
    ];
} elseif (!$es404 && $articulo !== null) {
    $grafoLd = [
        '@context' => 'https://schema.org',
        '@graph' => [
            [
                '@type' => 'NewsArticle',
                '@id' => $url,
                'headline' => $titulo,
                'description' => $descripcion,
                'url' => $url,
                'inLanguage' => $idioma,
                'datePublished' => $fecha,
                'dateModified' => $fechaMod,
                'mainEntityOfPage' => ['@type' => 'WebPage', '@id' => $url],
                'author' => ['@type' => 'Person', 'name' => $autor],
                'publisher' => [
                    '@type' => 'Organization',
                    'name' => $siteName,
                    'url' => $baseUrl . '/',
                    'logo' => ['@type' => 'ImageObject', 'url' => $logo],
                ],
                'image' => [$imagen],
                'articleSection' => $categoria,
            ],
            [
                '@type' => 'BreadcrumbList',
                'itemListElement' => [
                    [
                        '@type' => 'ListItem',
                        'position' => 1,
                        'name' => 'Inicio',
                        'item' => $baseUrl . '/',
                    ],
                    [
                        '@type' => 'ListItem',
                        'position' => 2,
                        'name' => $titulo,
                        'item' => $url,
                    ],
                ],
            ],
            [
                '@type' => 'Organization',
                '@id' => $baseUrl . '/#organization',
                'name' => $siteName,
                'url' => $baseUrl . '/',
                'logo' => $logo,
                'sameAs' => $redes,
            ],
        ],
    ];
}

/* ── Bundle de Vite ──────────────────────────────────────────────────────── */

$entry = null;
$cssList = [];

foreach ([$raiz . '/dist/.vite/manifest.json', $raiz . '/.vite/manifest.json'] as $manifiesto) {
    if (!is_file($manifiesto)) {
        continue;
    }
    $manifest = json_decode((string) file_get_contents($manifiesto), true);
    if (is_array($manifest)) {
        $entry = $manifest['index.html']['file'] ?? null;
        $cssList = $manifest['index.html']['css'] ?? [];
        break;
    }
}

if ($entry === null) {
    $jsCandidates = glob($raiz . '/dist/assets/index-*.js') ?: glob($raiz . '/assets/index-*.js');
    if (!empty($jsCandidates)) {
        $entry = 'assets/' . basename($jsCandidates[0]);
        foreach (glob($raiz . '/dist/assets/index-*.css') ?: glob($raiz . '/assets/index-*.css') as $css) {
            $cssList[] = 'assets/' . basename($css);
        }
    }
}

/* ── Respuesta ───────────────────────────────────────────────────────────── */

header('Content-Type: text/html; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-cache');

if ($es404) {
    header('X-Robots-Tag: noindex, follow');
}

$themeCss = theme_css($primary, $secondary);
$tituloDocumento = $es404
    ? $titulo . ' · ' . $siteName
    : ($esPortada ? $siteTitle : $titulo . ' | ' . $siteName);
?>
<!DOCTYPE html>
<html lang="<?= h($idioma) ?>">

<head>
	<meta charset="UTF-8" />
	<title><?= h($tituloDocumento) ?></title>
	<meta name="description" content="<?= h($descripcion) ?>" />
	<meta name="robots" content="<?= $es404 ? 'noindex, follow' : 'index, follow, max-image-preview:large' ?>" />
	<meta name="author" content="<?= h($autor) ?>" />
	<meta name="viewport" content="width=device-width, initial-scale=1.0" />
	<meta name="theme-color" content="<?= h($primary) ?>" />

	<!-- Open Graph -->
	<meta property="og:site_name" content="<?= h($siteName) ?>" />
	<meta property="og:title" content="<?= h($titulo) ?>" />
	<meta property="og:description" content="<?= h($descripcion) ?>" />
	<meta property="og:type" content="<?= $es404 || $esPortada ? 'website' : 'article' ?>" />
	<meta property="og:url" content="<?= h($url) ?>" />
	<meta property="og:image" content="<?= h($imagen) ?>" />
	<meta property="og:image:alt" content="<?= h($descripcion) ?>" />
	<?php if ($imgAncho > 0 && $imgAlto > 0): ?>
	<meta property="og:image:width" content="<?= h($imgAncho) ?>" />
	<meta property="og:image:height" content="<?= h($imgAlto) ?>" />
	<?php endif; ?>
	<?php if ($imgTipo !== ''): ?>
	<meta property="og:image:type" content="<?= h($imgTipo) ?>" />
	<?php endif; ?>
	<meta property="og:locale" content="<?= h($locale) ?>" />
	<?php if (!$es404 && !$esPortada): ?>
	<meta property="article:published_time" content="<?= h($fecha) ?>" />
	<meta property="article:modified_time" content="<?= h($fechaMod) ?>" />
	<meta property="article:author" content="<?= h($autor) ?>" />
	<meta property="article:section" content="<?= h($categoria) ?>" />
	<?php if ($categoria !== ''): ?>
	<meta property="article:tag" content="<?= h($categoria) ?>" />
	<?php endif; ?>
	<?php endif; ?>

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="<?= h($titulo) ?>" />
	<meta name="twitter:description" content="<?= h($descripcion) ?>" />
	<meta name="twitter:image" content="<?= h($imagen) ?>" />
	<meta name="twitter:image:alt" content="<?= h($descripcion) ?>" />
	<?php if (Site::get('twitter', '') !== ''): ?>
	<meta name="twitter:site" content="<?= h(Site::get('twitter')) ?>" />
	<?php endif; ?>

	<meta name="keywords" content="<?= h($keywords) ?>" />
	<link rel="canonical" href="<?= h($url) ?>" />
	<link rel="icon" href="<?= h($favicon) ?>" />
	<link rel="sitemap" type="application/xml" href="/sitemap.xml" />

	<?php if (!empty($grafoLd)): ?>
	<script type="application/ld+json"><?= json_encode($grafoLd, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_INVALID_UTF8_SUBSTITUTE) ?></script>
	<?php endif; ?>

	<?php foreach ($cssList as $css): ?>
	<link rel="stylesheet" href="/<?= h($css) ?>">
	<?php endforeach; ?>
	<style><?= $themeCss ?></style>
</head>

<body>
	<div id="root"></div>
	<?php if ($entry !== null): ?>
	<script type="module" crossorigin src="/<?= h($entry) ?>"></script>
	<?php endif; ?>
</body>

</html>
