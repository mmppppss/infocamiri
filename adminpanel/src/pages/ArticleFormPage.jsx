import { useEffect, useRef, useState } from 'preact/hooks'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { allowedTransitions, FUENTE_TIPOS, slugify } from '../lib/constants'
import { formatDateTime, mediaUrl } from '../lib/format'
import { navigate } from '../lib/router'
import { useAsync } from '../lib/useAsync'
import ArticleMedia from '../components/ArticleMedia'
import MarkdownPreview from '../components/MarkdownPreview'
import StatusBadge from '../components/StatusBadge'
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
  enlace: '',
  categoria_id: '',
  ciudad_id: '',
  descripcion: '',
  img: '',
  contenido: '',
  fuente_tipo: 'propia',
  fuente_url: '',
  destacado: false,
}

const STATUS_BUTTONS = {
  publicado: { label: 'Publicar', variant: 'primary' },
  pendiente: { label: 'Enviar a revisión', variant: 'secondary' },
  archivado: { label: 'Archivar', variant: 'ghost' },
  borrador: { label: 'Volver a borrador', variant: 'secondary' },
  rechazado: { label: 'Marcar rechazado', variant: 'danger' },
}

function formFromArticle(article) {
  return {
    titulo: article.titulo || '',
    enlace: article.enlace || '',
    categoria_id: article.categoria_id ? String(article.categoria_id) : '',
    ciudad_id: article.ciudad_id ? String(article.ciudad_id) : '',
    descripcion: article.descripcion || '',
    img: article.img || '',
    contenido: article.contenido || '',
    fuente_tipo: article.fuente_tipo || 'propia',
    fuente_url: article.fuente_url || '',
    destacado: Boolean(article.destacado),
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

function validate(form, { publishing }) {
  const errors = {}
  if (!form.titulo.trim()) errors.titulo = 'El título es obligatorio.'
  else if (form.titulo.trim().length > 200) errors.titulo = 'Máximo 200 caracteres.'

  if (!form.contenido.trim()) errors.contenido = 'El contenido es obligatorio.'
  if (!form.categoria_id) errors.categoria_id = 'Elige una categoría.'
  if (form.descripcion.length > 300) errors.descripcion = 'Máximo 300 caracteres.'
  if (form.enlace.length > 100) errors.enlace = 'Máximo 100 caracteres.'
  if (form.img.length > 200) errors.img = 'Ruta de imagen demasiado larga.'
  if (form.fuente_url.trim() && !isValidUrl(form.fuente_url.trim())) {
    errors.fuente_url = 'Escribe una URL absoluta (https://…).'
  }
  if (publishing && form.fuente_tipo !== 'propia' && !form.fuente_url.trim()) {
    errors.fuente_url = 'Para publicar con esta fuente necesitas una URL.'
  }
  return errors
}

function buildPayload(form, isAdmin, slugEdited) {
  const payload = {
    titulo: form.titulo.trim(),
    descripcion: form.descripcion.trim(),
    contenido: form.contenido,
    categoria_id: Number(form.categoria_id),
    fuente_tipo: form.fuente_tipo,
    fuente_url: form.fuente_url.trim() || null,
    img: form.img.trim(),
    destacado: Boolean(form.destacado),
  }
  if (slugEdited) payload.enlace = form.enlace.trim()
  if (isAdmin) {
    payload.ciudad_id = form.ciudad_id ? Number(form.ciudad_id) : null
  }
  return payload
}

export default function ArticleFormPage({ id }) {
  const { isAdmin, user } = useAuth()
  const toast = useToast()

  const { data, error, loading, reload } = useAsync(
    async (signal) => {
      const [categoriesRes, citiesRes, articleRes] = await Promise.all([
        api.get('/admin/categories', { signal }),
        isAdmin ? api.get('/admin/cities', { signal }) : Promise.resolve(null),
        id ? api.get(`/admin/articles/${id}`, { signal }) : Promise.resolve(null),
      ])
      return {
        categories: categoriesRes?.data || [],
        cities: citiesRes?.data || [],
        article: articleRes?.data || null,
      }
    },
    [id, isAdmin],
  )

  const [form, setForm] = useState(EMPTY)
  const [slugEdited, setSlugEdited] = useState(false)
  const [snapshot, setSnapshot] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [mediaVersion, setMediaVersion] = useState(0)
  const contentRef = useRef(null)
  const caretRef = useRef(null)

  useEffect(() => {
    if (!data) return
    const next = data.article ? formFromArticle(data.article) : { ...EMPTY }
    setForm(next)
    setSlugEdited(false)
    setErrors({})
    setSnapshot(JSON.stringify(next))
  }, [data])

  const article = data?.article || null
  const readOnly = Boolean(article && !isAdmin && article.ciudad_id === null)
  const currentStatus = article?.status || 'borrador'
  const rol = isAdmin ? 'admin' : 'editor'
  const transitions = readOnly ? [] : allowedTransitions(rol, currentStatus)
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

  function handleTitle(value) {
    setForm((prev) => ({
      ...prev,
      titulo: value,
      enlace: slugEdited ? prev.enlace : slugify(value),
    }))
  }

  /** Guarda la posición del cursor para insertar imágenes donde se estaba escribiendo. */
  function rememberCaret(event) {
    const element = event.currentTarget
    caretRef.current = {
      start: element.selectionStart ?? element.value.length,
      end: element.selectionEnd ?? element.value.length,
    }
  }

  /** Inserta `![alt](url)` en el contenido y devuelve el foco al textarea. */
  function insertImage(url, item) {
    const alt = String(item?.alt || form.titulo || 'Imagen')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120)
    const snippet = `![${alt || 'Imagen'}](${url})`
    const value = form.contenido
    const element = contentRef.current
    const selection =
      element && document.activeElement === element
        ? {
            start: element.selectionStart ?? value.length,
            end: element.selectionEnd ?? value.length,
          }
        : caretRef.current || { start: value.length, end: value.length }

    const start = Math.max(0, Math.min(selection.start, value.length))
    const end = Math.max(start, Math.min(selection.end, value.length))
    const before = value.slice(0, start)
    const after = value.slice(end)
    const lead =
      before === '' || before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n'
    const trail =
      after === '' || after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : '\n\n'
    const block = `${lead}${snippet}${trail}`
    const caret = before.length + block.length

    setField('contenido', before + block + after)
    caretRef.current = { start: caret, end: caret }

    requestAnimationFrame(() => {
      const textarea = contentRef.current
      if (!textarea) return
      textarea.focus()
      textarea.setSelectionRange(caret, caret)
    })
  }

  async function save(status) {
    if (readOnly || saving) return
    const validation = validate(form, { publishing: status === 'publicado' })
    if (Object.keys(validation).length > 0) {
      setErrors(validation)
      toast.error('Revisa los campos marcados.')
      return
    }

    setErrors({})
    setSaving(true)
    const payload = buildPayload(form, isAdmin, slugEdited)

    try {
      if (!id) {
        const created = await api.post('/admin/articles', payload)
        const newId = created?.data?.id

        if (status) {
          try {
            await api.patch(`/admin/articles/${newId}`, { status })
            toast.success(
              status === 'publicado' ? 'Artículo creado y publicado.' : 'Artículo creado.',
            )
          } catch (error) {
            toast.error(
              `Se guardó como borrador, pero no se pudo cambiar el estado: ${
                error.firstDetail() || error.message
              }`,
            )
          }
        } else {
          toast.success('Borrador guardado.')
        }

        navigate(`/articulos/${newId}`)
        return
      }

      const body = { ...payload }
      if (status) body.status = status
      const updated = await api.patch(`/admin/articles/${id}`, body)
      const next = formFromArticle(updated.data)
      setForm(next)
      setSnapshot(JSON.stringify(next))
      toast.success(status === 'publicado' ? 'Artículo publicado.' : 'Cambios guardados.')
      reload()
    } catch (error) {
      if (error.status === 422 && error.details) setErrors(error.details)
      toast.error(error.firstDetail() || error.message || 'No se pudo guardar el artículo.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    setDeleting(true)
    try {
      await api.del(`/admin/articles/${id}`)
      toast.success('Artículo eliminado.')
      navigate('/articulos')
    } catch (error) {
      toast.error(error.firstDetail() || error.message || 'No se pudo eliminar.')
    } finally {
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  function goBack() {
    if (dirty) setConfirmLeave(true)
    else navigate('/articulos')
  }

  if (error) {
    return (
      <div class="space-y-4">
        <PageHeader title="Artículo" />
        <ErrorState error={error} onRetry={reload} />
        <Button variant="secondary" onClick={() => navigate('/articulos')}>
          Volver al listado
        </Button>
      </div>
    )
  }

  if (loading && !data) {
    return (
      <div class="flex items-center gap-2 text-sm text-gray-500">
        <Spinner /> Cargando artículo…
      </div>
    )
  }

  return (
    <div class="space-y-4">
      <PageHeader
        title={id ? 'Editar artículo' : 'Nuevo artículo'}
        description={
          readOnly
            ? 'Contenido nacional: solo lectura para editores.'
            : id
              ? `Creado ${formatDateTime(article?.created_at)} · ${article?.autor || 'sin autor'}`
              : 'Se guardará como borrador hasta que lo publiques.'
        }
        actions={
          <Button variant="secondary" onClick={goBack}>
            Volver
          </Button>
        }
      />

      {readOnly && (
        <p class="rounded-lg border border-violet-800/60 bg-violet-950/30 px-4 py-3 text-sm text-violet-200">
          Este artículo es nacional. Puedes leerlo, pero solo un administrador puede editarlo o
          cambiar su estado.
        </p>
      )}

      {id && article && (
        <div class="flex flex-wrap items-center gap-2 text-xs text-gray-500">
          <StatusBadge status={article.status} />
          <Badge tone={article.ciudad_id === null ? 'purple' : 'blue'}>
            {article.ciudad?.nombre || 'Nacional'}
          </Badge>
          <span>Actualizado {formatDateTime(article.updated_at)}</span>
          {dirty && <span class="text-amber-400">Cambios sin guardar</span>}
        </div>
      )}

      <form
        novalidate
        onSubmit={(event) => {
          event.preventDefault()
          save()
        }}
        class="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]"
      >
        <div class="space-y-4 rounded-xl border border-gray-800 bg-gray-900/50 p-4">
          <Field
            label="Título"
            htmlFor="titulo"
            required
            error={errors.titulo}
            hint={`${form.titulo.length}/200 caracteres`}
          >
            <Input
              id="titulo"
              value={form.titulo}
              maxLength={200}
              disabled={readOnly}
              invalid={Boolean(errors.titulo)}
              onInput={(event) => handleTitle(event.currentTarget.value)}
            />
          </Field>

          <Field
            label="Enlace"
            htmlFor="enlace"
            error={errors.enlace}
            hint="Se genera desde el título. Si no lo editas, el servidor evita duplicados."
          >
            <Input
              id="enlace"
              value={form.enlace}
              maxLength={100}
              disabled={readOnly}
              invalid={Boolean(errors.enlace)}
              onInput={(event) => {
                setSlugEdited(true)
                setField('enlace', event.currentTarget.value)
              }}
            />
          </Field>

          <div class="grid gap-4 sm:grid-cols-2">
            <Field label="Categoría" htmlFor="categoria" required error={errors.categoria_id}>
              <Select
                id="categoria"
                value={form.categoria_id}
                disabled={readOnly}
                invalid={Boolean(errors.categoria_id)}
                onChange={(event) => setField('categoria_id', event.currentTarget.value)}
              >
                <option value="">Elige una categoría</option>
                {(data?.categories || []).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.nombre}
                  </option>
                ))}
              </Select>
            </Field>

            {isAdmin ? (
              <Field
                label="Ciudad"
                htmlFor="ciudad"
                error={errors.ciudad_id}
                hint="«Nacional» se muestra en todas las ciudades."
              >
                <Select
                  id="ciudad"
                  value={form.ciudad_id}
                  disabled={readOnly}
                  invalid={Boolean(errors.ciudad_id)}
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
            ) : (
              <Field label="Ciudad">
                <div class="rounded-lg border border-gray-800 bg-gray-950/50 px-3 py-2 text-sm text-gray-400">
                  {article?.ciudad?.nombre || 'Tu ciudad asignada'}
                </div>
              </Field>
            )}
          </div>

          <Field
            label="Descripción"
            htmlFor="descripcion"
            error={errors.descripcion}
            hint={`${form.descripcion.length}/300 caracteres`}
          >
            <Textarea
              id="descripcion"
              rows={3}
              maxLength={300}
              value={form.descripcion}
              disabled={readOnly}
              invalid={Boolean(errors.descripcion)}
              onInput={(event) => setField('descripcion', event.currentTarget.value)}
            />
          </Field>

          <Field
            label="Imagen de portada"
            htmlFor="img"
            error={errors.img}
            hint="Ruta interna (media/…) o URL absoluta."
          >
            <div class="flex flex-wrap items-center gap-2">
              <Input
                id="img"
                class="min-w-0 flex-1"
                value={form.img}
                maxLength={200}
                disabled={readOnly}
                invalid={Boolean(errors.img)}
                onInput={(event) => setField('img', event.currentTarget.value)}
              />
              {!readOnly && (
                <UploadButton
                  ciudadId={isAdmin ? form.ciudad_id : undefined}
                  onUploaded={(uploaded) => {
                    setField('img', uploaded.path)
                    // La portada también vive en la carpeta de la ciudad:
                    // refrescamos la galería para poder insertarla en el texto.
                    setMediaVersion((value) => value + 1)
                  }}
                />
              )}
            </div>
            {form.img && (
              <div class="mt-2 flex items-start gap-2">
                <img
                  src={mediaUrl(form.img)}
                  alt="Vista previa de portada"
                  class="h-24 w-36 rounded-lg border border-gray-700 object-cover"
                />
                {!readOnly && (
                  <Button variant="ghost" size="sm" onClick={() => setField('img', '')}>
                    Quitar
                  </Button>
                )}
              </div>
            )}
          </Field>

          <Field label="Contenido (Markdown)" htmlFor="contenido" required error={errors.contenido}>
            <Textarea
              id="contenido"
              textareaRef={contentRef}
              rows={18}
              class="font-mono text-[13px] leading-relaxed"
              value={form.contenido}
              disabled={readOnly}
              invalid={Boolean(errors.contenido)}
              onInput={(event) => setField('contenido', event.currentTarget.value)}
              onSelect={rememberCaret}
            />
          </Field>

          <div class="rounded-xl border border-gray-800 bg-gray-950/40 p-3">
            <ArticleMedia
              ciudadId={isAdmin ? form.ciudad_id : undefined}
              contenido={form.contenido}
              disabled={readOnly}
              refreshKey={mediaVersion}
              onInsert={insertImage}
            />
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <Field label="Tipo de fuente" htmlFor="fuente_tipo" error={errors.fuente_tipo}>
              <Select
                id="fuente_tipo"
                value={form.fuente_tipo}
                disabled={readOnly}
                onChange={(event) => setField('fuente_tipo', event.currentTarget.value)}
              >
                {FUENTE_TIPOS.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label="URL de fuente"
              htmlFor="fuente_url"
              error={errors.fuente_url}
              hint={
                form.fuente_tipo === 'propia'
                  ? 'Opcional si la fuente es propia.'
                  : 'Necesaria para publicar.'
              }
            >
              <Input
                id="fuente_url"
                type="url"
                placeholder="https://…"
                value={form.fuente_url}
                disabled={readOnly}
                invalid={Boolean(errors.fuente_url)}
                onInput={(event) => setField('fuente_url', event.currentTarget.value)}
              />
            </Field>
          </div>

          <Checkbox
            label="Destacar en portada"
            checked={form.destacado}
            disabled={readOnly}
            onChange={(event) => setField('destacado', event.currentTarget.checked)}
          />

          {!readOnly && (
            <div class="flex flex-wrap items-center gap-2 border-t border-gray-800 pt-4">
              <Button type="submit" loading={saving}>
                {id ? 'Guardar cambios' : 'Guardar borrador'}
              </Button>

              {[...transitions]
                .sort(
                  (a, b) =>
                    ['publicado', 'pendiente', 'archivado', 'borrador', 'rechazado'].indexOf(a) -
                    ['publicado', 'pendiente', 'archivado', 'borrador', 'rechazado'].indexOf(b),
                )
                .filter((status) => id || status === 'publicado' || status === 'pendiente')
                .map((status) => {
                  const config = STATUS_BUTTONS[status]
                  if (!config) return null
                  return (
                    <Button
                      key={status}
                      variant={config.variant}
                      disabled={saving}
                      onClick={() => save(status)}
                    >
                      {config.label}
                    </Button>
                  )
                })}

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
          )}
        </div>

        <aside class="rounded-xl border border-gray-800 bg-gray-900/50 p-4 lg:sticky lg:top-20">
          <div class="mb-3 flex items-center justify-between">
            <h2 class="text-sm font-semibold text-gray-200">Vista previa</h2>
            <span class="text-xs text-gray-500">Markdown</span>
          </div>
          <MarkdownPreview value={form.contenido} />
        </aside>
      </form>

      <ConfirmDialog
        open={confirmDelete}
        title="Eliminar artículo"
        message="¿Seguro que quieres eliminar este artículo? Se ocultará del sitio y del panel."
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
          navigate('/articulos')
        }}
        onCancel={() => setConfirmLeave(false)}
      />
    </div>
  )
}
