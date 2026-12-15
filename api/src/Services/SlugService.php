<?php

declare(strict_types=1);

namespace App\Services;

use App\Repositories\ArticleRepository;

final class SlugService
{
    public function __construct(private readonly ArticleRepository $articles)
    {
    }

    public function generate(string $title, ?int $excludeId = null): string
    {
        $base = $this->slugify($title);
        if ($base === '') {
            $base = 'articulo';
        }
        $base = substr($base, 0, 90);

        $candidate = $base;
        $n = 2;
        while ($this->articles->slugExists($candidate, $excludeId)) {
            $suffix = '-' . $n;
            $candidate = substr($base, 0, 100 - strlen($suffix)) . $suffix;
            $n++;
        }

        return $candidate;
    }

    public function slugify(string $text): string
    {
        $text = trim(mb_strtolower($text));
        $translit = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $text);
        if (is_string($translit) && $translit !== '') {
            $text = strtolower($translit);
        }
        $text = preg_replace('/[^a-z0-9]+/', '-', $text) ?? '';
        $text = trim($text, '-');
        $text = preg_replace('/-+/', '-', $text) ?? $text;
        return $text;
    }
}
