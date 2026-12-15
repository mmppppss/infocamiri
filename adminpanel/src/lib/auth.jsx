import { createContext } from 'preact'
import { useContext, useEffect, useState } from 'preact/hooks'
import { api, setUnauthorizedHandler } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let cancelled = false

    api
      .get('/me')
      .then((res) => {
        if (!cancelled) setUser(res?.data?.user || null)
      })
      .catch((error) => {
        if (cancelled) return
        setUser(null)
        if (error.status !== 401) {
          setNotice('No se pudo comprobar la sesión. ¿Está la API en marcha?')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(
    () =>
      setUnauthorizedHandler(() => {
        setUser(null)
        setNotice('Tu sesión expiró. Inicia sesión de nuevo.')
      }),
    [],
  )

  async function login(username, password) {
    const res = await api.post('/login', { username, password })
    setUser(res?.data?.user || null)
    setNotice('')
    return res?.data?.user || null
  }

  async function logout() {
    try {
      await api.post('/logout')
    } catch {
      // La sesión local se cierra igualmente.
    } finally {
      setUser(null)
      setNotice('')
    }
  }

  const value = {
    user,
    loading,
    notice,
    login,
    logout,
    isAdmin: user?.rol === 'admin',
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return context
}
