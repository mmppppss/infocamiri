<?php

declare(strict_types=1);

namespace App\Core;

final class Response
{
    /** @param array<string, mixed>|list<mixed> $data */
    public static function json(mixed $data, int $status = 200, array $headers = []): void
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        foreach ($headers as $name => $value) {
            header($name . ': ' . $value);
        }
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    public static function text(string $text, int $status = 200, array $headers = []): void
    {
        http_response_code($status);
        header('Content-Type: text/plain; charset=utf-8');
        foreach ($headers as $name => $value) {
            header($name . ': ' . $value);
        }
        echo $text;
    }

    /**
     * @param array<string, mixed> $details
     */
    public static function error(int $status, string $code, string $message, array $details = []): void
    {
        $payload = [
            'error' => [
                'code' => $code,
                'message' => $message,
                'details' => (object) $details,
            ],
        ];
        self::json($payload, $status);
    }

    public static function noContent(): void
    {
        http_response_code(204);
    }
}
