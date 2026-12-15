<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Auth;
use App\Core\Config;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Repositories\CityRepository;

final class UploadController
{
    public function store(Request $request): void
    {
        $user = Auth::require();

        if (!isset($_FILES['file']) || !is_array($_FILES['file'])) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['file' => 'Archivo requerido (campo file).']);
        }

        $file = $_FILES['file'];
        $error = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
        if ($error !== UPLOAD_ERR_OK) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'No se pudo subir el archivo.', ['file' => $this->uploadErrorMessage($error)]);
        }

        $tmpPath = (string) ($file['tmp_name'] ?? '');
        $size = (int) ($file['size'] ?? 0);
        if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Archivo inválido.', ['file' => 'Archivo inválido.']);
        }
        if ($size <= 0 || $size > 8 * 1024 * 1024) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['file' => 'El archivo debe pesar máximo 8 MB.']);
        }

        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mime = $finfo ? finfo_file($finfo, $tmpPath) : false;
        $allowed = [
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            'image/gif' => 'gif',
        ];
        if (!is_string($mime) || !isset($allowed[$mime])) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['file' => 'Tipo de imagen no permitido.']);
        }

        $imageInfo = @getimagesize($tmpPath);
        if ($imageInfo === false) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['file' => 'El archivo no es una imagen válida.']);
        }

        $citySlug = $this->resolveCitySlug($user);
        $mediaBase = $this->mediaBasePath();
        $targetDir = $mediaBase . DIRECTORY_SEPARATOR . $citySlug;
        if (!is_dir($targetDir) && !mkdir($targetDir, 0775, true) && !is_dir($targetDir)) {
            throw new HttpException(500, 'INTERNAL_ERROR', 'No se pudo crear el directorio de medios.');
        }
        $this->ensureMediaProtection($mediaBase);

        $name = bin2hex(random_bytes(16)) . '.webp';
        $targetPath = $targetDir . DIRECTORY_SEPARATOR . $name;

        $this->convertToWebp($tmpPath, $mime, $targetPath);

        $publicBase = rtrim(Config::get('MEDIA_URL', '/media'), '/');
        $urlPath = $publicBase . '/' . $citySlug . '/' . $name;

        Response::json([
            'data' => [
                'path' => ltrim($urlPath, '/'),
                'url' => $urlPath,
                'ciudad' => $citySlug,
            ],
        ], 201, ['Cache-Control' => 'no-store']);
    }

    /**
     * @param array<string, mixed> $user
     */
    private function resolveCitySlug(array $user): string
    {
        if ($user['rol'] === 'admin') {
            $requested = $_POST['ciudad_id'] ?? null;
            if ($requested !== null && $requested !== '') {
                if (filter_var($requested, FILTER_VALIDATE_INT) === false) {
                    throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['ciudad_id' => 'Ciudad inválida.']);
                }
                $city = (new CityRepository())->findById((int) $requested);
                if ($city === null) {
                    throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['ciudad_id' => 'Ciudad no existe.']);
                }
                return (string) $city['slug'];
            }
            return 'nacional';
        }

        $cityId = $user['ciudad_id'] !== null ? (int) $user['ciudad_id'] : 0;
        if ($cityId <= 0) {
            throw new HttpException(403, 'FORBIDDEN', 'El editor no tiene ciudad asignada.');
        }
        $city = (new CityRepository())->findById($cityId);
        if ($city === null) {
            throw new HttpException(403, 'FORBIDDEN', 'Ciudad del editor no encontrada.');
        }
        return (string) $city['slug'];
    }

    private function mediaBasePath(): string
    {
        $configured = Config::get('MEDIA_PATH', '../media');
        if (str_starts_with($configured, '/')) {
            return $configured;
        }
        return realpath(API_BASE_PATH) !== false
            ? dirname(API_BASE_PATH) . DIRECTORY_SEPARATOR . ltrim($configured, './')
            : API_BASE_PATH . DIRECTORY_SEPARATOR . $configured;
    }

    private function ensureMediaProtection(string $mediaBase): void
    {
        if (!is_dir($mediaBase)) {
            mkdir($mediaBase, 0775, true);
        }
        $htaccess = $mediaBase . DIRECTORY_SEPARATOR . '.htaccess';
        if (!is_file($htaccess)) {
            file_put_contents($htaccess, "php_flag engine off\n<FilesMatch \"\\.(php|phtml|phar)$\">\n  Deny from all\n</FilesMatch>\n");
        }
    }

    private function convertToWebp(string $source, string $mime, string $target): void
    {
        if (!function_exists('imagewebp')) {
            // Fallback: if already webp, just move; otherwise fail clearly.
            if ($mime === 'image/webp') {
                if (!move_uploaded_file($source, $target)) {
                    throw new HttpException(500, 'INTERNAL_ERROR', 'No se pudo guardar la imagen.');
                }
                return;
            }
            throw new HttpException(500, 'INTERNAL_ERROR', 'GD/WebP no está disponible en el servidor.');
        }

        $image = null;
        switch ($mime) {
            case 'image/jpeg':
                $image = @imagecreatefromjpeg($source);
                break;
            case 'image/png':
                $image = @imagecreatefrompng($source);
                if ($image !== false) {
                    imagepalettetotruecolor($image);
                    imagealphablending($image, true);
                    imagesavealpha($image, true);
                }
                break;
            case 'image/webp':
                $image = @imagecreatefromwebp($source);
                break;
            case 'image/gif':
                $image = @imagecreatefromgif($source);
                break;
        }

        if ($image === false || $image === null) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['file' => 'No se pudo procesar la imagen.']);
        }

        $ok = imagewebp($image, $target, 82);
        imagedestroy($image);

        if (!$ok) {
            throw new HttpException(500, 'INTERNAL_ERROR', 'No se pudo convertir la imagen a WebP.');
        }
    }

    private function uploadErrorMessage(int $error): string
    {
        return match ($error) {
            UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => 'El archivo excede el tamaño máximo.',
            UPLOAD_ERR_PARTIAL => 'La subida fue incompleta.',
            UPLOAD_ERR_NO_FILE => 'No se recibió archivo.',
            default => 'Error al subir archivo.',
        };
    }
}
