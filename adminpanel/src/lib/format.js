const DATE_FORMAT = new Intl.DateTimeFormat('es-BO', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const DATE_TIME_FORMAT = new Intl.DateTimeFormat('es-BO', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function toDate(value) {
  if (!value) return null
  // Las fechas sin hora (YYYY-MM-DD) se interpretan en hora local, no UTC.
  const text = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T00:00:00`
    : value
  const date = new Date(text)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatDate(value) {
  const date = toDate(value)
  return date ? DATE_FORMAT.format(date) : '—'
}

export function formatDateTime(value) {
  const date = toDate(value)
  return date ? DATE_TIME_FORMAT.format(date) : '—'
}

/** Convierte `media/ciudad/archivo.webp` en una URL servible. */
export function mediaUrl(path) {
  if (!path) return ''
  const raw = String(path).trim()
  if (!raw) return ''
  if (/^(https?:)?\/\//.test(raw) || raw.startsWith('data:')) return raw
  const base = (import.meta.env.VITE_MEDIA_BASE || '/media').replace(/\/+$/, '')
  if (raw.startsWith('/media/')) return `${base}/${raw.slice('/media/'.length)}`
  if (raw.startsWith('/')) return raw
  return `${base}/${raw.replace(/^media\//, '')}`
}

/**
 * Base pública del sitio.
 *
 * En producción suele ser el mismo origen desde el que se sirve el panel. Si
 * el build trae un `VITE_SITE_URL` local pero el panel se está sirviendo desde
 * un dominio real, se usa el origen real para no publicar enlaces a localhost.
 */
export function publicSiteBase() {
  const configured = (import.meta.env.VITE_SITE_URL || '').replace(/\/$/, '')
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const isLocal = (value) =>
    /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\]|[^/]+\.localhost)(?::\d+)?(?:\/|$)/i.test(
      value,
    )

  const localBuild = Boolean(configured && isLocal(configured) && origin && !isLocal(origin))
  return localBuild ? origin : configured || origin
}

/**
 * URL absoluta (https://…) de una imagen subida.
 *
 * Se usa al insertar imágenes en el Markdown: el artículo se guarda con la
 * ruta completa para que funcione igual en cualquier ciudad y fuera del panel.
 */
export function absoluteMediaUrl(path) {
  const url = mediaUrl(path)
  if (!url || /^(https?:)?\/\//.test(url)) return url

  const base = publicSiteBase()
  if (!base) return url
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`
}

export function siteUrl(path = '') {
  const base = publicSiteBase()
  if (!base) return ''
  return `${base}/${String(path).replace(/^\//, '')}`
}

export function truncate(text, max = 80) {
  const value = String(text || '')
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}
