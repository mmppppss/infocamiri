import { useEffect, useRef, useState } from 'preact/hooks'
import { api } from '../lib/api'
import { absoluteMediaUrl, mediaUrl } from '../lib/format'
import { Button, Spinner, useToast } from './ui'

const MAX_MB = 8
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

/**
 * Galería de imágenes subidas para insertarlas en el Markdown del artículo.
 *
 * El API guarda las imágenes por ciudad (`media/<slug>/…`). Aquí se listan las
 * de la ciudad del artículo, se suben nuevas y se insertan con su URL absoluta
 * (https://…) para que el contenido funcione en cualquier subdominio.
 */
export default function ArticleMedia({ ciudadId, contenido = '', onInsert, disabled, refreshKey = 0 }) {
  const toast = useToast()
  const inputRef = useRef(null)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    setLoading(true)
    setError('')
    api
      .get('/admin/uploads', {
        query: { ciudad_id: ciudadId || undefined },
        signal: controller.signal,
      })
      .then((res) => {
        if (active) setItems(Array.isArray(res?.data) ? res.data : [])
      })
      .catch((err) => {
        if (active && err?.name !== 'AbortError') {
          setError(err.message || 'No se pudieron cargar las imágenes.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [ciudadId, version, refreshKey])

  async function handleFiles(event) {
    const files = Array.from(event.currentTarget.files || [])
    event.currentTarget.value = ''
    if (files.length === 0) return

    setUploading(true)
    const uploaded = []

    try {
      for (const file of files) {
        if (!ALLOWED.includes(file.type)) {
          toast.error(`${file.name}: usa JPG, PNG, WebP o GIF.`)
          continue
        }
        if (file.size > MAX_MB * 1024 * 1024) {
          toast.error(`${file.name}: supera los ${MAX_MB} MB.`)
          continue
        }

        const res = await api.upload('/admin/uploads', file, { ciudadId })
        if (res?.data) uploaded.push(res.data)
      }

      if (uploaded.length > 0) {
        setItems((prev) => [
          ...uploaded,
          ...prev.filter((item) => !uploaded.some((newItem) => newItem.path === item.path)),
        ])
        toast.success(
          uploaded.length === 1
            ? 'Imagen subida y lista para insertar.'
            : `${uploaded.length} imágenes subidas y listas para insertar.`,
        )
      }
    } catch (err) {
      toast.error(err.firstDetail?.() || err.message || 'No se pudo subir la imagen.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div class="space-y-3">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p class="text-sm font-medium text-gray-200">Imágenes del artículo</p>
          <p class="text-xs text-gray-500">
            Se guardan en WebP y se insertan con su URL completa. También puedes reutilizar las que
            ya subiste a esta ciudad.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          loading={uploading}
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          Subir imágenes
        </Button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ALLOWED.join(',')}
          class="hidden"
          onChange={handleFiles}
        />
      </div>

      {error ? (
        <div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-800/60 bg-rose-950/30 px-3 py-2 text-xs text-rose-200">
          <span>{error}</span>
          <Button variant="ghost" size="sm" onClick={() => setVersion((value) => value + 1)}>
            Reintentar
          </Button>
        </div>
      ) : loading ? (
        <div class="flex items-center gap-2 py-4 text-sm text-gray-500">
          <Spinner /> Cargando imágenes…
        </div>
      ) : items.length === 0 ? (
        <p class="rounded-lg border border-dashed border-gray-700 px-4 py-6 text-center text-sm text-gray-500">
          Aún no hay imágenes en esta ciudad. Sube la primera para insertarla en el artículo.
        </p>
      ) : (
        <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const url = absoluteMediaUrl(item.path || item.url)
            const preview = mediaUrl(item.path || item.url)
            const inArticle =
              contenido.includes(url) ||
              contenido.includes(item.path || '') ||
              (item.url ? contenido.includes(item.url) : false)

            return (
              <div
                key={item.path || item.url}
                class="overflow-hidden rounded-lg border border-gray-800 bg-gray-950/60"
              >
                <a href={url} target="_blank" rel="noopener noreferrer" class="block">
                  <img
                    src={preview}
                    alt={item.name || ''}
                    loading="lazy"
                    class="aspect-[16/10] w-full bg-gray-900 object-cover"
                  />
                </a>
                <div class="space-y-2 p-2.5">
                  <input
                    readOnly
                    value={url}
                    title={url}
                    aria-label="URL de la imagen"
                    onFocus={(event) => event.currentTarget.select()}
                    onClick={(event) => event.currentTarget.select()}
                    class="w-full rounded border border-gray-800 bg-gray-900 px-2 py-1 font-mono text-[11px] text-gray-400 focus:border-sky-500 focus:outline-none"
                  />
                  <div class="flex flex-wrap items-center gap-1.5">
                    <Button
                      size="sm"
                      disabled={disabled}
                      onClick={() => onInsert?.(url, item)}
                    >
                      Insertar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        const copied = navigator.clipboard?.writeText?.(url)
                        if (!copied) {
                          toast.error('El navegador no permite copiar automáticamente.')
                          return
                        }
                        copied
                          .then(() => toast.success('URL copiada.'))
                          .catch(() => toast.error('No se pudo copiar la URL.'))
                      }}
                    >
                      Copiar URL
                    </Button>
                    {inArticle && <span class="text-[11px] text-emerald-400">En el artículo</span>}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
