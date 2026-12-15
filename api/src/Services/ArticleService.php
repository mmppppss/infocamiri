<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\HttpException;
use App\Repositories\ArticleRepository;
use App\Repositories\CategoryRepository;
use App\Repositories\CityRepository;

final class ArticleService
{
    public function __construct(
        private readonly ArticleRepository $articles,
        private readonly CategoryRepository $categories,
        private readonly CityRepository $cities,
        private readonly SlugService $slugs
    ) {
    }

    /**
     * @param array<string, mixed> $user
     * @param array<string, mixed> $input
     * @return array<string, mixed>
     */
    public function create(array $user, array $input): array
    {
        $data = $this->normalizeArticleInput($input, false);

        if ($this->isEditor($user) && array_key_exists('ciudad_id', $input) && ($input['ciudad_id'] === null || $input['ciudad_id'] === '')) {
            throw new HttpException(403, 'FORBIDDEN', 'No puedes crear contenido nacional.');
        }
        $requestedCiudadId = array_key_exists('ciudad_id', $input) ? $input['ciudad_id'] : null;
        $ciudadId = $this->resolveCiudadIdForWrite($user, $requestedCiudadId, true);
        $this->assertCategoryExists($data['categoria_id']);

        $enlace = $data['enlace'] ?? '';
        if ($enlace === '') {
            $enlace = $this->slugs->generate($data['titulo']);
        } else {
            $enlace = $this->slugs->slugify($enlace);
            if ($enlace === '' || $this->articles->slugExists($enlace)) {
                throw new HttpException(409, 'CONFLICT', 'El slug ya existe o es inválido.');
            }
        }

        $status = 'borrador';
        $publishedAt = null;

        $id = $this->articles->create([
            'ciudad_id' => $ciudadId,
            'titulo' => $data['titulo'],
            'autor_id' => (int) $user['id'],
            'contenido' => $data['contenido'],
            'descripcion' => $data['descripcion'] ?? '',
            'categoria_id' => $data['categoria_id'],
            'fuente_url' => $data['fuente_url'] ?? null,
            'fuente_tipo' => $data['fuente_tipo'] ?? 'propia',
            'enlace' => $enlace,
            'img' => $data['img'] ?? '',
            'status' => $status,
            'destacado' => $data['destacado'] ?? false,
            'published_at' => $publishedAt,
        ]);

        $article = $this->articles->findById($id);
        if ($article === null) {
            throw new HttpException(500, 'INTERNAL_ERROR', 'No se pudo crear el artículo.');
        }
        return $article;
    }

    /**
     * @param array<string, mixed> $user
     * @param array<string, mixed> $input
     * @return array<string, mixed>
     */
    public function update(array $user, int $id, array $input): array
    {
        $article = $this->articles->findById($id);
        if ($article === null || $article['deleted_at'] !== null) {
            throw new HttpException(404, 'NOT_FOUND', 'Artículo no encontrado.');
        }

        $this->assertCanEdit($user, $article);

        $data = $this->normalizeArticleInput($input, true);
        $update = [];

        if (array_key_exists('titulo', $data)) {
            $update['titulo'] = $data['titulo'];
        }
        if (array_key_exists('contenido', $data)) {
            $update['contenido'] = $data['contenido'];
        }
        if (array_key_exists('descripcion', $data)) {
            $update['descripcion'] = $data['descripcion'];
        }
        if (array_key_exists('categoria_id', $data)) {
            $this->assertCategoryExists((int) $data['categoria_id']);
            $update['categoria_id'] = $data['categoria_id'];
        }
        if (array_key_exists('fuente_url', $data)) {
            $update['fuente_url'] = $data['fuente_url'];
        }
        if (array_key_exists('fuente_tipo', $data)) {
            $update['fuente_tipo'] = $data['fuente_tipo'];
        }
        if (array_key_exists('img', $data)) {
            $update['img'] = $data['img'];
        }
        if (array_key_exists('destacado', $data)) {
            $update['destacado'] = $data['destacado'] ? 1 : 0;
        }

        if (array_key_exists('enlace', $data) && $data['enlace'] !== '') {
            $enlace = $this->slugs->slugify((string) $data['enlace']);
            if ($enlace === '' || $this->articles->slugExists($enlace, $id)) {
                throw new HttpException(409, 'CONFLICT', 'El slug ya existe o es inválido.');
            }
            $update['enlace'] = $enlace;
        }

        // ciudad_id changes
        if (array_key_exists('ciudad_id', $input)) {
            if ($this->isEditor($user)) {
                throw new HttpException(403, 'FORBIDDEN', 'El editor no puede cambiar la ciudad del artículo.');
            }
            $update['ciudad_id'] = $this->resolveCiudadIdForWrite($user, $input['ciudad_id'], false);
        }

        // status change
        if (array_key_exists('status', $data)) {
            $newStatus = (string) $data['status'];
            $this->assertCanChangeStatus($user, $article, $newStatus);
            $this->assertPublishRequirements($newStatus, array_merge($article, $update));
            $update['status'] = $newStatus;
            if ($newStatus === 'publicado' && empty($article['published_at'])) {
                $update['published_at'] = gmdate('Y-m-d H:i:s');
            }
        }

        if ($update === []) {
            return $article;
        }

        $this->articles->update($id, $update);
        $fresh = $this->articles->findById($id);
        if ($fresh === null) {
            throw new HttpException(500, 'INTERNAL_ERROR', 'No se pudo actualizar el artículo.');
        }
        return $fresh;
    }

    /**
     * @param array<string, mixed> $user
     */
    public function delete(array $user, int $id): void
    {
        $article = $this->articles->findById($id);
        if ($article === null || $article['deleted_at'] !== null) {
            throw new HttpException(404, 'NOT_FOUND', 'Artículo no encontrado.');
        }
        $this->assertCanEdit($user, $article);
        $this->articles->softDelete($id);
    }

    /**
     * @param array<string, mixed> $user
     * @return array<string, mixed>
     */
    public function getForAdmin(array $user, int $id): array
    {
        $article = $this->articles->findById($id);
        if ($article === null) {
            throw new HttpException(404, 'NOT_FOUND', 'Artículo no encontrado.');
        }
        $this->assertCanRead($user, $article);
        return $article;
    }

    /**
     * @param array<string, mixed> $input
     * @return array<string, mixed>
     */
    private function normalizeArticleInput(array $input, bool $partial): array
    {
        $data = [];
        $allowed = ['titulo', 'contenido', 'descripcion', 'categoria_id', 'fuente_url', 'fuente_tipo', 'enlace', 'img', 'status', 'destacado', 'ciudad_id'];

        foreach ($allowed as $field) {
            if (!array_key_exists($field, $input)) {
                continue;
            }
            $value = $input[$field];
            switch ($field) {
                case 'titulo':
                    if (!is_string($value) || trim($value) === '' || mb_strlen(trim($value)) > 200) {
                        throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['titulo' => 'Título requerido (máx 200).']);
                    }
                    $data['titulo'] = trim($value);
                    break;
                case 'contenido':
                    if (!is_string($value) || trim($value) === '') {
                        throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['contenido' => 'Contenido requerido.']);
                    }
                    $data['contenido'] = $value;
                    break;
                case 'descripcion':
                    if (!is_string($value) || mb_strlen($value) > 300) {
                        throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['descripcion' => 'Descripción inválida (máx 300).']);
                    }
                    $data['descripcion'] = trim($value);
                    break;
                case 'categoria_id':
                    if ($value === null || $value === '') {
                        $data['categoria_id'] = null;
                        break;
                    }
                    if (filter_var($value, FILTER_VALIDATE_INT) === false || (int) $value <= 0) {
                        throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['categoria_id' => 'Categoría inválida.']);
                    }
                    $data['categoria_id'] = (int) $value;
                    break;
                case 'fuente_url':
                    if ($value === null || $value === '') {
                        $data['fuente_url'] = null;
                        break;
                    }
                    if (!is_string($value) || mb_strlen($value) > 500 || filter_var($value, FILTER_VALIDATE_URL) === false) {
                        throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['fuente_url' => 'URL de fuente inválida.']);
                    }
                    $data['fuente_url'] = trim($value);
                    break;
                case 'fuente_tipo':
                    $allowedTypes = ['alcaldia', 'facebook', 'radio', 'whatsapp', 'agente_ia', 'propia'];
                    if (!is_string($value) || !in_array($value, $allowedTypes, true)) {
                        throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['fuente_tipo' => 'Tipo de fuente inválido.']);
                    }
                    $data['fuente_tipo'] = $value;
                    break;
                case 'enlace':
                    if ($value === null || $value === '') {
                        $data['enlace'] = '';
                        break;
                    }
                    if (!is_string($value) || mb_strlen($value) > 100) {
                        throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['enlace' => 'Slug inválido.']);
                    }
                    $data['enlace'] = trim($value);
                    break;
                case 'img':
                    if ($value === null || $value === '') {
                        $data['img'] = '';
                        break;
                    }
                    if (!is_string($value) || mb_strlen($value) > 200) {
                        throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['img' => 'Ruta de imagen inválida.']);
                    }
                    $data['img'] = trim($value);
                    break;
                case 'status':
                    $allowedStatuses = ['borrador', 'pendiente', 'publicado', 'rechazado', 'archivado'];
                    if (!is_string($value) || !in_array($value, $allowedStatuses, true)) {
                        throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['status' => 'Estado inválido.']);
                    }
                    $data['status'] = $value;
                    break;
                case 'destacado':
                    if (is_bool($value)) {
                        $data['destacado'] = $value;
                    } else {
                        $filtered = filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                        if ($filtered === null) {
                            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['destacado' => 'Valor booleano inválido.']);
                        }
                        $data['destacado'] = $filtered;
                    }
                    break;
                case 'ciudad_id':
                    // handled separately
                    break;
            }
        }

        if (!$partial) {
            foreach (['titulo', 'contenido'] as $required) {
                if (!array_key_exists($required, $data)) {
                    throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', [$required => 'Campo requerido.']);
                }
            }
            if (!array_key_exists('categoria_id', $data) || $data['categoria_id'] === null) {
                // allow null? schema allows null but better require; plan doesn't mandate. We'll allow null.
                $data['categoria_id'] = $data['categoria_id'] ?? null;
            }
        }

        return $data;
    }

    /**
     * @param array<string, mixed> $user
     */
    private function resolveCiudadIdForWrite(array $user, mixed $requestedCiudadId, bool $isCreate): ?int
    {
        if ($this->isAdmin($user)) {
            if ($requestedCiudadId === null || $requestedCiudadId === '') {
                return null; // nacional
            }
            if (filter_var($requestedCiudadId, FILTER_VALIDATE_INT) === false || (int) $requestedCiudadId <= 0) {
                throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['ciudad_id' => 'Ciudad inválida.']);
            }
            $city = $this->cities->findById((int) $requestedCiudadId);
            if ($city === null) {
                throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['ciudad_id' => 'Ciudad no existe.']);
            }
            return (int) $city['id'];
        }

        // editor
        $editorCityId = $user['ciudad_id'] !== null ? (int) $user['ciudad_id'] : null;
        if ($editorCityId === null) {
            throw new HttpException(403, 'FORBIDDEN', 'El editor no tiene ciudad asignada.');
        }
        if ($requestedCiudadId === null || $requestedCiudadId === '') {
            // editor cannot create national
            if ($isCreate) {
                // default to own city when omitted
                return $editorCityId;
            }
            throw new HttpException(403, 'FORBIDDEN', 'No puedes asignar contenido nacional.');
        }
        if (filter_var($requestedCiudadId, FILTER_VALIDATE_INT) === false) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['ciudad_id' => 'Ciudad inválida.']);
        }
        if ((int) $requestedCiudadId !== $editorCityId) {
            throw new HttpException(403, 'FORBIDDEN', 'No puedes crear o mover artículos a otra ciudad.');
        }
        return $editorCityId;
    }

    private function assertCategoryExists(?int $categoryId): void
    {
        if ($categoryId === null) {
            return;
        }
        $category = $this->categories->findById($categoryId);
        if ($category === null) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['categoria_id' => 'La categoría no existe.']);
        }
    }

    /**
     * @param array<string, mixed> $user
     * @param array<string, mixed> $article
     */
    private function assertCanRead(array $user, array $article): void
    {
        if ($this->isAdmin($user)) {
            return;
        }
        $articleCity = $article['ciudad_id'] !== null ? (int) $article['ciudad_id'] : null;
        $userCity = $user['ciudad_id'] !== null ? (int) $user['ciudad_id'] : null;
        // editor can read own city and national (read-only)
        if ($articleCity === null || $articleCity === $userCity) {
            return;
        }
        throw new HttpException(403, 'FORBIDDEN', 'No puedes ver artículos de otra ciudad.');
    }

    /**
     * @param array<string, mixed> $user
     * @param array<string, mixed> $article
     */
    private function assertCanEdit(array $user, array $article): void
    {
        if ($this->isAdmin($user)) {
            return;
        }
        $articleCity = $article['ciudad_id'] !== null ? (int) $article['ciudad_id'] : null;
        $userCity = $user['ciudad_id'] !== null ? (int) $user['ciudad_id'] : null;
        if ($articleCity !== null && $articleCity === $userCity) {
            return;
        }
        if ($articleCity === null) {
            throw new HttpException(403, 'FORBIDDEN', 'No puedes editar contenido nacional.');
        }
        throw new HttpException(403, 'FORBIDDEN', 'No puedes editar artículos de otra ciudad.');
    }

    /**
     * @param array<string, mixed> $user
     * @param array<string, mixed> $article
     */
    private function assertCanChangeStatus(array $user, array $article, string $newStatus): void
    {
        $current = (string) $article['status'];
        $allowed = ['borrador', 'pendiente', 'publicado', 'rechazado', 'archivado'];
        if (!in_array($newStatus, $allowed, true)) {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Datos inválidos.', ['status' => 'Estado inválido.']);
        }

        if ($this->isAdmin($user)) {
            return;
        }

        // editor
        $articleCity = $article['ciudad_id'] !== null ? (int) $article['ciudad_id'] : null;
        $userCity = $user['ciudad_id'] !== null ? (int) $user['ciudad_id'] : null;
        if ($articleCity === null) {
            throw new HttpException(403, 'FORBIDDEN', 'No puedes cambiar estado de contenido nacional.');
        }
        if ($articleCity !== $userCity) {
            throw new HttpException(403, 'FORBIDDEN', 'No puedes cambiar estado de otra ciudad.');
        }

        // editor allowed transitions: borrador->pendiente, borrador->publicado, pendiente->publicado, pendiente->borrador, publicado->archivado
        $allowedForEditor = [
            'borrador' => ['pendiente', 'publicado', 'archivado'],
            'pendiente' => ['borrador', 'publicado', 'archivado'],
            'publicado' => ['archivado'],
            'rechazado' => ['borrador', 'pendiente'],
            'archivado' => ['borrador'],
        ];
        $allowedNext = $allowedForEditor[$current] ?? [];
        if (!in_array($newStatus, $allowedNext, true)) {
            throw new HttpException(403, 'FORBIDDEN', 'No puedes cambiar el estado de "' . $current . '" a "' . $newStatus . '".');
        }

        if ($newStatus === 'publicado' && $articleCity === null) {
            throw new HttpException(403, 'FORBIDDEN', 'No puedes publicar contenido nacional.');
        }
    }

    /**
     * @param array<string, mixed> $article
     */
    private function assertPublishRequirements(string $newStatus, array $article): void
    {
        if ($newStatus !== 'publicado') {
            return;
        }
        $fuenteUrl = trim((string) ($article['fuente_url'] ?? ''));
        $fuenteTipo = (string) ($article['fuente_tipo'] ?? '');
        if ($fuenteUrl === '' && $fuenteTipo !== 'propia') {
            throw new HttpException(422, 'VALIDATION_ERROR', 'Para publicar se requiere fuente_url o fuente_tipo = propia.', [
                'fuente_url' => 'Proporciona una URL de fuente o marca la fuente como propia.',
            ]);
        }
    }

    /**
     * @param array<string, mixed> $user
     */
    private function isAdmin(array $user): bool
    {
        return ($user['rol'] ?? '') === 'admin';
    }

    /**
     * @param array<string, mixed> $user
     */
    private function isEditor(array $user): bool
    {
        return ($user['rol'] ?? '') === 'editor';
    }
}
