const API_BASE = (import.meta.env.VITE_API_BASE || '/api/v1').replace(/\/+$/, '')

/** Error de la API con el código y los detalles de validación. */
export class ApiError extends Error {
  constructor(status, code, message, details = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }

  /** Primer mensaje de validación, útil para un toast. */
  firstDetail() {
    const value = Object.values(this.details || {}).find(Boolean)
    return typeof value === 'string' ? value : ''
  }
}

let onUnauthorized = null

/** Registra el manejador de sesión expirada. Devuelve la función para quitarlo. */
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
  return () => {
    if (onUnauthorized === handler) onUnauthorized = null
  }
}

function buildQuery(query) {
  if (!query) return ''
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue
    params.set(key, String(value))
  }
  const text = params.toString()
  return text ? `?${text}` : ''
}

async function request(method, path, { body, query, signal } = {}) {
  const headers = { Accept: 'application/json' }
  let payload

  if (body instanceof FormData) {
    payload = body
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }

  let response
  try {
    response = await fetch(`${API_BASE}${path}${buildQuery(query)}`, {
      method,
      headers,
      body: payload,
      credentials: 'include',
      signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new ApiError(0, 'NETWORK_ERROR', 'No se pudo conectar con la API.')
  }

  const text = await response.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = null
    }
  }

  if (!response.ok) {
    // Un 401 en /me o /login solo significa "sin sesión", no "sesión expirada".
    if (response.status === 401 && path !== '/me' && path !== '/login') {
      onUnauthorized?.()
    }
    const error = data?.error || {}
    throw new ApiError(
      response.status,
      error.code || 'ERROR',
      error.message || `Error ${response.status}`,
      error.details || {},
    )
  }

  return data
}

export const api = {
  get: (path, options) => request('GET', path, options),
  post: (path, body, options) => request('POST', path, { ...options, body }),
  patch: (path, body, options) => request('PATCH', path, { ...options, body }),
  del: (path, options) => request('DELETE', path, options),

  /** Sube una imagen. `ciudadId` solo se envía para el admin. */
  upload(path, file, { ciudadId, signal } = {}) {
    const form = new FormData()
    form.append('file', file)
    if (ciudadId !== undefined && ciudadId !== null && ciudadId !== '') {
      form.append('ciudad_id', String(ciudadId))
    }
    return request('POST', path, { body: form, signal })
  },
}
