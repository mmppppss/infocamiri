<?php

declare(strict_types=1);

use App\Controllers\AdController;
use App\Controllers\ArticleController;
use App\Controllers\AuthController;
use App\Controllers\CategoryController;
use App\Controllers\CityController;
use App\Controllers\CommentController;
use App\Controllers\DocsController;
use App\Controllers\SiteController;
use App\Controllers\UploadController;
use App\Controllers\UserController;
use App\Core\Route;

return [
    // Documentación
    new Route('GET', '/', [DocsController::class, 'index'], false, false, false, 'Documentación de la API (texto plano).'),
    new Route('GET', '/api', [DocsController::class, 'index'], false, false, false, 'Documentación de la API (texto plano).'),
    new Route('GET', '/api/v1', [DocsController::class, 'index'], false, false, false, 'Documentación de la API (texto plano).'),
    new Route('GET', '/api/v1/docs', [DocsController::class, 'index'], false, false, false, 'Documentación de la API (texto plano).'),

    // Público
    new Route('GET', '/api/v1/health', [SiteController::class, 'health'], false, false, false, 'Estado del servicio.'),
    new Route('GET', '/api/v1/site', [SiteController::class, 'show'], false, false, true, 'Configuración de la ciudad resuelta por Host, X-City o ?ciudad=.'),
    new Route('GET', '/api/v1/articles', [ArticleController::class, 'index'], false, false, true, 'Lista artículos publicados de la ciudad y nacionales.', ['page', 'per_page', 'q', 'categoria', 'destacado', 'scope'], 'curl "http://127.0.0.1:8000/api/v1/articles?ciudad=camiri"'),
    new Route('GET', '/api/v1/articles/{slug}', [ArticleController::class, 'show'], false, false, true, 'Detalle de artículo publicado por slug.'),
    new Route('GET', '/api/v1/articles/{slug}/comments', [CommentController::class, 'index'], false, false, true, 'Comentarios aprobados de un artículo.'),
    new Route('POST', '/api/v1/articles/{slug}/comments', [CommentController::class, 'store'], false, false, true, 'Publica un comentario (autoaprobado por ahora).'),
    new Route('GET', '/api/v1/categories', [CategoryController::class, 'index'], false, false, true, 'Categorías globales con conteo en la ciudad.'),
    new Route('GET', '/api/v1/ads', [AdController::class, 'index'], false, false, true, 'Anuncios activos de la ciudad y nacionales.', ['location']),
    new Route('GET', '/api/v1/ads/random', [AdController::class, 'random'], false, false, true, 'Un anuncio aleatorio activo.', ['location']),

    // Autenticación
    new Route('POST', '/api/v1/login', [AuthController::class, 'login'], false, false, false, 'Inicia sesión.'),
    new Route('POST', '/api/v1/logout', [AuthController::class, 'logout'], true, false, false, 'Cierra sesión.'),
    new Route('GET', '/api/v1/me', [AuthController::class, 'me'], true, false, false, 'Usuario autenticado actual.'),

    // Admin - Artículos
    new Route('GET', '/api/v1/admin/articles', [ArticleController::class, 'adminIndex'], true, false, false, 'Lista artículos para administración (scoped por rol).', ['page', 'per_page', 'q', 'status', 'categoria', 'ciudad_id', 'scope']),
    new Route('POST', '/api/v1/admin/articles', [ArticleController::class, 'store'], true, false, false, 'Crea un artículo (borrador).'),
    new Route('GET', '/api/v1/admin/articles/{id}', [ArticleController::class, 'adminShow'], true, false, false, 'Detalle de artículo para administración.'),
    new Route('PATCH', '/api/v1/admin/articles/{id}', [ArticleController::class, 'update'], true, false, false, 'Actualiza un artículo / cambia status.'),
    new Route('DELETE', '/api/v1/admin/articles/{id}', [ArticleController::class, 'destroy'], true, false, false, 'Borrado lógico de artículo.'),

    // Admin - Categorías
    new Route('GET', '/api/v1/admin/categories', [CategoryController::class, 'adminIndex'], true, false, false, 'Lista categorías (autenticado).'),
    new Route('POST', '/api/v1/admin/categories', [CategoryController::class, 'store'], true, true, false, 'Crea categoría (admin).'),
    new Route('PATCH', '/api/v1/admin/categories/{id}', [CategoryController::class, 'update'], true, true, false, 'Actualiza categoría (admin).'),
    new Route('DELETE', '/api/v1/admin/categories/{id}', [CategoryController::class, 'destroy'], true, true, false, 'Elimina categoría (admin).'),

    // Admin - Anuncios
    new Route('GET', '/api/v1/admin/ads', [AdController::class, 'adminIndex'], true, false, false, 'Lista anuncios (scoped por rol).', ['page', 'per_page', 'location', 'active']),
    new Route('GET', '/api/v1/admin/ads/{id}', [AdController::class, 'adminShow'], true, false, false, 'Detalle de anuncio (scoped por rol).'),
    new Route('POST', '/api/v1/admin/ads', [AdController::class, 'store'], true, false, false, 'Crea anuncio.'),
    new Route('PATCH', '/api/v1/admin/ads/{id}', [AdController::class, 'update'], true, false, false, 'Actualiza anuncio.'),
    new Route('DELETE', '/api/v1/admin/ads/{id}', [AdController::class, 'destroy'], true, false, false, 'Elimina anuncio.'),

    // Admin - Ciudades
    new Route('GET', '/api/v1/admin/cities', [CityController::class, 'index'], true, true, false, 'Lista ciudades (admin).'),
    new Route('POST', '/api/v1/admin/cities', [CityController::class, 'store'], true, true, false, 'Crea ciudad (admin).'),
    new Route('PATCH', '/api/v1/admin/cities/{id}', [CityController::class, 'update'], true, true, false, 'Actualiza ciudad (admin).'),

    // Admin - Usuarios
    new Route('GET', '/api/v1/admin/users', [UserController::class, 'index'], true, true, false, 'Lista usuarios (admin).'),
    new Route('POST', '/api/v1/admin/users', [UserController::class, 'store'], true, true, false, 'Crea usuario (admin).'),
    new Route('PATCH', '/api/v1/admin/users/{id}', [UserController::class, 'update'], true, true, false, 'Actualiza usuario (admin).'),

    // Admin - Uploads
    new Route('GET', '/api/v1/admin/uploads', [UploadController::class, 'index'], true, false, false, 'Lista imágenes subidas (scoped por ciudad).', ['ciudad_id']),
    new Route('POST', '/api/v1/admin/uploads', [UploadController::class, 'store'], true, false, false, 'Sube imagen (WebP).'),
];
