import { useState } from 'preact/hooks'
import { api } from '../lib/api'
import { slugify } from '../lib/constants'
import { useAsync } from '../lib/useAsync'
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  Spinner,
  useToast,
} from '../components/ui'

export default function CategoriesPage() {
  const toast = useToast()
  const { data, error, loading, reload } = useAsync(
    (signal) => api.get('/admin/categories', { signal }).then((res) => res?.data || []),
    [],
  )

  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugEdited, setSlugEdited] = useState(false)
  const [createErrors, setCreateErrors] = useState({})
  const [creating, setCreating] = useState(false)

  const [editing, setEditing] = useState(null)
  const [editName, setEditName] = useState('')
  const [editSlug, setEditSlug] = useState('')
  const [editErrors, setEditErrors] = useState({})
  const [savingEdit, setSavingEdit] = useState(false)

  const [toDelete, setToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  function handleName(value) {
    setName(value)
    if (!slugEdited) setSlug(slugify(value))
  }

  async function create(event) {
    event.preventDefault()
    const finalSlug = slug || slugify(name)
    const errors = {}
    if (!name.trim()) errors.nombre = 'El nombre es obligatorio.'
    if (!finalSlug) errors.slug = 'El slug es obligatorio.'
    if (Object.keys(errors).length > 0) {
      setCreateErrors(errors)
      return
    }

    setCreating(true)
    setCreateErrors({})
    try {
      await api.post('/admin/categories', { nombre: name.trim(), slug: finalSlug })
      toast.success('Categoría creada.')
      setName('')
      setSlug('')
      setSlugEdited(false)
      reload()
    } catch (error) {
      if (error.details) setCreateErrors(error.details)
      toast.error(error.firstDetail() || error.message || 'No se pudo crear la categoría.')
    } finally {
      setCreating(false)
    }
  }

  function openEdit(category) {
    setEditing(category)
    setEditName(category.nombre)
    setEditSlug(category.slug)
    setEditErrors({})
  }

  async function saveEdit(event) {
    event.preventDefault()
    const errors = {}
    if (!editName.trim()) errors.nombre = 'El nombre es obligatorio.'
    if (!editSlug.trim()) errors.slug = 'El slug es obligatorio.'
    if (Object.keys(errors).length > 0) {
      setEditErrors(errors)
      return
    }

    setSavingEdit(true)
    setEditErrors({})
    try {
      await api.patch(`/admin/categories/${editing.id}`, {
        nombre: editName.trim(),
        slug: editSlug.trim(),
      })
      toast.success('Categoría actualizada.')
      setEditing(null)
      reload()
    } catch (error) {
      if (error.details) setEditErrors(error.details)
      toast.error(error.firstDetail() || error.message || 'No se pudo actualizar.')
    } finally {
      setSavingEdit(false)
    }
  }

  async function confirmDelete() {
    if (!toDelete) return
    setDeleting(true)
    try {
      await api.del(`/admin/categories/${toDelete.id}`)
      toast.success('Categoría eliminada.')
      setToDelete(null)
      reload()
    } catch (error) {
      toast.error(
        error.firstDetail() ||
          error.message ||
          'No se pudo eliminar. Puede que tenga artículos asociados.',
      )
    } finally {
      setDeleting(false)
    }
  }

  const items = data || []

  return (
    <div class="space-y-4">
      <PageHeader
        title="Categorías"
        description="Se usan para clasificar artículos y filtrar el sitio público."
      />

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <>
          <form
            onSubmit={create}
            class="grid gap-3 rounded-xl border border-gray-800 bg-gray-900/50 p-4 sm:grid-cols-[1fr_1fr_auto]"
          >
            <Field label="Nombre" htmlFor="nueva-categoria" error={createErrors.nombre}>
              <Input
                id="nueva-categoria"
                placeholder="Sociedad"
                value={name}
                invalid={Boolean(createErrors.nombre)}
                onInput={(event) => handleName(event.currentTarget.value)}
              />
            </Field>
            <Field
              label="Slug"
              htmlFor="nuevo-slug"
              error={createErrors.slug}
              hint="Solo minúsculas, números y guiones."
            >
              <Input
                id="nuevo-slug"
                placeholder="sociedad"
                value={slug}
                invalid={Boolean(createErrors.slug)}
                onInput={(event) => {
                  setSlugEdited(true)
                  setSlug(event.currentTarget.value)
                }}
              />
            </Field>
            <div class="flex items-end">
              <Button type="submit" loading={creating}>
                Añadir
              </Button>
            </div>
          </form>

          {loading && !data ? (
            <div class="flex items-center gap-2 text-sm text-gray-500">
              <Spinner /> Cargando categorías…
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              title="No hay categorías"
              description="Añade la primera con el formulario de arriba."
            />
          ) : (
            <div class="overflow-hidden rounded-xl border border-gray-800 bg-gray-900/50">
              <table class="w-full text-left text-sm">
                <thead class="border-b border-gray-800 bg-gray-900 text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th class="px-4 py-2.5 font-medium">Nombre</th>
                    <th class="px-3 py-2.5 font-medium">Slug</th>
                    <th class="px-3 py-2.5 text-right font-medium">Acciones</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-800">
                  {items.map((category) => (
                    <tr key={category.id} class="hover:bg-gray-900/80">
                      <td class="px-4 py-3 font-medium text-gray-200">{category.nombre}</td>
                      <td class="px-3 py-3 font-mono text-xs text-gray-500">
                        {category.slug}
                      </td>
                      <td class="px-3 py-3 text-right">
                        <div class="flex justify-end gap-1">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => openEdit(category)}
                          >
                            Editar
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            class="text-rose-400 hover:text-rose-300"
                            onClick={() => setToDelete(category)}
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
          )}

          <p class="text-xs text-gray-500">
            Cambiar el slug afecta a los filtros y a las URLs públicas de los artículos.
          </p>
        </>
      )}

      <Modal
        open={Boolean(editing)}
        title="Editar categoría"
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)} disabled={savingEdit}>
              Cancelar
            </Button>
            <Button type="submit" form="category-form" loading={savingEdit}>
              Guardar
            </Button>
          </>
        }
      >
        <form id="category-form" onSubmit={saveEdit} class="space-y-4">
          <Field label="Nombre" htmlFor="edit-categoria" error={editErrors.nombre}>
            <Input
              id="edit-categoria"
              value={editName}
              invalid={Boolean(editErrors.nombre)}
              onInput={(event) => setEditName(event.currentTarget.value)}
            />
          </Field>
          <Field
            label="Slug"
            htmlFor="edit-slug"
            error={editErrors.slug}
            hint="Cambiarlo afecta a las URLs públicas."
          >
            <Input
              id="edit-slug"
              value={editSlug}
              invalid={Boolean(editErrors.slug)}
              onInput={(event) => setEditSlug(event.currentTarget.value)}
            />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminar categoría"
        message={
          toDelete
            ? `¿Seguro que quieres eliminar «${toDelete.nombre}»? Si tiene artículos asociados, la API rechazará el borrado.`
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
