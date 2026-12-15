import { useState } from 'preact/hooks'
import { api } from '../lib/api'
import { slugify } from '../lib/constants'
import { useAsync } from '../lib/useAsync'
import {
  Badge,
  Button,
  Checkbox,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  Spinner,
  useToast,
} from '../components/ui'

const EMPTY_CITY = {
  nombre: '',
  slug: '',
  color_primary: '#0284c7',
  color_secondary: '#38bdf8',
  logo_url: '',
  whatsapp: '',
  activo: true,
}

function cityToForm(city) {
  return {
    nombre: city.nombre || '',
    slug: city.slug || '',
    color_primary: city.color_primary || '#0284c7',
    color_secondary: city.color_secondary || '#38bdf8',
    logo_url: city.logo_url || '',
    whatsapp: city.whatsapp || '',
    activo: Boolean(city.activo),
  }
}

function validateCity(form) {
  const errors = {}
  if (!form.nombre.trim()) errors.nombre = 'El nombre es obligatorio.'
  if (!form.slug.trim()) errors.slug = 'El slug es obligatorio.'
  if (!/^#[0-9a-fA-F]{6}$/.test(form.color_primary)) {
    errors.color_primary = 'Color inválido (#RRGGBB).'
  }
  if (!/^#[0-9a-fA-F]{6}$/.test(form.color_secondary)) {
    errors.color_secondary = 'Color inválido (#RRGGBB).'
  }
  if (form.logo_url.length > 255) errors.logo_url = 'Máximo 255 caracteres.'
  if (form.whatsapp.length > 255) errors.whatsapp = 'Máximo 255 caracteres.'
  return errors
}

export default function CitiesPage() {
  const toast = useToast()
  const { data, error, loading, reload } = useAsync(
    (signal) => api.get('/admin/cities', { signal }).then((res) => res?.data || []),
    [],
  )

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_CITY)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [slugEdited, setSlugEdited] = useState(false)

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_CITY)
    setSlugEdited(false)
    setErrors({})
    setOpen(true)
  }

  function openEdit(city) {
    setEditing(city)
    setForm(cityToForm(city))
    setSlugEdited(true)
    setErrors({})
    setOpen(true)
  }

  function setField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  function handleName(value) {
    setForm((prev) => ({
      ...prev,
      nombre: value,
      slug: slugEdited ? prev.slug : slugify(value),
    }))
  }

  async function save(event) {
    event.preventDefault()
    const validation = validateCity(form)
    if (Object.keys(validation).length > 0) {
      setErrors(validation)
      return
    }

    setSaving(true)
    setErrors({})
    const payload = {
      nombre: form.nombre.trim(),
      slug: form.slug.trim(),
      color_primary: form.color_primary,
      color_secondary: form.color_secondary,
      logo_url: form.logo_url.trim(),
      whatsapp: form.whatsapp.trim(),
      activo: Boolean(form.activo),
    }

    try {
      if (editing) {
        await api.patch(`/admin/cities/${editing.id}`, payload)
        toast.success('Ciudad actualizada.')
      } else {
        await api.post('/admin/cities', payload)
        toast.success('Ciudad creada.')
      }
      setOpen(false)
      reload()
    } catch (error) {
      if (error.details) setErrors(error.details)
      toast.error(error.firstDetail() || error.message || 'No se pudo guardar la ciudad.')
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(city) {
    setBusyId(city.id)
    try {
      await api.patch(`/admin/cities/${city.id}`, { activo: !city.activo })
      toast.success(city.activo ? 'Ciudad desactivada.' : 'Ciudad activada.')
      reload()
    } catch (error) {
      toast.error(error.firstDetail() || error.message || 'No se pudo actualizar.')
    } finally {
      setBusyId(null)
    }
  }

  const items = data || []

  return (
    <div class="space-y-4">
      <PageHeader
        title="Ciudades"
        description="Cada ciudad es un subdominio con su propio contenido y anuncios."
        actions={<Button onClick={openCreate}>Nueva ciudad</Button>}
      />

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <div class="flex items-center gap-2 text-sm text-gray-500">
          <Spinner /> Cargando ciudades…
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No hay ciudades"
          description="Crea la primera ciudad para empezar."
          action={<Button onClick={openCreate}>Nueva ciudad</Button>}
        />
      ) : (
        <div class="overflow-x-auto rounded-xl border border-gray-800 bg-gray-900/50">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-gray-800 bg-gray-900 text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th class="px-4 py-2.5 font-medium">Ciudad</th>
                <th class="px-3 py-2.5 font-medium">Colores</th>
                <th class="px-3 py-2.5 font-medium">WhatsApp</th>
                <th class="px-3 py-2.5 font-medium">Estado</th>
                <th class="px-3 py-2.5 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-800">
              {items.map((city) => (
                <tr key={city.id} class="hover:bg-gray-900/80">
                  <td class="px-4 py-3">
                    <p class="font-medium text-gray-200">{city.nombre}</p>
                    <p class="font-mono text-xs text-gray-500">{city.slug}</p>
                  </td>
                  <td class="px-3 py-3">
                    <div class="flex items-center gap-1.5">
                      <span
                        class="h-5 w-5 rounded-full border border-gray-600"
                        style={{ backgroundColor: city.color_primary }}
                        title={city.color_primary}
                      />
                      <span
                        class="h-5 w-5 rounded-full border border-gray-600"
                        style={{ backgroundColor: city.color_secondary }}
                        title={city.color_secondary}
                      />
                    </div>
                  </td>
                  <td class="px-3 py-3 text-gray-400">{city.whatsapp || '—'}</td>
                  <td class="px-3 py-3">
                    <Badge tone={city.activo ? 'green' : 'gray'}>
                      {city.activo ? 'Activa' : 'Inactiva'}
                    </Badge>
                  </td>
                  <td class="px-3 py-3 text-right">
                    <div class="flex justify-end gap-1">
                      <Button variant="secondary" size="sm" onClick={() => openEdit(city)}>
                        Editar
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        loading={busyId === city.id}
                        disabled={busyId === city.id}
                        onClick={() => toggleActive(city)}
                      >
                        {city.activo ? 'Desactivar' : 'Activar'}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p class="text-xs text-gray-500">
        Cambiar el slug afecta al subdominio y a las URLs públicas. No se borran ciudades: solo se
        desactivan.
      </p>

      <Modal
        open={open}
        title={editing ? 'Editar ciudad' : 'Nueva ciudad'}
        onClose={() => setOpen(false)}
        wide
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" form="city-form" loading={saving}>
              {editing ? 'Guardar' : 'Crear'}
            </Button>
          </>
        }
      >
        <form id="city-form" onSubmit={save} class="space-y-4">
          <div class="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre" htmlFor="city-nombre" required error={errors.nombre}>
              <Input
                id="city-nombre"
                value={form.nombre}
                invalid={Boolean(errors.nombre)}
                onInput={(event) => handleName(event.currentTarget.value)}
              />
            </Field>
            <Field
              label="Slug"
              htmlFor="city-slug"
              required
              error={errors.slug}
              hint="Se usa como subdominio."
            >
              <Input
                id="city-slug"
                value={form.slug}
                invalid={Boolean(errors.slug)}
                onInput={(event) => {
                  setSlugEdited(true)
                  setField('slug', event.currentTarget.value)
                }}
              />
            </Field>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <Field label="Color primario" htmlFor="city-color-primary" error={errors.color_primary}>
              <div class="flex items-center gap-2">
                <input
                  id="city-color-primary-picker"
                  type="color"
                  value={form.color_primary}
                  class="h-10 w-16 cursor-pointer rounded-lg border border-gray-700 bg-gray-900 p-1"
                  onInput={(event) => setField('color_primary', event.currentTarget.value)}
                />
                <Input
                  id="city-color-primary"
                  value={form.color_primary}
                  maxLength={7}
                  invalid={Boolean(errors.color_primary)}
                  onInput={(event) => setField('color_primary', event.currentTarget.value)}
                />
              </div>
            </Field>
            <Field
              label="Color secundario"
              htmlFor="city-color-secondary"
              error={errors.color_secondary}
            >
              <div class="flex items-center gap-2">
                <input
                  id="city-color-secondary-picker"
                  type="color"
                  value={form.color_secondary}
                  class="h-10 w-16 cursor-pointer rounded-lg border border-gray-700 bg-gray-900 p-1"
                  onInput={(event) => setField('color_secondary', event.currentTarget.value)}
                />
                <Input
                  id="city-color-secondary"
                  value={form.color_secondary}
                  maxLength={7}
                  invalid={Boolean(errors.color_secondary)}
                  onInput={(event) => setField('color_secondary', event.currentTarget.value)}
                />
              </div>
            </Field>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <Field
              label="Logotipo (URL)"
              htmlFor="city-logo"
              error={errors.logo_url}
              hint="Ruta interna o URL absoluta."
            >
              <Input
                id="city-logo"
                value={form.logo_url}
                maxLength={255}
                invalid={Boolean(errors.logo_url)}
                onInput={(event) => setField('logo_url', event.currentTarget.value)}
              />
            </Field>
            <Field label="WhatsApp" htmlFor="city-whatsapp" error={errors.whatsapp}>
              <Input
                id="city-whatsapp"
                value={form.whatsapp}
                maxLength={255}
                placeholder="+591 …"
                invalid={Boolean(errors.whatsapp)}
                onInput={(event) => setField('whatsapp', event.currentTarget.value)}
              />
            </Field>
          </div>

          <Checkbox
            label="Ciudad activa"
            hint="Las ciudades inactivas no resuelven su subdominio."
            checked={form.activo}
            onChange={(event) => setField('activo', event.currentTarget.checked)}
          />
        </form>
      </Modal>
    </div>
  )
}
