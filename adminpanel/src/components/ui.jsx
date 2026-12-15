import { createContext } from 'preact'
import { useContext, useEffect, useRef, useState } from 'preact/hooks'

export function cx(...values) {
  return values.filter(Boolean).join(' ')
}

export function PageHeader({ title, description, actions }) {
  return (
    <div class="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-xl font-semibold tracking-tight text-gray-100">{title}</h1>
        {description && <p class="mt-1 text-sm text-gray-500">{description}</p>}
      </div>
      {actions && <div class="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/* ── Botones ───────────────────────────────────────────────────────────── */

const BUTTON_STYLES = {
  primary:
    'bg-sky-600 text-white hover:bg-sky-500 focus-visible:ring-sky-400',
  secondary:
    'bg-gray-800 text-gray-100 ring-1 ring-inset ring-gray-600 hover:bg-gray-700 focus-visible:ring-sky-400',
  danger:
    'bg-rose-700 text-white hover:bg-rose-600 focus-visible:ring-rose-400',
  ghost:
    'bg-transparent text-gray-300 hover:bg-gray-800 focus-visible:ring-sky-400',
}

export function Spinner({ class: className }) {
  return (
    <span
      class={cx(
        'inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent',
        className,
      )}
      aria-hidden="true"
    />
  )
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  type = 'button',
  class: className,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      class={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-950 disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2 text-sm',
        BUTTON_STYLES[variant] || BUTTON_STYLES.primary,
        className,
      )}
      {...props}
    >
      {loading && <Spinner />}
      {children}
    </button>
  )
}

/* ── Campos ────────────────────────────────────────────────────────────── */

export function Field({ label, hint, error, htmlFor, required, children }) {
  return (
    <div class="space-y-1.5">
      {label && (
        <label for={htmlFor} class="block text-sm font-medium text-gray-300">
          {label}
          {required && <span class="ml-0.5 text-rose-400">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p class="text-xs text-rose-400" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p class="text-xs text-gray-500">{hint}</p>
      ) : null}
    </div>
  )
}

const CONTROL =
  'rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-gray-100 placeholder-gray-500 transition-colors focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-60'

export function Input({ class: className, invalid, fullWidth = true, ...props }) {
  return (
    <input
      class={cx(CONTROL, fullWidth && 'w-full', invalid && 'border-rose-500', className)}
      aria-invalid={invalid || undefined}
      {...props}
    />
  )
}

export function Textarea({ class: className, invalid, fullWidth = true, rows = 6, textareaRef, ...props }) {
  return (
    <textarea
      ref={textareaRef}
      rows={rows}
      class={cx(
        CONTROL,
        fullWidth && 'w-full',
        'resize-y',
        invalid && 'border-rose-500',
        className,
      )}
      aria-invalid={invalid || undefined}
      {...props}
    />
  )
}

export function Select({ class: className, invalid, fullWidth = true, children, ...props }) {
  return (
    <select
      class={cx(CONTROL, fullWidth && 'w-full', invalid && 'border-rose-500', className)}
      aria-invalid={invalid || undefined}
      {...props}
    >
      {children}
    </select>
  )
}

export function Checkbox({ label, hint, class: className, ...props }) {
  return (
    <label class={cx('flex items-start gap-2.5 text-sm text-gray-300', className)}>
      <input
        type="checkbox"
        class="mt-0.5 h-4 w-4 rounded border-gray-600 bg-gray-900 text-sky-600 focus:ring-sky-500"
        {...props}
      />
      <span>
        {label}
        {hint && <span class="block text-xs text-gray-500">{hint}</span>}
      </span>
    </label>
  )
}

/* ── Indicadores ───────────────────────────────────────────────────────── */

const BADGE_STYLES = {
  gray: 'bg-gray-700/60 text-gray-300 ring-gray-600',
  yellow: 'bg-amber-900/40 text-amber-300 ring-amber-700/60',
  blue: 'bg-sky-900/40 text-sky-300 ring-sky-700/60',
  green: 'bg-emerald-900/40 text-emerald-300 ring-emerald-700/60',
  red: 'bg-rose-900/40 text-rose-300 ring-rose-700/60',
  purple: 'bg-violet-900/40 text-violet-300 ring-violet-700/60',
}

export function Badge({ tone = 'gray', class: className, children }) {
  return (
    <span
      class={cx(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        BADGE_STYLES[tone] || BADGE_STYLES.gray,
        className,
      )}
    >
      {children}
    </span>
  )
}

export function EmptyState({ title, description, action }) {
  return (
    <div class="rounded-xl border border-dashed border-gray-700 bg-gray-900/40 px-6 py-12 text-center">
      <p class="font-medium text-gray-200">{title}</p>
      {description && <p class="mt-1 text-sm text-gray-500">{description}</p>}
      {action && <div class="mt-4 flex justify-center">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry }) {
  const details = error?.details ? Object.entries(error.details).filter(([, v]) => v) : []
  return (
    <div class="rounded-xl border border-rose-800/60 bg-rose-950/30 px-5 py-4">
      <p class="font-medium text-rose-200">
        {error?.status === 403
          ? 'No tienes permisos para esta acción.'
          : error?.status === 404
            ? 'No se encontró el recurso.'
            : error?.message || 'Ocurrió un error inesperado.'}
      </p>
      {details.length > 0 && (
        <ul class="mt-2 list-inside list-disc space-y-0.5 text-sm text-rose-300/90">
          {details.map(([field, message]) => (
            <li key={field}>{message}</li>
          ))}
        </ul>
      )}
      {onRetry && (
        <Button variant="secondary" size="sm" class="mt-3" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </div>
  )
}

export function Pagination({ meta, onPage }) {
  if (!meta || Number(meta.total_pages) <= 1) {
    return meta ? (
      <p class="text-xs text-gray-500">{Number(meta.total) || 0} elementos</p>
    ) : null
  }
  const page = Number(meta.page) || 1
  const totalPages = Number(meta.total_pages) || 1
  return (
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-xs text-gray-500">
        Página {page} de {totalPages} · {Number(meta.total) || 0} elementos
      </p>
      <div class="flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Anterior
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
        >
          Siguiente
        </Button>
      </div>
    </div>
  )
}

/* ── Modal ─────────────────────────────────────────────────────────────── */

export function Modal({ open, title, onClose, children, footer, wide = false }) {
  const dialogRef = useRef(null)
  // `onClose` suele llegar como función nueva en cada render. Si el efecto
  // dependiera de ella, se volvería a ejecutar con cada tecla y robaría el foco
  // al input que se está editando. Guardamos la versión actual en un ref y el
  // efecto solo reacciona a la apertura del modal.
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onCloseRef.current?.()
    }
    document.addEventListener('keydown', onKeyDown)
    dialogRef.current?.focus()
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open])

  if (!open) return null

  return (
    <div class="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 sm:items-center">
      <div
        class="absolute inset-0"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        class={cx(
          'relative my-8 w-full rounded-xl border border-gray-700 bg-gray-900 shadow-2xl outline-none',
          wide ? 'max-w-3xl' : 'max-w-lg',
        )}
      >
        <div class="flex items-center justify-between border-b border-gray-800 px-5 py-3">
          <h2 class="text-base font-semibold text-gray-100">{title}</h2>
          <button
            type="button"
            class="rounded-md px-2 py-1 text-xl leading-none text-gray-400 hover:bg-gray-800 hover:text-gray-100"
            aria-label="Cerrar"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div class="px-5 py-4">{children}</div>
        {footer && (
          <div class="flex justify-end gap-2 border-t border-gray-800 px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  title = 'Confirmar acción',
  message,
  confirmLabel = 'Confirmar',
  danger = true,
  loading = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancelar
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p class="text-sm text-gray-300">{message}</p>
    </Modal>
  )
}

/* ── Toasts ────────────────────────────────────────────────────────────── */

const ToastContext = createContext(null)
let toastId = 0

const TOAST_STYLES = {
  success: 'border-emerald-700/60 bg-emerald-950/90 text-emerald-200',
  error: 'border-rose-700/60 bg-rose-950/90 text-rose-200',
  info: 'border-sky-700/60 bg-sky-950/90 text-sky-200',
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  function remove(id) {
    setToasts((list) => list.filter((toast) => toast.id !== id))
  }

  function push(kind, message) {
    const id = ++toastId
    setToasts((list) => [...list, { id, kind, message }])
    setTimeout(() => remove(id), 4500)
  }

  const value = {
    success: (message) => push('success', message),
    error: (message) => push('error', message),
    info: (message) => push('info', message),
  }

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        class="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-end gap-2 sm:left-auto sm:right-6"
        aria-live="polite"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            class={cx(
              'pointer-events-auto w-full max-w-sm rounded-lg border px-4 py-3 text-sm shadow-lg',
              TOAST_STYLES[toast.kind] || TOAST_STYLES.info,
            )}
          >
            <div class="flex items-start justify-between gap-3">
              <span>{toast.message}</span>
              <button
                type="button"
                class="text-lg leading-none opacity-70 hover:opacity-100"
                aria-label="Cerrar aviso"
                onClick={() => remove(toast.id)}
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast debe usarse dentro de ToastProvider')
  return context
}
