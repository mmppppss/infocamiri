import { useEffect, useState } from 'preact/hooks'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { PRIORIDADES, UBICACIONES } from '../lib/constants'
import { mediaUrl } from '../lib/format'
import { navigate } from '../lib/router'
import { useAsync } from '../lib/useAsync'
import UploadButton from '../components/UploadButton'
import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  ErrorState,
  Field,
  Input,
  PageHeader,
  Select,
  Spinner,
  Textarea,
  useToast,
} from '../components/ui'

const EMPTY = {
  titulo: '',
  imagen: '',
  enlace: '',
  ubicacion: 'header',
  descripcion: '',
  prioridad: '2',
  activo: true,
  fecha_inicio: '',
  fecha_fin: '',
  ciudad_id: '',
}

function formFromAd(ad) {
  return {
    titulo: ad.titulo || '',
    imagen: ad.imagen || '',
    enlace: ad.enlace || '',
    ubicacion: ad.ubicacion || 'header',
    descripcion: ad.descripcion || '',
    prioridad: String(ad.prioridad || 2),
    activo: Boolean(ad.activo),
    fecha_inicio: (ad.fecha_inicio || '').slice(0, 10),
    fecha_fin: (ad.fecha_fin || '').slice(0, 10),
    ciudad_id: ad.ciudad_id ? String(ad.ciudad_id) : '',
  }
}

function isValidUrl(value) {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function validate(form) {
  const errors = {}
  if (!form.titulo.trim()) errors.titulo = 'El título es obligatorio.'
  else if (form.titulo.trim().length > 200) errors.titulo = 'Máximo 200 caracteres.'

  if (!form.ubicacion) errors.ubicacion = 'Elige una ubicación.'
  if (form.descripcion.length > 500) errors.descripcion = 'Máximo 500 caracteres.'
  if (form.imagen.length > 255) errors.imagen = 'Ruta de imagen demasiado larga.'
  if (form.enlace.trim() && !isValidUrl(form.enlace.trim())) {
    errors.enlace = 'Escribe una URL absoluta (https://…).'
  }
  if (form.fecha_inicio && form.fecha_fin && form.fecha_inicio > form.fecha_fin) {
    errors.fecha_fin = 'La fecha final no puede ser anterior a la inicial.'
  }
  return errors
}

function buildPayload(form, isAdmin) {
  const payload = {
    titulo: form.titulo.trim(),
    imagen: form.imagen.trim(),
    enlace: form.enlace.trim(),
    ubicacion: form.ubicacion,
    descripcion: form.descripcion.trim(),
    prioridad: Number(form.prioridad),
    activo: Boolean(form.activo),
    fecha_inicio: form.fecha_inicio || null,
    fecha_fin: form.fecha_fin || null,
  }
  if (isAdmin) {
    payload.ciudad_id = form.ciudad_id ? Number(form.ciudad_id) : null
  }
  return payload
}

export default function AdFormPage({ id }) {
  const { isAdmin } = useAuth()
  const toast = useToast()

  const { data, error, loading, reload } = useAsync(
    async (signal) => {
      const [citiesRes, adRes] = await Promise.all([
        isAdmin ? api.get('/admin/cities', { signal }) : Promise.resolve(null),
        id ? api.get(`/admin/ads/${id}`, { signal }) : Promise.resolve(null),
      ])
      return {
        cities: citiesRes?.data || [],
        ad: adRes?.data || null,
      }
    },
    [id, isAdmin],
  )

  const [form, setForm] = useState(EMPTY)
  const [snapshot, setSnapshot] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)

  useEffect(() => {
    if (!data) return
    const next = data.ad ? formFromAd(data.ad) : { ...EMPTY }
    setForm(next)
    setErrors({})
    setSnapshot(JSON.stringify(next))
  }, [data])

  const dirty = snapshot !== null && JSON.stringify(form) !== snapshot

  useEffect(() => {
    if (!dirty) return
    const handler = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty])

  function setField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  async function save() {
    if (saving) return
    const validation = validate(form)
    if (Object.keys(validation).length > 0) {
      setErrors(validation)
      toast.error('Revisa los campos marcados.')
      return
    }

    setErrors({})
    setSaving(true)
    const payload = buildPayload(form, isAdmin)

    try {
      if (!id) {
        const created = await api.post('/admin/ads', payload)
        toast.success('Anuncio creado.')
        navigate(`/anuncios/${created.data.id}`)
        return
      }

      const updated = await api.patch(`/admin/ads/${id}`, payload)
      const next = formFromAd(updated.data)
      setForm(next)
      setSnapshot(JSON.stringify(next))
      toast.success('Cambios guardados.')
      reload()
    } catch (error) {
      if (error.status === 422 && error.details) setErrors(error.details)
      toast.error(error.firstDetail() || error.message || 'No se pudo guardar el anuncio.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      await api.del(`/admin/ads/${id}`)
      toast.success('Anuncio eliminado.')
      navigate('/anuncios')
    } catch (error) {
      toast.error(error.firstDetail() || error.message || 'No se pudo eliminar.')
    } finally {
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  function goBack() {
    if (dirty) setConfirmLeave(true)
    else navigate('/anuncios')
  }

  if (error) {
    return (
      <div class="space-y-4">
        <PageHeader title="Anuncio" />
        <ErrorState error={error} onRetry={reload} />
        <Button variant="secondary" onClick={() => navigate('/anuncios')}>
          Volver al listado
        </Button>
      </div>
    )
  }

  if (loading && !data) {
    return (
      <div class="flex items-center gap-2 text-sm text-gray-500">
        <Spinner /> Cargando anuncio…
      </div>
    )
  }

  const ad = data?.ad

  return (
    <div class="space-y-4">
      <PageHeader
        title={id ? 'Editar anuncio' : 'Nuevo anuncio'}
        description={
          id
            ? 'Los cambios se aplican al instante en el sitio.'
            : 'Se mostrará en el sitio según su ubicación, prioridad y fechas.'
        }
        actions={
          <Button variant="secondary" onClick={goBack}>
            Volver
          </Button>
        }
      />

      {id && ad && (
        <div class="flex flex-wrap items-center gap-2 text-xs text-gray-500">
          <Badge tone={ad.activo ? 'green' : 'gray'}>
            {ad.activo ? 'Activo' : 'Inactivo'}
          </Badge>
          <Badge tone={ad.ciudad_id === null ? 'purple' : 'blue'}>
            {ad.ciudad?.nombre || 'Nacional'}
          </Badge>
          {dirty && <span class="text-amber-400">Cambios sin guardar</span>}
        </div>
      )}

      <form
        novalidate
        onSubmit={(event) => {
          event.preventDefault()
          save()
        }}
        class="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]"
      >
        <div class="space-y-4 rounded-xl border border-gray-800 bg-gray-900/50 p-4">
          <Field label="Título" htmlFor="titulo" required error={errors.titulo}>
            <Input
              id="titulo"
              value={form.titulo}
              maxLength={200}
              invalid={Boolean(errors.titulo)}
              onInput={(event) => setField('titulo', event.currentTarget.value)}
            />
          </Field>

          <Field
            label="Imagen"
            htmlFor="imagen"
            error={errors.imagen}
            hint="Se recomienda una imagen horizontal. Se convierte a WebP al subirla."
          >
            <div class="flex flex-wrap items-center gap-2">
              <Input
                id="imagen"
                class="min-w-0 flex-1"
                value={form.imagen}
                maxLength={255}
                invalid={Boolean(errors.imagen)}
                onInput={(event) => setField('imagen', event.currentTarget.value)}
              />
              <UploadButton
                ciudadId={isAdmin ? form.ciudad_id : undefined}
                onUploaded={(uploaded) => setField('imagen', uploaded.path)}
              />
            </div>
            {form.imagen && (
              <div class="mt-2 flex items-start gap-2">
                <img
                  src={mediaUrl(form.imagen)}
                  alt="Vista previa del anuncio"
                  class="h-24 w-36 rounded-lg border border-gray-700 object-cover"
                />
                <Button variant="ghost" size="sm" onClick={() => setField('imagen', '')}>
                  Quitar
                </Button>
              </div>
            )}
          </Field>

          <Field
            label="Enlace"
            htmlFor="enlace"
            error={errors.enlace}
            hint="URL absoluta (https://…). Déjalo vacío si el anuncio no enlaza a ningún sitio."
          >
            <Input
              id="enlace"
              type="url"
              placeholder="https://…"
              value={form.enlace}
              maxLength={500}
              invalid={Boolean(errors.enlace)}
              onInput={(event) => setField('enlace', event.currentTarget.value)}
            />
          </Field>

          <div class="grid gap-4 sm:grid-cols-2">
            <Field label="Ubicación" htmlFor="ubicacion" required error={errors.ubicacion}>
              <Select
                id="ubicacion"
                value={form.ubicacion}
                invalid={Boolean(errors.ubicacion)}
                onChange={(event) => setField('ubicacion', event.currentTarget.value)}
              >
                {UBICACIONES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Prioridad" htmlFor="prioridad" hint="1 = mayor prioridad.">
              <Select
                id="prioridad"
                value={form.prioridad}
                onChange={(event) => setField('prioridad', event.currentTarget.value)}
              >
                {PRIORIDADES.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Descripción" htmlFor="descripcion" error={errors.descripcion}>
            <Textarea
              id="descripcion"
              rows={3}
              maxLength={500}
              value={form.descripcion}
              invalid={Boolean(errors.descripcion)}
              onInput={(event) => setField('descripcion', event.currentTarget.value)}
            />
          </Field>

          <div class="grid gap-4 sm:grid-cols-2">
            <Field label="Visible desde" htmlFor="fecha_inicio">
              <Input
                id="fecha_inicio"
                type="date"
                value={form.fecha_inicio}
                onInput={(event) => setField('fecha_inicio', event.currentTarget.value)}
              />
            </Field>

            <Field label="Visible hasta" htmlFor="fecha_fin" error={errors.fecha_fin}>
              <Input
                id="fecha_fin"
                type="date"
                value={form.fecha_fin}
                invalid={Boolean(errors.fecha_fin)}
                onInput={(event) => setField('fecha_fin', event.currentTarget.value)}
              />
            </Field>
          </div>

          {isAdmin && (
            <Field label="Ciudad" htmlFor="ciudad" hint="«Nacional» se muestra en todas las ciudades.">
              <Select
                id="ciudad"
                value={form.ciudad_id}
                onChange={(event) => setField('ciudad_id', event.currentTarget.value)}
              >
                <option value="">Nacional</option>
                {(data?.cities || []).map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.nombre}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          <Checkbox
            label="Anuncio activo"
            hint="Los anuncios inactivos no se muestran en el sitio."
            checked={form.activo}
            onChange={(event) => setField('activo', event.currentTarget.checked)}
          />

          <div class="flex flex-wrap items-center gap-2 border-t border-gray-800 pt-4">
            <Button type="submit" loading={saving}>
              {id ? 'Guardar cambios' : 'Crear anuncio'}
            </Button>
            {id && (
              <Button
                variant="ghost"
                class="ml-auto text-rose-400 hover:text-rose-300"
                disabled={saving}
                onClick={() => setConfirmDelete(true)}
              >
                Eliminar
              </Button>
            )}
          </div>
        </div>

        <aside class="rounded-xl border border-gray-800 bg-gray-900/50 p-4 lg:sticky lg:top-20">
          <p class="mb-3 text-xs font-medium uppercase tracking-wide text-gray-500">
            Vista previa
          </p>
          <div class="overflow-hidden rounded-lg border border-gray-700 bg-gray-950">
            {form.imagen ? (
              <img
                src={mediaUrl(form.imagen)}
                alt=""
                class="aspect-[2/1] w-full object-cover"
              />
            ) : (
              <div class="grid aspect-[2/1] place-items-center bg-gray-800 text-xs text-gray-500">
                Sin imagen
              </div>
            )}
            <div class="space-y-1 p-3">
              <p class="font-medium text-gray-100">{form.titulo || 'Título del anuncio'}</p>
              {form.descripcion && (
                <p class="text-sm text-gray-400">{form.descripcion}</p>
              )}
              {form.enlace && (
                <p class="truncate text-xs text-sky-400">{form.enlace}</p>
              )}
            </div>
          </div>
          <p class="mt-3 text-xs text-gray-500">
            Ubicación: {UBICACIONES.find((item) => item.value === form.ubicacion)?.label}
          </p>
        </aside>
      </form>

      <ConfirmDialog
        open={confirmDelete}
        title="Eliminar anuncio"
        message="¿Seguro que quieres eliminar este anuncio? Esta acción no se puede deshacer."
        confirmLabel="Eliminar"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />

      <ConfirmDialog
        open={confirmLeave}
        title="Descartar cambios"
        message="Hay cambios sin guardar. Si sales ahora, se perderán."
        confirmLabel="Salir sin guardar"
        onConfirm={() => {
          setConfirmLeave(false)
          navigate('/anuncios')
        }}
        onCancel={() => setConfirmLeave(false)}
      />
    </div>
  )
}
