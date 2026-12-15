import { useState } from 'preact/hooks'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { PRIORIDADES, UBICACIONES } from '../lib/constants'
import { formatDate, mediaUrl } from '../lib/format'
import { navigate, useRoute } from '../lib/router'
import { useAsync } from '../lib/useAsync'
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  Select,
  Spinner,
  useToast,
} from '../components/ui'

const PER_PAGE = 20

function locationLabel(value) {
  return UBICACIONES.find((item) => item.value === value)?.label || value || '—'
}

function priorityLabel(value) {
  return PRIORIDADES.find((item) => item.value === Number(value))?.label || value
}

export default function AdListPage() {
  const { isAdmin } = useAuth()
  const { query } = useRoute()
  const toast = useToast()

  const [busyId, setBusyId] = useState(null)
  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const ads = useAsync(
    (signal) =>
      api.get('/admin/ads', {
        query: {
          page: query.page || 1,
          per_page: PER_PAGE,
          location: query.location,
          active: query.active,
        },
        signal,
      }),
    [query.page, query.location, query.active],
  )

  function updateFilter(key, value) {
    navigate('/anuncios', { ...query, [key]: value || undefined, page: undefined })
  }

  async function toggleActive(ad) {
    setBusyId(ad.id)
    try {
      await api.patch(`/admin/ads/${ad.id}`, { activo: !ad.activo })
      toast.success(ad.activo ? 'Anuncio desactivado.' : 'Anuncio activado.')
      ads.reload()
    } catch (error) {
      toast.error(error.firstDetail() || error.message || 'No se pudo actualizar.')
    } finally {
      setBusyId(null)
    }
  }

  async function confirmDelete() {
    if (!toDelete) return
    setDeleting(true)
    try {
      await api.del(`/admin/ads/${toDelete.id}`)
      toast.success('Anuncio eliminado.')
      setToDelete(null)
      ads.reload()
    } catch (error) {
      toast.error(error.firstDetail() || error.message || 'No se pudo eliminar.')
    } finally {
      setDeleting(false)
    }
  }

  const rows = ads.data?.data || []
  const meta = ads.data?.meta
  const hasFilters = Boolean(query.location || query.active)

  return (
    <div class="space-y-4">
      <PageHeader
        title="Anuncios"
        description={
          isAdmin
            ? 'Anuncios de todas las ciudades y nacionales.'
            : 'Anuncios de tu ciudad.'
        }
        actions={<Button onClick={() => navigate('/anuncios/nuevo')}>Nuevo anuncio</Button>}
      />

      <div class="flex flex-wrap items-center gap-2 rounded-xl border border-gray-800 bg-gray-900/50 p-3">
        <Select
          aria-label="Filtrar por ubicación"
          fullWidth={false}
          class="w-auto"
          value={query.location || ''}
          onChange={(event) => updateFilter('location', event.currentTarget.value)}
        >
          <option value="">Todas las ubicaciones</option>
          {UBICACIONES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filtrar por estado"
          fullWidth={false}
          class="w-auto"
          value={query.active || ''}
          onChange={(event) => updateFilter('active', event.currentTarget.value)}
        >
          <option value="">Todos</option>
          <option value="true">Activos</option>
          <option value="false">Inactivos</option>
        </Select>

        {hasFilters && (
          <Button variant="ghost" size="sm" onClick={() => navigate('/anuncios')}>
            Limpiar filtros
          </Button>
        )}
      </div>

      {ads.error ? (
        <ErrorState error={ads.error} onRetry={ads.reload} />
      ) : ads.loading && !ads.data ? (
        <div class="flex items-center gap-2 text-sm text-gray-500">
          <Spinner /> Cargando anuncios…
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No hay anuncios"
          description={
            hasFilters
              ? 'Prueba a limpiar los filtros.'
              : 'Crea el primer anuncio para mostrarlo en el sitio.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={() => navigate('/anuncios')}>
                Limpiar filtros
              </Button>
            ) : (
              <Button onClick={() => navigate('/anuncios/nuevo')}>Nuevo anuncio</Button>
            )
          }
        />
      ) : (
        <div class="overflow-hidden rounded-xl border border-gray-800 bg-gray-900/50">
          <div class="hidden overflow-x-auto md:block">
            <table class="w-full text-left text-sm">
              <thead class="border-b border-gray-800 bg-gray-900 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th class="px-4 py-2.5 font-medium">Anuncio</th>
                  <th class="px-3 py-2.5 font-medium">Ciudad</th>
                  <th class="px-3 py-2.5 font-medium">Ubicación</th>
                  <th class="px-3 py-2.5 font-medium">Prioridad</th>
                  <th class="px-3 py-2.5 font-medium">Fechas</th>
                  <th class="px-3 py-2.5 font-medium">Estado</th>
                  <th class="px-3 py-2.5 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-gray-800">
                {rows.map((ad) => (
                  <tr key={ad.id} class="align-top hover:bg-gray-900/80">
                    <td class="px-4 py-3">
                      <div class="flex items-start gap-3">
                        <div class="h-12 w-16 shrink-0 overflow-hidden rounded-md bg-gray-800">
                          {ad.imagen ? (
                            <img src={mediaUrl(ad.imagen)} alt="" class="h-full w-full object-cover" />
                          ) : (
                            <div class="grid h-full place-items-center text-[10px] text-gray-600">
                              Sin imagen
                            </div>
                          )}
                        </div>
                        <div class="min-w-0">
                          <p class="max-w-xs truncate font-medium text-gray-200">{ad.titulo}</p>
                          {ad.descripcion && (
                            <p class="max-w-xs truncate text-xs text-gray-500">{ad.descripcion}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td class="px-3 py-3 text-gray-400">
                      {ad.ciudad?.nombre || 'Nacional'}
                    </td>
                    <td class="px-3 py-3 text-gray-400">{locationLabel(ad.ubicacion)}</td>
                    <td class="px-3 py-3 text-gray-400">{priorityLabel(ad.prioridad)}</td>
                    <td class="px-3 py-3 text-xs text-gray-500">
                      {ad.fecha_inicio || ad.fecha_fin ? (
                        <>
                          {formatDate(ad.fecha_inicio)} — {formatDate(ad.fecha_fin)}
                        </>
                      ) : (
                        'Siempre'
                      )}
                    </td>
                    <td class="px-3 py-3">
                      <Badge tone={ad.activo ? 'green' : 'gray'}>
                        {ad.activo ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </td>
                    <td class="px-3 py-3 text-right">
                      <div class="flex flex-wrap justify-end gap-1">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate(`/anuncios/${ad.id}`)}
                        >
                          Editar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          loading={busyId === ad.id}
                          disabled={busyId === ad.id}
                          onClick={() => toggleActive(ad)}
                        >
                          {ad.activo ? 'Desactivar' : 'Activar'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          class="text-rose-400 hover:text-rose-300"
                          onClick={() => setToDelete(ad)}
                        >
                          Eliminar
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul class="divide-y divide-gray-800 md:hidden">
            {rows.map((ad) => (
              <li key={ad.id} class="space-y-2 p-4">
                <div class="flex items-start gap-3">
                  <div class="h-14 w-20 shrink-0 overflow-hidden rounded-md bg-gray-800">
                    {ad.imagen ? (
                      <img src={mediaUrl(ad.imagen)} alt="" class="h-full w-full object-cover" />
                    ) : (
                      <div class="grid h-full place-items-center text-[10px] text-gray-600">
                        Sin imagen
                      </div>
                    )}
                  </div>
                  <div class="min-w-0 flex-1">
                    <p class="font-medium text-gray-200">{ad.titulo}</p>
                    <p class="text-xs text-gray-500">
                      {ad.ciudad?.nombre || 'Nacional'} · {locationLabel(ad.ubicacion)}
                    </p>
                    <div class="mt-1 flex flex-wrap gap-1.5">
                      <Badge tone={ad.activo ? 'green' : 'gray'}>
                        {ad.activo ? 'Activo' : 'Inactivo'}
                      </Badge>
                      <Badge tone="blue">{priorityLabel(ad.prioridad)}</Badge>
                    </div>
                  </div>
                </div>
                <div class="flex flex-wrap gap-1">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/anuncios/${ad.id}`)}
                  >
                    Editar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    loading={busyId === ad.id}
                    disabled={busyId === ad.id}
                    onClick={() => toggleActive(ad)}
                  >
                    {ad.activo ? 'Desactivar' : 'Activar'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    class="text-rose-400 hover:text-rose-300"
                    onClick={() => setToDelete(ad)}
                  >
                    Eliminar
                  </Button>
                </div>
              </li>
            ))}
          </ul>

          <div class="border-t border-gray-800 px-4 py-3">
            <Pagination
              meta={meta}
              onPage={(page) => navigate('/anuncios', { ...query, page })}
            />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminar anuncio"
        message={toDelete ? `¿Seguro que quieres eliminar «${toDelete.titulo}»?` : ''}
        confirmLabel="Eliminar"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  )
}
