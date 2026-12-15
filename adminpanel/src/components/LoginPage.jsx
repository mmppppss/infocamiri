import { useState } from 'preact/hooks'
import { useAuth } from '../lib/auth'
import { navigate } from '../lib/router'
import { Button, Field, Input } from './ui'

export default function LoginPage() {
  const { login, notice } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!username.trim() || !password) {
      setError('Escribe tu usuario y contraseña.')
      return
    }

    setLoading(true)
    try {
      await login(username.trim(), password)
      navigate('/')
    } catch (err) {
      setError(err.firstDetail() || err.message || 'No se pudo iniciar sesión.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div class="flex min-h-screen items-center justify-center bg-gray-950 px-4 py-10 text-gray-100">
      <div class="w-full max-w-sm">
        <div class="mb-6 text-center">
          <span class="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-sky-600 text-lg font-semibold text-white">
            N
          </span>
          <h1 class="mt-3 text-xl font-semibold tracking-tight">Panel de administración</h1>
          <p class="mt-1 text-sm text-gray-500">Acceso para editores y administradores.</p>
        </div>

        {notice && (
          <p class="mb-4 rounded-lg border border-sky-800/60 bg-sky-950/40 px-3 py-2 text-sm text-sky-200">
            {notice}
          </p>
        )}

        <form
          onSubmit={handleSubmit}
          class="space-y-4 rounded-xl border border-gray-800 bg-gray-900/70 p-5 shadow-xl"
        >
          <Field label="Usuario" htmlFor="username">
            <Input
              id="username"
              name="username"
              autocomplete="username"
              autofocus
              value={username}
              onInput={(event) => setUsername(event.currentTarget.value)}
            />
          </Field>

          <Field label="Contraseña" htmlFor="password">
            <Input
              id="password"
              name="password"
              type="password"
              autocomplete="current-password"
              value={password}
              onInput={(event) => setPassword(event.currentTarget.value)}
            />
          </Field>

          {error && (
            <p class="rounded-lg border border-rose-800/60 bg-rose-950/40 px-3 py-2 text-sm text-rose-200" role="alert">
              {error}
            </p>
          )}

          <Button type="submit" loading={loading} class="w-full">
            Entrar
          </Button>
        </form>
      </div>
    </div>
  )
}
