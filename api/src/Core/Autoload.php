<?php

declare(strict_types=1);

namespace App\Core;

final class Autoload
{
    public static function register(string $baseDir): void
    {
        spl_autoload_register(static function (string $class) use ($baseDir): void {
            $prefix = 'App\\';
            $prefixLength = strlen($prefix);

            if (strncmp($class, $prefix, $prefixLength) !== 0) {
                return;
            }

            $relative = str_replace('\\', DIRECTORY_SEPARATOR, substr($class, $prefixLength));
            $file = $baseDir . DIRECTORY_SEPARATOR . 'src' . DIRECTORY_SEPARATOR . $relative . '.php';

            if (is_file($file)) {
                require $file;
            }
        });
    }
}
