Use notired;

-- DATOS INICIALES

INSERT INTO `ciudades` (`slug`, `nombre`, `color_primary`, `color_secondary`, `whatsapp`) VALUES
  ('puertosuarez', 'Puerto Suárez', '#0a5a2e', '#8aff8a', ''),
  ('robore', 'Roboré', '#7a1a1a', '#ffcc00', ''),
  ('san-matias', 'San Matías', '#1a3a7a', '#ffffff', '');

INSERT INTO `categorias` (`nombre`, `slug`) VALUES
  ('Sociedad', 'sociedad'),
  ('Deportes', 'deportes'),
  ('Cultura', 'cultura'),
  ('Economia', 'economia'),
  ('Otro', 'otro');

-- Superadmin: password = "cambiar_esto_ya" (bcrypt). Cambiar en primer acceso.
-- ciudad_id NULL = ve todo
INSERT INTO `users` (`username`, `password`, `rol`, `ciudad_id`) VALUES
  ('admin', '$2y$10$Zm9vYmFyYmF6cXV1ZXgvbG9jYWxpemFjb2xvcmFkb2NvbWFjay4', 'admin', NULL);

-- Ejemplo editor de Roboré (ciudad id 2). Descomenta cuando lo necesites:
-- INSERT INTO `users` (`username`, `password`, `rol`, `ciudad_id`) VALUES
--   ('editor_robore', '$2y$10$...tu_hash...', 'editor', 2);
