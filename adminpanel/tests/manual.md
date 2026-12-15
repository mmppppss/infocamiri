# Pruebas manuales del panel

Requisitos: API en `127.0.0.1:8000`, medios en `127.0.0.1:8001`, panel en
<http://localhost:5174>. Para probar la conversión de JPG/PNG, la API debe tener
la extensión GD de PHP con soporte WebP.

## Autenticación

- [ ] Login de `admin` correcto.
- [ ] Login de `editor_camiri` correcto.
- [ ] Contraseña incorrecta muestra el mensaje de la API.
- [ ] Recargar la página mantiene la sesión.
- [ ] “Salir” vuelve al login.
- [ ] Con la sesión cerrada, cualquier ruta muestra el login.
- [ ] Caducar la sesión (borrar la cookie) y hacer una acción muestra “Tu sesión expiró”.

## Artículos — admin

- [ ] El listado muestra artículos de todas las ciudades y nacionales.
- [ ] Filtrar por estado, categoría y ciudad.
- [ ] Filtrar por alcance local/nacional.
- [ ] Buscar por título o descripción (con espera de 350 ms).
- [ ] Limpiar filtros.
- [ ] Paginación conserva los filtros.
- [ ] Crear un borrador con datos mínimos.
- [ ] Crear un artículo nacional (`Ciudad = Nacional`).
- [ ] Crear y publicar con `fuente_tipo = propia`.
- [ ] Crear y publicar con una `fuente_url`.
- [ ] Intentar publicar sin fuente: se crea como borrador y se muestra el error.
- [ ] Editar un artículo y guardar.
- [ ] Cambiar estado con los botones de estado.
- [ ] Archivar un publicado.
- [ ] Eliminar un artículo y comprobar que desaparece del listado.
- [ ] El slug duplicado muestra `409`.
- [ ] La vista previa Markdown renderiza títulos, listas, código y enlaces.
- [ ] Subir una portada y comprobar la vista previa.
- [ ] Al salir con cambios aparece el aviso de descarte.

## Artículos — editor

- [ ] El listado muestra su ciudad y los nacionales.
- [ ] Los nacionales muestran “Solo lectura” y no ofrecen edición.
- [ ] Abrir por URL un artículo nacional muestra el formulario bloqueado.
- [ ] No aparece el selector de ciudad ni el filtro de ciudad/alcance.
- [ ] Crear un artículo: se guarda en su ciudad.
- [ ] Publicar un artículo propio.
- [ ] No puede publicar ni editar contenido nacional (la API responde `403`).

## Anuncios

- [ ] Crear un anuncio con imagen subida.
- [ ] Crear un anuncio con URL absoluta.
- [ ] Una URL relativa muestra error de validación.
- [ ] Activar y desactivar desde el listado.
- [ ] Definir fecha de inicio y fin; se muestran en el listado.
- [ ] Editar ubicación, prioridad, descripción y fechas.
- [ ] Eliminar un anuncio con confirmación.
- [ ] El editor solo ve anuncios de su ciudad.
- [ ] El admin crea un anuncio nacional.
- [ ] Verificar en la API pública que un anuncio de Camiri no aparece en Roboré.

## Categorías (admin)

- [ ] Crear con slug generado desde el nombre.
- [ ] Editar nombre y slug.
- [ ] Slug duplicado muestra `409`.
- [ ] Eliminar una categoría sin artículos.
- [ ] Eliminar una categoría con artículos muestra el error de la API.
- [ ] El editor no ve la sección y recibe “Sin acceso” si entra por URL.

## Ciudades (admin)

- [ ] Crear una ciudad.
- [ ] Editar colores, logo y WhatsApp; se ven los swatches.
- [ ] Desactivar y activar una ciudad.
- [ ] Slug duplicado muestra `409`.
- [ ] La UI no ofrece borrado.

## Usuarios (admin)

- [ ] Crear un editor con ciudad.
- [ ] Intentar crear un editor sin ciudad: validación en la UI.
- [ ] Crear un admin (ciudad nula).
- [ ] Editar el username.
- [ ] Cambiar la contraseña; el login usa la nueva.
- [ ] Dejar la contraseña vacía al editar: no cambia.
- [ ] Desactivar y activar un usuario.
- [ ] El admin no puede desactivarse ni cambiarse el rol a sí mismo.
- [ ] El editor no ve la sección y recibe “Sin acceso” si entra por URL.

## Imágenes

- [ ] Subir JPG, PNG, WebP y GIF.
- [ ] Rechazar un archivo de más de 8 MB.
- [ ] Rechazar un archivo que no sea imagen.
- [ ] La imagen se guarda en la carpeta de la ciudad correcta (o `nacional`).
- [ ] La vista previa carga a través de `/media`.

## Errores y estados

- [ ] `401`: vuelve al login con aviso.
- [ ] `403`: mensaje de permisos.
- [ ] `404`: estado “No encontrado” en formularios.
- [ ] `409`: slug o username duplicado visible.
- [ ] `422`: errores junto a los campos.
- [ ] `500`: mensaje genérico, sin detalles internos.
- [ ] Todas las pantallas tienen estados de carga, vacío y error.

## Build

- [ ] `pnpm build` termina sin errores.
- [ ] `dist/index.html` incluye el título del sitio.
- [ ] No quedan llamadas a `/login` viejo, `/is-auth`, `/art/create`, `/imgs` ni `/categorias` viejo.
- [ ] No hay contraseñas ni tokens en el bundle.
