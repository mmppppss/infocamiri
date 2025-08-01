<?php
require_once __DIR__ . '/../controllers/AuthController.php';
require_once __DIR__ . '/../controllers/ArticleController.php';
require_once __DIR__ . '/../controllers/AdController.php';
require_once __DIR__ . '/../config/middleware.php';
require_once __DIR__ . '/../config/database.php';

$db = (new Database())->getConnection();
$auth = new AuthController($db);
$articleController = new ArticleController($db);
$adController = new AdController($db);
$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$uri = str_replace('/api/public/index.php', '', $uri);
$method = $_SERVER['REQUEST_METHOD'];



if ($uri === '/login' && $method === 'POST') {
    $input = json_decode(file_get_contents("php://input"), true);
    $username = $input['username'] ?? '';
    $password = $input['password'] ?? '';

    $auth = new AuthController();
    $response = $auth->login($username, $password);
	
    echo json_encode($response);
    exit;
}
if ($uri === '/is-auth' ){
	if(requireAuth()){
		echo json_encode([
			"status"=>"ok",
			"message"=>":)"
		]);
	}
	exit;
}
if ($uri === '/logout' && $method === 'POST') {
	requireAuth();
    echo json_encode($auth->logout());
    exit;
}

if ($uri === '/arts' && $method === 'GET') {
	$articleController->index();
    exit;
}

if ($uri =='/art/' && $method === 'GET' && isset($_GET['enlace'])) {
    $link = $_GET['enlace'];
	$articleController->show($link);
	exit;
}

if ($uri =='/last' && $method === 'GET' && !isset($_GET['enlace'])) {
	$articleController->last();
	exit;
}

if(preg_match('#^/art/([^/]+)$#', $uri, $matches) && $method === 'GET'){
	$link = $matches[1];
	$articleController->show($link);
	exit;
}

if (preg_match('#^/art/id/(\d+)$#', $uri, $matches) && $method === 'GET') {
    $id = $matches[1]; 
    $articleController->showById($id);
    exit;
}


if($uri === '/user/create' && $method === 'POST'){
	requireAuth();
	$input = json_decode(file_get_contents("php://input"), true);
    $username = $input['username'] ?? '';
    $password = $input['password'] ?? '';
	$auth->register($username, $password);
	exit;
}

if ($uri === '/art/create' && $method === 'POST') {
	requireAuth();
	$articleController->create();
    exit;
}


if (preg_match('#^/art/update/(\d+)$#', $uri, $matches) && $method === 'POST') {
	requireAuth();
    $id = $matches[1];
    $articleController->update($id);
    exit;
}

if (preg_match('#^/art/delete/(\d+)$#', $uri, $matches) && $method === 'POST') {
	requireAuth();
	$id = $matches[1];
	$articleController->delete($id);
	exit;
}
if (preg_match('#^/art/rel/([^/]+)$#', $uri, $matches) && $method === 'GET') {
    $id = $matches[1];
    $articleController->related($id);
    exit;
}



// Obtener todos los anuncios
if ($uri === '/ad' && $method === 'GET') {
    $adController->index();
    exit;
}

// Obtener anuncios por ubicación
if (preg_match('#^/ad/location/([^/]+)$#', $uri, $matches) && $method === 'GET') {
    $location = $matches[1];
    $adController->byLocation($location);
    exit;
}

// Obtener anuncio aleatorio por ubicación
if (preg_match('#^/ad/random/([^/]+)$#', $uri, $matches) && $method === 'GET') {
    $location = $matches[1];
    $adController->random($location);
    exit;
}

if ($uri === '/ad/random' && $method === 'GET') {
    $adController->random();
    exit;
}

// Crear anuncio (requiere autenticación)
if ($uri === '/ad/create' && $method === 'POST') {
    requireAuth();
    $adController->create();
    exit;
}

// Eliminar anuncio por ID (requiere autenticación)
if (preg_match('#^/ad/delete/(\d+)$#', $uri, $matches) && $method === 'POST') {
    requireAuth();
    $id = $matches[1];
    $adController->delete($id);
    exit;
}




http_response_code(404);
echo json_encode([
    "status" => "error",
	"message" => "Ruta no encontrada o petición no válida",
	"uri" => $uri.$_GET["enlace"].$method
]);
