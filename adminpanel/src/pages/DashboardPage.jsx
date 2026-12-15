import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { formatDateTime } from '../lib/format'
import { navigate } from '../lib/router'
import { useAsync } from '../lib/useAsync'
import StatusBadge from '../components/StatusBadge'
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Spinner,
} from '../components/ui'

function loadDashboard(signal) {
  return Promise.all([
    api.get('/admin/articles', { query: { per_page: 1, status: 'borrador' }, signal }),
    api.get('/admin/articles', { query: { per_page: 1, status: 'pendiente' }, signal }),
    api.get('/admin/articles', { query: { per_page: 1, status: 'publicado' }, signal }),
    api.get('/admin/ads', { query: { per_page: 1, active: 'true' }, signal }),
    api.get('/admin/articles', { query: { per_page: 5 }, signal }),
  ]).then(([borradores, pendientes, publicados, anuncios, recientes]) => ({
    borradores: borradores?.meta?.total || 0,
    pendientes: pendientes?.meta?.total || 0,
    publicados: publicados?.meta?.total || 0,
    anuncios: anuncios?.meta?.total || 0,
    recientes: recientes?.data || [],
  }))
}

export default function DashboardPage() {
  const { user, isAdmin } = useAuth()
  const { data, error, loading, reload } = useAsync(loadDashboard, [])

  const cards = [
    { label: 'Borradores', value: data?.borradores, href: '/articulos?status=borrador' },
    { label: 'Pendientes', value: data?.pendientes, href: '/articulos?status=pendiente' },
    { label: 'Publicados', value: data?.publicados, href: '/articulos?status=publicado' },
    { label: 'Anuncios activos', value: data?.anuncios, href: '/anuncios?active=true' },
  ]

  return (
    <div class="space-y-6">
      <PageHeader
        title={`Hola, ${user?.username || 'editor'}`}
        description={
          isAdmin
            ? 'Resumen global de la red.'
            : 'Resumen de tu ciudad. Los artículos nacionales aparecen solo para lectura.'
        }
        actions={
          <>
            <Button onClick={() => navigate('/articulos/nuevo')}>Nuevo artículo</Button>
            <Button variant="secondary" onClick={() => navigate('/anuncios/nuevo')}>
              Nuevo anuncio
            </Button>
          </>
        }
      />

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <div class="flex items-center gap-2 text-sm text-gray-500">
          <Spinner /> Cargando resumen…
        </div>
      ) : (
        <>
          <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {cards.map((card) => (
              <a
                key={card.label}
                href={`#${card.href}`}
                class="rounded-xl border border-gray-800 bg-gray-900/60 px-4 py-4 transition-colors hover:border-sky-700/70 hover:bg-gray-900"
              >
                <p class="text-2xl font-semibold tabular-nums text-gray-100">
                  {card.value ?? 0}
                </p>
                <p class="mt-1 text-xs font-medium uppercase tracking-wide text-gray-500">
                  {card.label}
                </p>
              </a>
            ))}
          </div>

          <section class="rounded-xl border border-gray-800 bg-gray-900/50">
            <div class="flex items-center justify-between border-b border-gray-800 px-4 py-3">
              <h2 class="text-sm font-semibold text-gray-200">Últimos artículos actualizados</h2>
              <a href="#/articulos" class="text-xs text-sky-400 hover:text-sky-300">
                Ver todos
              </a>
            </div>

            {data?.recientes?.length ? (
              <ul class="divide-y divide-gray-800">
                {data.recientes.map((article) => (
                  <li key={article.id} class="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div class="min-w-0 flex-1">
                      <a
                        href={`#/articulos/${article.id}`}
                        class="block truncate text-sm font-medium text-gray-200 hover:text-sky-300"
                      >
                        {article.titulo}
                      </a>
                      <p class="mt-0.5 text-xs text-gray-500">
                        {article.ciudad?.nombre || 'Nacional'} · {formatDateTime(article.updated_at)}
                      </p>
                    </div>
                    <StatusBadge status={article.status} />
                    {article.ciudad_id === null && (
                      <Badge tone="purple">Nacional</Badge>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <div class="p-4">
                <EmptyState
                  title="Todavía no hay artículos"
                  description="Crea el primero para empezar."
                  action={
                    <Button onClick={() => navigate('/articulos/nuevo')}>
                      Nuevo artículo
                    </Button>
                  }
                />
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
