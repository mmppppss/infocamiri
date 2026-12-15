<?php

declare(strict_types=1);

return [
    'app_env' => App\Core\Config::get('APP_ENV', 'local'),
    'app_url' => App\Core\Config::get('APP_URL', 'http://localhost:8000'),
    'base_domain' => App\Core\Config::get('BASE_DOMAIN', 'localhost'),
    'default_city' => App\Core\Config::get('DEFAULT_CITY', 'camiri'),
];
