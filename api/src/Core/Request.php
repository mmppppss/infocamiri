<?php

declare(strict_types=1);

namespace App\Core;

final class Request
{
    /** @var array<string, string> */
    private array $query;
    /** @var array<string, string> */
    private array $params;
    /** @var array<string, mixed>|null */
    private ?array $jsonBody = null;
    private bool $jsonParsed = false;

    /**
     * @param array<string, string> $query
     * @param array<string, string> $params
     */
    public function __construct(
        private readonly string $method,
        private readonly string $path,
        array $query,
        private readonly string $host,
        private readonly string $rawBody,
        private readonly string $contentType,
        array $params = []
    ) {
        $this->query = $query;
        $this->params = $params;
    }

    public static function fromGlobals(): self
    {
        $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $uri = $_SERVER['REQUEST_URI'] ?? '/';
        $path = parse_url($uri, PHP_URL_PATH);
        $path = is_string($path) && $path !== '' ? $path : '/';

        $host = $_SERVER['HTTP_HOST'] ?? ($_SERVER['SERVER_NAME'] ?? 'localhost');
        $contentType = $_SERVER['CONTENT_TYPE'] ?? ($_SERVER['HTTP_CONTENT_TYPE'] ?? '');
        $rawBody = file_get_contents('php://input');
        if ($rawBody === false) {
            $rawBody = '';
        }

        /** @var array<string, string> $query */
        $query = [];
        foreach ($_GET as $key => $value) {
            if (is_string($key) && is_scalar($value)) {
                $query[$key] = (string) $value;
            }
        }

        return new self($method, $path, $query, $host, $rawBody, $contentType);
    }

    public function method(): string
    {
        return $this->method;
    }

    public function path(): string
    {
        return $this->path;
    }

    public function host(): string
    {
        return $this->host;
    }

    public function query(string $key, ?string $default = null): ?string
    {
        return $this->query[$key] ?? $default;
    }

    /** @return array<string, string> */
    public function queryAll(): array
    {
        return $this->query;
    }

    public function param(string $key, ?string $default = null): ?string
    {
        return $this->params[$key] ?? $default;
    }

    /** @param array<string, string> $params */
    public function withParams(array $params): self
    {
        $clone = clone $this;
        $clone->params = $params;
        return $clone;
    }

    public function header(string $name): string
    {
        $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
        $value = $_SERVER[$key] ?? '';
        return is_string($value) ? $value : '';
    }

    /**
     * @return array<string, mixed>
     */
    public function json(): array
    {
        if ($this->jsonParsed) {
            return $this->jsonBody ?? [];
        }

        $this->jsonParsed = true;
        $trimmed = trim($this->rawBody);
        if ($trimmed === '') {
            $this->jsonBody = [];
            return $this->jsonBody;
        }

        $decoded = json_decode($trimmed, true);
        if (!is_array($decoded)) {
            throw new HttpException(400, 'BAD_REQUEST', 'JSON inválido.');
        }

        /** @var array<string, mixed> $decoded */
        $this->jsonBody = $decoded;
        return $this->jsonBody;
    }

    public function rawBody(): string
    {
        return $this->rawBody;
    }

    public function contentType(): string
    {
        return $this->contentType;
    }

    public function bearerToken(): string
    {
        $auth = $this->header('Authorization');
        if (str_starts_with($auth, 'Bearer ')) {
            return trim(substr($auth, 7));
        }
        return '';
    }
}
