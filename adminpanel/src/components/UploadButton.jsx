import { useRef, useState } from 'preact/hooks'
import { api } from '../lib/api'
import { Button, useToast } from './ui'

const MAX_MB = 8
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

export default function UploadButton({ onUploaded, ciudadId, disabled, label = 'Subir imagen' }) {
  const inputRef = useRef(null)
  const toast = useToast()
  const [uploading, setUploading] = useState(false)

  async function handleChange(event) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return

    if (!ALLOWED.includes(file.type)) {
      toast.error('Formato no permitido. Usa JPG, PNG, WebP o GIF.')
      return
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      toast.error(`La imagen supera los ${MAX_MB} MB.`)
      return
    }

    setUploading(true)
    try {
      const res = await api.upload('/admin/uploads', file, { ciudadId })
      onUploaded(res.data)
      toast.success('Imagen subida y convertida a WebP.')
    } catch (error) {
      toast.error(error.firstDetail() || error.message || 'No se pudo subir la imagen.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        loading={uploading}
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        {label}
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED.join(',')}
        class="hidden"
        onChange={handleChange}
      />
    </>
  )
}
