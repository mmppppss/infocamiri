<?php
declare(strict_types=1);

class Ad
{
    private $db;

    public function __construct($db)
    {
        $this->db = $db;
    }

    public function getAll()
    {
        $query = "SELECT * FROM anuncios
                  ORDER BY activo DESC, prioridad ASC, fecha_inicio DESC";
        $stmt = $this->db->query($query);
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Devuelve la fila del anuncio, o false si no existe.
     * El nombre `getById` sugiere que devuelve la fila: lo devuelve.
     * Para comprobar existencia, usar `exists()`.
     */
    public function getById($id)
    {
        $stmt = $this->db->prepare("SELECT * FROM anuncios WHERE id = :id LIMIT 1");
        $stmt->bindValue(':id', (int) $id, PDO::PARAM_INT);
        $stmt->execute();
        $row = $stmt->fetch(PDO::FETCH_ASSOC);

        return $row === false ? false : $row;
    }

    public function exists($id)
    {
        $stmt = $this->db->prepare("SELECT 1 FROM anuncios WHERE id = :id LIMIT 1");
        $stmt->bindValue(':id', (int) $id, PDO::PARAM_INT);
        $stmt->execute();

        return (bool) $stmt->fetchColumn();
    }

    /**
     * Anuncios que deben servirse en una posicion concreta.
     * Un SELECT normal con indice compuesto: es la consulta mas frecuente
     * del sitio publico.
     */
    public function getActiveByPosition($position)
    {
        $query = "SELECT * FROM anuncios
                  WHERE activo = 1
                    AND ubicacion = :position
                    AND (fecha_inicio IS NULL OR fecha_inicio <= CURDATE())
                    AND (fecha_fin IS NULL OR fecha_fin >= CURDATE())
                  ORDER BY prioridad ASC, RAND()";
        $stmt = $this->db->prepare($query);
        $stmt->bindParam(':position', $position);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Devuelve un anuncio aleatorio entre los que cumplen las condiciones.
     *
     * No usa ORDER BY RAND(), que ordena la tabla entera en cada petición.
     * En su lugar cuenta los candidatos y lee el que cae en un desplazamiento
     * aleatorio: el recuento y el salto salen de un escaneo por índice.
     */
    private function randomWhere(array $params)
    {
        $where = [
            'activo = 1',
            '(fecha_inicio IS NULL OR fecha_inicio <= CURDATE())',
            '(fecha_fin IS NULL OR fecha_fin >= CURDATE())',
        ];

        // Las claves llegan SIN dos puntos (['ubicacion' => 'header']) pero el
        // placeholder PDO sí los necesita. Antes se hacía str_replace sobre una
        // clave que nunca los traía, con lo que el WHERE quedaba
        // "ubicacion = ubicacion" (columna contra columna, siempre verdadero)
        // y el bindValue fallaba con SQLSTATE[HY093]: Invalid parameter number.
        // El endpoint devolvía 500 y el frontend no pintaba ningún anuncio.
        $binds = [];
        foreach ($params as $columna => $valor) {
            $columna = str_replace(':', '', (string) $columna);
            $where[] = "{$columna} = :{$columna}";
            $binds[':' . $columna] = $valor;
        }

        $sqlWhere = implode(' AND ', $where);

        // El sorteo es por OFFSET y no por id. Antes se sorteaba un id dentro
        // de [MIN(id), MAX(id)] y se tomaba el primer anuncio con id >= al
        // sorteado. Eso NO reparte por igual: lo que gana es el hueco entre su
        // id y el del anuncio anterior (con ids 10 y 100, el 100 se llevaba
        // 90 de cada 91 sorteos; con 2, 9, 40, 41 el 40 se llevaba el 78%).
        // De ahi el "siempre sale el mismo anuncio" en cuanto se borra uno.
        // Se reintenta si entre el recuento y la lectura baja un anuncio.
        for ($intento = 0; $intento < 3; $intento++) {
            $stmt = $this->db->prepare("SELECT COUNT(*) FROM anuncios WHERE $sqlWhere");
            foreach ($binds as $ph => $v) {
                $stmt->bindValue($ph, $v);
            }
            $stmt->execute();
            $total = (int) $stmt->fetchColumn();

            if ($total === 0) {
                return false;
            }

            // OFFSET se interpola con el entero que devuelve random_int, nunca
            // con datos de entrada. Así no dependemos de que el driver admita
            // marcadores en LIMIT/OFFSET, que no todas las versiones lo hacen
            // igual.
            $offset = random_int(0, $total - 1);

            $stmt = $this->db->prepare(
                "SELECT * FROM anuncios WHERE $sqlWhere ORDER BY id LIMIT 1 OFFSET $offset"
            );
            foreach ($binds as $ph => $v) {
                $stmt->bindValue($ph, $v);
            }
            $stmt->execute();
            $row = $stmt->fetch(PDO::FETCH_ASSOC);

            if ($row !== false) {
                return $row;
            }
        }

        return false;
    }

    public function getRandomByLocation($location)
    {
        return $this->randomWhere(['ubicacion' => $location]);
    }

    public function getRandom()
    {
        return $this->randomWhere([]);
    }

    public function getByLocation($location)
    {
        // fetch() devolvia una sola fila pese a que el nombre y el uso
        // sugieren una lista; ademas no filtraba por activo/vigencia
        $query = "SELECT * FROM anuncios
                  WHERE ubicacion = :location AND activo = 1
                    AND (fecha_inicio IS NULL OR fecha_inicio <= CURDATE())
                    AND (fecha_fin IS NULL OR fecha_fin >= CURDATE())
                  ORDER BY prioridad ASC";
        $stmt = $this->db->prepare($query);
        $stmt->bindParam(':location', $location);
        $stmt->execute();
        return $stmt->fetchAll(PDO::FETCH_ASSOC);
    }

    /**
     * Devuelve el id del anuncio creado, o null si fallo.
     * Antes el INSERT fijaba `fecha_fin = NOW() + 30 dias` de forma fija:
     * todo anuncio expiraba a los 30 dias sin que nadie lo pidiera.
     */
    public function create(
        $titulo,
        $imagen,
        $enlace,
        $posicion,
        $descripcion,
        $prioridad,
        $fecha_inicio = null,
        $fecha_fin = null,
        $activo = 1
    ) {
        $query = "INSERT INTO anuncios
                    (titulo, imagen, enlace, ubicacion, descripcion,
                     prioridad, activo, fecha_inicio, fecha_fin)
                  VALUES
                    (:titulo, :imagen, :enlace, :posicion, :descripcion,
                     :prioridad, :activo, :fecha_inicio, :fecha_fin)";

        try {
            $stmt = $this->db->prepare($query);
            $stmt->bindParam(':titulo', $titulo);
            $stmt->bindParam(':imagen', $imagen);
            $stmt->bindParam(':enlace', $enlace);
            $stmt->bindValue(':posicion', $posicion);
            $stmt->bindValue(':descripcion', $descripcion);
            $stmt->bindValue(':prioridad', (int) $prioridad, PDO::PARAM_INT);
            $stmt->bindValue(':activo', (int) $activo, PDO::PARAM_INT);
            // bindValue, no bindParam: un '' ?: null es un temporal y
            // bindParam exige una referencia
            $stmt->bindValue(':fecha_inicio', $fecha_inicio !== '' ? $fecha_inicio : null);
            $stmt->bindValue(':fecha_fin', $fecha_fin !== '' ? $fecha_fin : null);
            $stmt->execute();

            return (int) $this->db->lastInsertId();
        } catch (PDOException $e) {
            error_log('Ad::create fallo: ' . $e->getMessage());
            return null;
        }
    }

    /** Devuelve true si se actualizo (o ya estaba en ese estado). */
    public function update(
        $id,
        $titulo,
        $imagen,
        $enlace,
        $posicion,
        $descripcion,
        $prioridad,
        $fecha_inicio = null,
        $fecha_fin = null,
        $activo = 1
    ) {
        $query = "UPDATE anuncios SET
                    titulo = :titulo,
                    imagen = :imagen,
                    enlace = :enlace,
                    ubicacion = :posicion,
                    descripcion = :descripcion,
                    prioridad = :prioridad,
                    activo = :activo,
                    fecha_inicio = :fecha_inicio,
                    fecha_fin = :fecha_fin
                  WHERE id = :id";

        $stmt = $this->db->prepare($query);
        $stmt->bindParam(':titulo', $titulo);
        $stmt->bindParam(':imagen', $imagen);
        $stmt->bindParam(':enlace', $enlace);
        $stmt->bindValue(':posicion', $posicion);
        $stmt->bindValue(':descripcion', $descripcion);
        $stmt->bindValue(':prioridad', (int) $prioridad, PDO::PARAM_INT);
        $stmt->bindValue(':activo', (int) $activo, PDO::PARAM_INT);
        $stmt->bindValue(':fecha_inicio', $fecha_inicio !== '' ? $fecha_inicio : null);
        $stmt->bindValue(':fecha_fin', $fecha_fin !== '' ? $fecha_fin : null);
        $stmt->bindValue(':id', (int) $id, PDO::PARAM_INT);
        $stmt->execute();

        // rowCount() es 0 tambien cuando el anuncio ya tenia esos valores,
        // asi que comprobamos existencia
        return $this->exists($id);
    }

    public function toggle($id)
    {
        $stmt = $this->db->prepare(
            "UPDATE anuncios SET activo = 1 - activo WHERE id = :id"
        );
        $stmt->bindValue(':id', (int) $id, PDO::PARAM_INT);
        $stmt->execute();

        return $this->exists($id);
    }

    public function delete($id)
    {
        $stmt = $this->db->prepare("DELETE FROM anuncios WHERE id = :id");
        $stmt->bindValue(':id', (int) $id, PDO::PARAM_INT);
        return $stmt->execute() && $stmt->rowCount() > 0;
    }
}