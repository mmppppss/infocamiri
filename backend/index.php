<?php
// Obtener el "enlace" desde la URL
$request_uri = $_SERVER['REQUEST_URI'];
$enlace = trim($request_uri, "/");

if ($enlace='') {
	header("Location: /");
	exit;
}

$api_url = "./api/public/index.php/art/" . urlencode($enlace);
$response = @file_get_contents($api_url);


$articulo = json_decode($response, true);

// Preparar metadatos
$titulo = htmlspecialchars($articulo['titulo']);
$descripcion = htmlspecialchars($articulo['descripcion']);
$url = "https://infocamiri.rf.gd/" . $enlace;
$imagen = $articulo['img'] ? "https://infocamiri.rf.gd/media/" . $articulo['img'] : "https://infocamiri.rf.gd/logomain.png";
$autor = htmlspecialchars($articulo['author']);
$fecha = $articulo['fecha'];
?>
<!DOCTYPE html>
<html lang="es">

<head>
	<meta charset="UTF-8" />
	<title><?= $titulo ?> | InfoCamiri</title>
	<meta name="description" content="<?= $descripcion ?>" />
	<meta name="author" content="<?= $autor ?>" />
	<meta name="robots" content="index, follow" />
	<meta name="viewport" content="width=device-width, initial-scale=1.0" />

	<!-- Open Graph -->
	<meta property="og:title" content="<?= $titulo ?>" />
	<meta property="og:description" content="<?= $descripcion ?>" />
	<meta property="og:type" content="article" />
	<meta property="og:url" content="<?= $url ?>" />
	<meta property="og:image" content="<?= $imagen ?>" />
	<meta property="og:site_name" content="InfoCamiri" />
	<meta property="article:published_time" content="<?= $fecha ?>" />
	<meta property="article:author" content="<?= $autor ?>" />

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content="<?= $titulo ?>" />
	<meta name="twitter:description" content="<?= $descripcion ?>" />
	<meta name="twitter:image" content="<?= $imagen ?>" />
	<meta name="twitter:site" content="@InfoCamiri" />

	<!-- Otros metadatos -->
	<meta name="keywords" content="Camiri, noticias, Bolivia, Chaco, InfoCamiri" />
	<link rel="canonical" href="<?= $url ?>" />
	<link rel="icon" href="./logomain.png" />

    <script type="module" crossorigin src="./assets/index-C7wZeaSc.js"></script>
    <link rel="stylesheet" crossorigin href="./assets/index-CBj0zb2P.css">
</head>

<body>
	<div id="root"></div>
</body>

</html>
