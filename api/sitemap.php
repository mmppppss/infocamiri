<?php

declare(strict_types=1);

/**
 * sitemap.xml por ciudad.
 *
 * Se genera en el servidor a partir de la ciudad resuelta por Host, así que
 * camiri.*, robore.*, etc. publican solo sus artículos + los nacionales. El
 * shell `api/site.php` hace un require interno de este archivo para que la
 * reescritura del SPA no se lo coma.
 */

use App\Core\Database;
use App\Core\Request;
use App\Core\Tenant;

require_once dirname(__FILE__) . '/bootstrap.php';
require_once dirname(__FILE__) . '/config/site.php';

header('Content-Type: application/xml; charset=utf-8');
header('Cache-Control: public, max-age=3600');

$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
if (strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https') {
    $scheme = 'https';
}
$host = (string) ($_SERVER['HTTP_HOST'] ?? '');
if ($host === '') {
    $host = (string) parse_url(Site::url(), PHP_URL_HOST);
}
$baseUrl = rtrim($scheme . '://' . $host, '/');

$city = null;
try {
    Tenant::resolveAndStore(Request::fromGlobals());
    $city = Tenant::city();
} catch (Throwable $e) {
    error_log('sitemap.php tenant: ' . $e->getMessage());
}

$urls = [
    ['loc' => $baseUrl . '/', 'priority' => '1.0', 'freq' => 'daily'],
];

try {
    $db = Database::connection();
    if ($city !== null) {
        $stmt = $db->prepare(
            "SELECT enlace, created_at, updated_at
             FROM articulos
             WHERE status = 'publicado'
               AND deleted_at IS NULL
               AND (ciudad_id = :city_id OR ciudad_id IS NULL)
             ORDER BY published_at DESC, id DESC"
        );
        $stmt->execute(['city_id' => (int) $city['id']]);
    } else {
        $stmt = $db->query(
            "SELECT enlace, created_at, updated_at
             FROM articulos
             WHERE status = 'publicado'
               AND deleted_at IS NULL
             ORDER BY published_at DESC, id DESC"
        );
    }

    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $art) {
        $lastmod = $art['updated_at'] ?: $art['created_at'];
        $urls[] = [
            'loc' => $baseUrl . '/' . rawurlencode((string) $art['enlace']),
            'lastmod' => $lastmod ? date('Y-m-d', strtotime((string) $lastmod)) : null,
            'priority' => '0.8',
            'freq' => 'weekly',
        ];
    }
} catch (Throwable $e) {
    error_log('sitemap.php: ' . $e->getMessage());
}

echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";

foreach ($urls as $u) {
    echo "  <url>\n";
    echo '    <loc>' . htmlspecialchars($u['loc'], ENT_XML1, 'UTF-8') . "</loc>\n";
    if (!empty($u['lastmod'])) {
        echo '    <lastmod>' . htmlspecialchars($u['lastmod'], ENT_XML1, 'UTF-8') . "</lastmod>\n";
    }
    echo '    <changefreq>' . $u['freq'] . "</changefreq>\n";
    echo '    <priority>' . $u['priority'] . "</priority>\n";
    echo "  </url>\n";
}

echo '</urlset>' . "\n";
