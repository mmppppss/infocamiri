import { useEffect, useState } from 'preact/hooks'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { allowedTransitions } from '../lib/constants'
import { formatDateTime, mediaUrl } from '../lib/format'
import { navigate, useRoute } from '../lib/router'
import { useAsync } from '../lib/useAsync'
import StatusBadge from '../components/StatusBadge'
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Pagination,
  Select,
  Spinner,
  useToast,
} from '../components/ui'

const PER_PAGE = 20

export default function ArticleListPage() {
  const { isAdmin } = useAuth()
  const { query } = useRoute()
  const toast = useToast()

  const [search, setSearch] = useState(query.q || '')
  const [busyId, setBusyId] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const categories = useAsync(
    (signal) => api.get('/admin/categories', { signal }).then((res) => res?.data || []),
    [],
  )

  const cities = useAsync(
    (signal) =>
      isAdmin
        ? api.get('/admin/cities', { signal }).then((res) => res?.data || [])
        : Promise.resolve([]),
    [isAdmin],
  )

  const apiQuery = {
    page: query.page || 1,
    per_page: PER_PAGE,
    q: query.q,
    status: query.status,
    categoria: query.categoria,
  }
  if (isAdmin) {
    apiQuery.ciudad_id = query.ciudad_id
    apiQuery.scope = query.scope
  }

  const articles = useAsync(
    (signal) => api.get('/admin/articles', { query: apiQuery, signal }),
    [query.page, query.q, query.status, query.categoria, query.ciudad_id, query.scope, isAdmin],
  )

  useEffect(() => {
    setSearch(query.q || '')
  }, [query.q])

  useEffect(() => {
    const current = query.q || ''
    if (search === current) return
    const timer = setTimeout(() => {
      navigate('/articulos', {
        ...query,
        q: search || undefined,
        page: undefined,
      })
    }, 350)
    return () => clearTimeout(timer)
  }, [search, query.q, query.status, query.categoria, query.ciudad_id, query.scope])

  function updateFilter(key, value) {
    const next = { ...query, [key]: value || undefined, page: undefined }
    if (key === 'ciudad_id' && value) next.scope = undefined
    if (key === 'scope' && value === 'nacional') next.ciudad_id = undefined
    navigate('/articulos', next)
  }

  function clearFilters() {
    setSearch('')
    navigate('/articulos')
  }

  async function changeStatus(article, status) {
    setBusyId(article.id)
    try {
      await api.patch(`/admin/articles/${article.id}`, { status })
      toast.success(status === 'publicado' ? 'Artículo publicado.' : 'Estado actualizado.')
      articles.reload()
    } catch (error) {
      toast.error(error.firstDetail() || error.message || 'No se pudo cambiar el estado.')
    } finally {
      setBusyId(null)
    }
  }

  async function confirmDelete() {
    if (!toDelete) return
    setDeleting(true)
    try {
      await api.del(`/admin/articles/${toDelete.id}`)
      toast.success('Artículo eliminado.')
      setToDelete(null)
      articles.reload()
    } catch (error) {
      toast.error(error.firstDetail() || error.message || 'No se pudo eliminar.')
    } finally {
      setDeleting(false)
    }
  }

  const hasFilters = Boolean(
    query.q || query.status || query.categoria || query.ciudad_id || query.scope,
  )

  const rows = articles.data?.data || []
  const meta = articles.data?.meta

  function canEdit(article) {
    return isAdmin || article.ciudad_id !== null
  }

  function actions(article) {
    if (!canEdit(article)) {
      return <Badge tone="purple">Solo lectura</Badge>
    }
    const transitions = allowedTransitions(isAdmin ? 'admin' : 'editor', article.status)
    const busy = busyId === article.id
    return (
      <div class="flex flex-wrap items-center gap-1">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => navigate(`/articulos/${article.id}`)}
        >
          Editar
        </Button>
        {transitions.includes('publicado') && (
          <Button
            variant="secondary"
            size="sm"
            loading={busy}
            disabled={busy}
            onClick={() => changeStatus(article, 'publicado')}
          >
            Publicar
          </Button>
        )}
        {transitions.includes('archivado') && (
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => changeStatus(article, 'archivado')}
          >
            Archivar
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          class="text-rose-400 hover:text-rose-300"
          onClick={() => setToDelete(article)}
        >
          Eliminar
        </Button>
      </div>
    )
  }

  return (
    <div class="space-y-4">
      <PageHeader
        title="Artículos"
        description={
          isAdmin
            ? 'Todo el contenido de la red, local y nacional.'
            : 'Tu ciudad y los artículos nacionales (solo lectura).'
        }
        actions={<Button onClick={() => navigate('/articulos/nuevo')}>Nuevo artículo</Button>}
      />

      <div class="rounded-xl border border-gray-800 bg-gray-900/50 p-3">
        <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            type="search"
            placeholder="Buscar por título o descripción…"
            aria-label="Buscar artículos"
            value={search}
            onInput={(event) => setSearch(event.currentTarget.value)}
          />

          <Select
            aria-label="Filtrar por estado"
            value={query.status || ''}
            onChange={(event) => updateFilter('status', event.currentTarget.value)}
          >
            <option value="">Todos los estados</option>
            <option value="borrador">Borrador</option>
            <option value="pendiente">Pendiente</option>
            <option value="publicado">Publicado</option>
            <option value="rechazado">Rechazado</option>
            <option value="archivado">Archivado</option>
          </Select>

          <Select
            aria-label="Filtrar por categoría"
            value={query.categoria || ''}
            onChange={(event) => updateFilter('categoria', event.currentTarget.value)}
          >
            <option value="">Todas las categorías</option>
            {(categories.data || []).map((category) => (
              <option key={category.id} value={category.slug}>
                {category.nombre}
              </option>
            ))}
          </Select>

          {isAdmin ? (
            <Select
              aria-label="Filtrar por ciudad"
              value={query.ciudad_id || ''}
              onChange={(event) => updateFilter('ciudad_id', event.currentTarget.value)}
            >
              <option value="">Todas las ciudades</option>
              {(cities.data || []).map((city) => (
                <option key={city.id} value={city.id}>
                  {city.nombre}
                </option>
              ))}
            </Select>
          ) : (
            <div class="hidden lg:block" />
          )}
        </div>

        {isAdmin && (
          <div class="mt-2 flex flex-wrap items-center gap-2">
            <Select
              aria-label="Alcance"
              fullWidth={false}
              class="w-auto"
              value={query.scope || 'todos'}
              disabled={Boolean(query.ciudad_id)}
              onChange={(event) => updateFilter('scope', event.currentTarget.value)}
            >
              <option value="todos">Local y nacional</option>
              <option value="local">Solo local</option>
              <option value="nacional">Solo nacional</option>
            </Select>
            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Limpiar filtros
              </Button>
            )}
          </div>
        )}
        {!isAdmin && hasFilters && (
          <div class="mt-2">
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Limpiar filtros
            </Button>
          </div>
        )}
      </div>

      {articles.error ? (
        <ErrorState error={articles.error} onRetry={articles.reload} />
      ) : articles.loading && !articles.data ? (
        <div class="flex items-center gap-2 text-sm text-gray-500">
          <Spinner /> Cargando artículos…
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No hay artículos con estos filtros"
          description={
            hasFilters
              ? 'Prueba a limpiar los filtros o cambiar la búsqueda.'
              : 'Crea el primer artículo para empezar.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={clearFilters}>
                Limpiar filtros
              </Button>
            ) : (
              <Button onClick={() => navigate('/articulos/nuevo')}>Nuevo artículo</Button>
            )
          }
        />
      ) : (
        <div class="overflow-hidden rounded-xl border border-gray-800 bg-gray-900/50">
          <div class="hidden overflow-x-auto md:block">
            <table class="w-full text-left text-sm">
              <thead class="border-b border-gray-800 bg-gray-900 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th class="px-4 py-2.5 font-medium">Artículo</th>
                  <th class="px-3 py-2.5 font-medium">Estado</th>
                  <th class="px-3 py-2.5 font-medium">Categoría</th>
                  <th class="px-3 py-2.5 font-medium">Ciudad</th>
                  <th class="px-3 py-2.5 font-medium">Actualizado</th>
                  <th class="px-3 py-2.5 font-medium">Vistas</th>
                  <th class="px-3 py-2.5 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-800">
                {rows.map((article) => (
                  <tr key={article.id} class="align-top hover:bg-gray-900/80">
                    <td class="px-4 py-3">
                      <div class="flex items-start gap-3">
                        <div class="h-12 w-16 shrink-0 overflow-hidden rounded-md bg-gray-800">
                          {article.img ? (
                            <img
                              src={mediaUrl(article.img)}
                              alt=""
                              class="h-full w-full object-cover"
                            />
                          ) : (
                            <div class="grid h-full place-items-center text-[10px] text-gray-600">
                              Sin imagen
                            </div>
                          )}
                        </div>
                        <div class="min-w-0">
                          <button
                            type="button"
                            class="block max-w-xs truncate text-left font-medium text-gray-200 hover:text-sky-300"
                            onClick={() =>
                              canEdit(article)
                                ? navigate(`/articulos/${article.id}`)
                                : undefined
                            }
                          >
                            {article.titulo}
                          </button>
                          <p class="truncate text-xs text-gray-500">/{article.enlace}</p>
                          <p class="mt-0.5 text-xs text-gray-500">
                            {article.autor || 'Sin autor'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td class="px-3 py-3">
                      <StatusBadge status={article.status} />
                    </td>
                    <td class="px-3 py-3 text-gray-400">
                      {article.categoria?.nombre || '—'}
                    </td>
                    <td class="px-3 py-3 text-gray-400">
                      {article.ciudad?.nombre || 'Nacional'}
                    </td>
                    <td class="px-3 py-3 text-xs text-gray-500">
                      {formatDateTime(article.updated_at)}
                    </td>
                    <td class="px-3 py-3 tabular-nums text-gray-400">{article.vistas}</td>
                    <td class="px-3 py-3 text-right">{actions(article)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul class="divide-y divide-gray-800 md:hidden">
            {rows.map((article) => (
              <li key={article.id} class="space-y-2 p-4">
                <div class="flex items-start gap-3">
                  <div class="h-14 w-20 shrink-0 overflow-hidden rounded-md bg-gray-800">
                    {article.img ? (
                      <img
                        src={mediaUrl(article.img)}
                        alt=""
                        class="h-full w-full object-cover"
                      />
                    ) : (
                      <div class="grid h-full place-items-center text-[10px] text-gray-600">
                        Sin imagen
                      </div>
                    )}
                  </div>
                  <div class="min-w-0 flex-1">
                    <p class="font-medium text-gray-200">{article.titulo}</p>
                    <p class="text-xs text-gray-500">
                      {article.ciudad?.nombre || 'Nacional'} · {article.categoria?.nombre || 'Sin categoría'}
                    </p>
                    <div class="mt-1 flex flex-wrap gap-1.5">
                      <StatusBadge status={article.status} />
                    </div>
                  </div>
                </div>
                <p class="text-xs text-gray-500">
                  {formatDateTime(article.updated_at)} · {article.vistas} vistas
                </p>
                {actions(article)}
              </li>
            ))}
          </ul>

          <div class="border-t border-gray-800 px-4 py-3">
            <Pagination
              meta={meta}
              onPage={(page) => navigate('/articulos', { ...query, page })}
            />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminar artículo"
        message={
          toDelete
            ? `¿Seguro que quieres eliminar «${toDelete.titulo}»? Se ocultará del sitio y del panel.`
            : ''
        }
        confirmLabel="Eliminar"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  )
}
