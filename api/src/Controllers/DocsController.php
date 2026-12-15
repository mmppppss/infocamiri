<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Docs;
use App\Core\Request;
use App\Core\Response;

final class DocsController
{
    public function index(Request $request): void
    {
        $routes = require API_BASE_PATH . '/routes.php';
        Response::text(Docs::render($routes));
    }
}
