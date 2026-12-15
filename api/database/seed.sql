USE `notired`;
SET NAMES utf8mb4;

-- Ciudades
INSERT INTO `ciudades` (`slug`, `nombre`, `color_primary`, `color_secondary`, `whatsapp`) VALUES
  ('camiri', 'Camiri', '#4fc3f7', '#0288d1', ''),
  ('robore', 'Roboré', '#7a1a1a', '#ffcc00', ''),
  ('puertosuarez', 'Puerto Suárez', '#0a5a2e', '#8aff8a', ''),
  ('san-matias', 'San Matías', '#1a3a7a', '#ffffff', '');

-- Categorías globales
INSERT INTO `categorias` (`nombre`, `slug`) VALUES
  ('Sociedad', 'sociedad'),
  ('Deportes', 'deportes'),
  ('Cultura', 'cultura'),
  ('Economía', 'economia'),
  ('Otro', 'otro');

-- Usuarios
-- Contraseña de prueba para todos: cambiar_esto_ya (solo local)
INSERT INTO `users` (`username`, `password`, `rol`, `ciudad_id`, `activo`) VALUES
  ('admin', '$2y$12$nniTLWLKY0m7dHqcH2Qki.2HkyG2Y3w.v5E303yS5TDOoNyjZ1lPS', 'admin', NULL, 1),
  ('editor_camiri', '$2y$12$nniTLWLKY0m7dHqcH2Qki.2HkyG2Y3w.v5E303yS5TDOoNyjZ1lPS', 'editor', 1, 1),
  ('editor_robore', '$2y$12$nniTLWLKY0m7dHqcH2Qki.2HkyG2Y3w.v5E303yS5TDOoNyjZ1lPS', 'editor', 2, 1);
