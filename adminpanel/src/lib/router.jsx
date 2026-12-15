import { createContext } from 'preact'
import { useContext, useEffect, useState } from 'preact/hooks'

const RouterContext = createContext({ path: '/', query: {} })

function parseHash() {
  const raw = window.location.hash.replace(/^#/, '') || '/'
  const [pathPart, queryString = ''] = raw.split('?')
  const path = pathPart.startsWith('/') ? pathPart : `/${pathPart}`
  const query = Object.fromEntries(new URLSearchParams(queryString))
  return { path: path || '/', query }
}

export function RouterProvider({ children }) {
  const [route, setRoute] = useState(parseHash)

  useEffect(() => {
    const onChange = () => setRoute(parseHash())
    window.addEventListener('hashchange', onChange)
    if (!window.location.hash) window.location.hash = '#/'
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  return <RouterContext.Provider value={route}>{children}</RouterContext.Provider>
}

export function useRoute() {
  return useContext(RouterContext)
}

/**
 * Cambia la ruta por hash. Los valores vacíos se eliminan de la query.
 * `path` siempre empieza por `/`.
 */
export function navigate(path, query) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query || {})) {
    if (value === undefined || value === null || value === '') continue
    params.set(key, String(value))
  }
  const queryString = params.toString()
  const target = path.startsWith('/') ? path : `/${path}`
  window.location.hash = `#${target}${queryString ? `?${queryString}` : ''}`
}
