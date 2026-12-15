export const STATUSES = [
  { value: 'borrador', label: 'Borrador' },
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'publicado', label: 'Publicado' },
  { value: 'rechazado', label: 'Rechazado' },
  { value: 'archivado', label: 'Archivado' },
]

export const STATUS_LABELS = Object.fromEntries(
  STATUSES.map(({ value, label }) => [value, label]),
)

export const FUENTE_TIPOS = [
  { value: 'propia', label: 'Propia' },
  { value: 'alcaldia', label: 'Alcaldía' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'radio', label: 'Radio' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'agente_ia', label: 'Agente IA' },
]

export const UBICACIONES = [
  { value: 'header', label: 'Cabecera' },
  { value: 'footer', label: 'Pie de página' },
  { value: 'inline', label: 'Dentro del artículo' },
  { value: 'sidebar', label: 'Barra lateral (retirada)' },
  { value: 'popup', label: 'Ventana emergente (retirada)' },
]

export const PRIORIDADES = [
  { value: 1, label: 'Alta (1)' },
  { value: 2, label: 'Media (2)' },
  { value: 3, label: 'Baja (3)' },
]

export const ROLES = [
  { value: 'editor', label: 'Editor' },
  { value: 'admin', label: 'Administrador' },
]

const EDITOR_TRANSITIONS = {
  borrador: ['pendiente', 'publicado', 'archivado'],
  pendiente: ['borrador', 'publicado', 'archivado'],
  publicado: ['archivado'],
  rechazado: ['borrador', 'pendiente'],
  archivado: ['borrador'],
}

/** Estados a los que puede pasar un usuario desde el estado actual. */
export function allowedTransitions(rol, current) {
  if (!current) return []
  if (rol === 'admin') {
    return STATUSES.map((s) => s.value).filter((value) => value !== current)
  }
  return EDITOR_TRANSITIONS[current] || []
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
