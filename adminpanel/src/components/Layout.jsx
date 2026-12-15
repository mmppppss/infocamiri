import { useEffect, useState } from 'preact/hooks'
import { useAuth } from '../lib/auth'
import { publicSiteBase } from '../lib/format'
import { navigate, useRoute } from '../lib/router'
import { cx } from './ui'

const NAV = [
  { href: '/', label: 'Resumen' },
  { href: '/articulos', label: 'Artículos' },
  { href: '/anuncios', label: 'Anuncios' },
  { href: '/categorias', label: 'Categorías', admin: true },
  { href: '/ciudades', label: 'Ciudades', admin: true },
  { href: '/usuarios', label: 'Usuarios', admin: true },
]

function isActive(path, href) {
  if (href === '/') return path === '/'
  return path === href || path.startsWith(`${href}/`)
}

export default function Layout({ children }) {
  const { user, logout, isAdmin } = useAuth()
  const { path } = useRoute()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    setOpen(false)
  }, [path])

  async function handleLogout() {
    await logout()
    navigate('/')
  }

  const items = NAV.filter((item) => !item.admin || isAdmin)
  const siteUrl = publicSiteBase()

  return (
    <div class="min-h-screen bg-gray-950 text-gray-100">
      <header class="sticky top-0 z-40 border-b border-gray-800 bg-gray-950/90 backdrop-blur">
        <div class="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
          <button
            type="button"
            class="rounded-md p-2 text-gray-300 hover:bg-gray-800 md:hidden"
            aria-label="Abrir menú"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            <span class="block h-0.5 w-5 bg-current" />
            <span class="mt-1 block h-0.5 w-5 bg-current" />
            <span class="mt-1 block h-0.5 w-5 bg-current" />
          </button>

          <a href="#/" class="flex items-center gap-2 font-semibold tracking-tight">
            <span class="grid h-7 w-7 place-items-center rounded-lg bg-sky-600 text-sm text-white">
              N
            </span>
            <span>Panel</span>
          </a>

          <div class="ml-auto flex items-center gap-2">
            {siteUrl && (
              <a
                href={siteUrl}
                target="_blank"
                rel="noopener noreferrer"
                class="hidden rounded-md px-2.5 py-1.5 text-sm text-gray-400 hover:bg-gray-800 hover:text-gray-100 sm:inline"
              >
                Ver sitio ↗
              </a>
            )}
            <div class="hidden text-right sm:block">
              <p class="text-sm leading-tight text-gray-200">{user?.username}</p>
              <p class="text-xs leading-tight text-gray-500">
                {isAdmin ? 'Administrador' : 'Editor local'}
              </p>
            </div>
            <button
              type="button"
              class="rounded-md px-2.5 py-1.5 text-sm text-gray-300 ring-1 ring-inset ring-gray-700 hover:bg-gray-800"
              onClick={handleLogout}
            >
              Salir
            </button>
          </div>
        </div>

        {open && (
          <nav class="border-t border-gray-800 px-4 py-2 md:hidden" aria-label="Principal">
            {items.map((item) => (
              <a
                key={item.href}
                href={`#${item.href}`}
                class={cx(
                  'block rounded-md px-3 py-2 text-sm',
                  isActive(path, item.href)
                    ? 'bg-sky-950 text-sky-300'
                    : 'text-gray-300 hover:bg-gray-800',
                )}
              >
                {item.label}
              </a>
            ))}
          </nav>
        )}
      </header>

      <div class="mx-auto flex max-w-6xl gap-6 px-4 py-6">
        <aside class="hidden w-48 shrink-0 md:block">
          <nav class="sticky top-20 space-y-1" aria-label="Principal">
            {items.map((item) => (
              <a
                key={item.href}
                href={`#${item.href}`}
                class={cx(
                  'block rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive(path, item.href)
                    ? 'bg-sky-950 text-sky-300'
                    : 'text-gray-400 hover:bg-gray-900 hover:text-gray-100',
                )}
              >
                {item.label}
              </a>
            ))}
          </nav>
        </aside>

        <main class="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  )
}
