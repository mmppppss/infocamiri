<?php

declare(strict_types=1);

namespace App\Core;

final class Route
{
    /**
     * @param array{0: class-string, 1: string} $handler
     * @param list<string> $query
     */
    public function __construct(
        public readonly string $method,
        public readonly string $path,
        public readonly array $handler,
        public readonly bool $auth = false,
        public readonly bool $admin = false,
        public readonly bool $tenant = false,
        public readonly string $description = '',
        public readonly array $query = [],
        public readonly string $example = ''
    ) {
    }
}
