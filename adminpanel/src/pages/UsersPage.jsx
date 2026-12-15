import { useState } from 'preact/hooks'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { ROLES } from '../lib/constants'
import { formatDate } from '../lib/format'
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
  Select,
  Spinner,
  useToast,
} from '../components/ui'

const EMPTY_USER = {
  username: '',
  password: '',
  rol: 'editor',
  ciudad_id: '',
  activo: true,
}

function userToForm(user) {
  return {
    username: user.username || '',
    password: '',
    rol: user.rol || 'editor',
    ciudad_id: user.ciudad_id ? String(user.ciudad_id) : '',
    activo: Boolean(user.activo),
  }
}

export default function UsersPage() {
  const { user: currentUser } = useAuth()
  const toast = useToast()

  const { data, error, loading, reload } = useAsync(
    async (signal) => {
      const [usersRes, citiesRes] = await Promise.all([
        api.get('/admin/users', { signal }),
        api.get('/admin/cities', { signal }),
      ])
      return {
        users: usersRes?.data || [],
        cities: citiesRes?.data || [],
      }
    },
    [],
  )

  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_USER)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)

  const isSelf = Boolean(editing && currentUser && editing.id === currentUser.id)

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_USER)
    setErrors({})
    setOpen(true)
  }

  function openEdit(user) {
    setEditing(user)
    setForm(userToForm(user))
    setErrors({})
    setOpen(true)
  }

  function setField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  async function save(event) {
    event.preventDefault()
    const validation = {}
    if (!form.username.trim()) validation.username = 'El usuario es obligatorio.'
    if (!editing && !form.password) validation.password = 'La contraseña es obligatoria.'
    if (form.rol === 'editor' && !form.ciudad_id) {
      validation.ciudad_id = 'Un editor debe tener ciudad.'
    }
    if (Object.keys(validation).length > 0) {
      setErrors(validation)
      return
    }

    setSaving(true)
    setErrors({})
    try {
      if (!editing) {
        await api.post('/admin/users', {
          username: form.username.trim(),
          password: form.password,
          rol: form.rol,
          ciudad_id: form.rol === 'editor' ? Number(form.ciudad_id) : null,
          activo: Boolean(form.activo),
        })
        toast.success('Usuario creado.')
      } else {
        const payload = { username: form.username.trim() }
        if (form.password) payload.password = form.password
        if (!isSelf) {
          payload.rol = form.rol
          payload.ciudad_id = form.rol === 'editor' ? Number(form.ciudad_id) : null
          payload.activo = Boolean(form.activo)
        }
        await api.patch(`/admin/users/${editing.id}`, payload)
        toast.success('Usuario actualizado.')
      }
      setOpen(false)
      reload()
    } catch (error) {
      if (error.details) setErrors(error.details)
      toast.error(error.firstDetail() || error.message || 'No se pudo guardar el usuario.')
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(user) {
    setBusyId(user.id)
    try {
      await api.patch(`/admin/users/${user.id}`, { activo: !user.activo })
      toast.success(user.activo ? 'Usuario desactivado.' : 'Usuario activado.')
      reload()
    } catch (error) {
      toast.error(error.firstDetail() || error.message || 'No se pudo actualizar.')
    } finally {
      setBusyId(null)
    }
  }

  const users = data?.users || []
  const cities = data?.cities || []

  return (
    <div class="space-y-4">
      <PageHeader
        title="Usuarios"
        description="Editores limitados a una ciudad y administradores globales."
        actions={<Button onClick={openCreate}>Nuevo usuario</Button>}
      />

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <div class="flex items-center gap-2 text-sm text-gray-500">
          <Spinner /> Cargando usuarios…
        </div>
      ) : users.length === 0 ? (
        <EmptyState
          title="No hay usuarios"
          description="Crea el primero para que pueda acceder al panel."
          action={<Button onClick={openCreate}>Nuevo usuario</Button>}
        />
      ) : (
        <div class="overflow-x-auto rounded-xl border border-gray-800 bg-gray-900/50">
          <table class="w-full text-left text-sm">
            <thead class="border-b border-gray-800 bg-gray-900 text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th class="px-4 py-2.5 font-medium">Usuario</th>
                <th class="px-3 py-2.5 font-medium">Rol</th>
                <th class="px-3 py-2.5 font-medium">Ciudad</th>
                <th class="px-3 py-2.5 font-medium">Estado</th>
                <th class="px-3 py-2.5 font-medium">Creado</th>
                <th class="px-3 py-2.5 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-800">
              {users.map((user) => {
                const self = currentUser && user.id === currentUser.id
                return (
                  <tr key={user.id} class="hover:bg-gray-900/80">
                    <td class="px-4 py-3">
                      <div class="flex items-center gap-2">
                        <span class="font-medium text-gray-200">{user.username}</span>
                        {self && <Badge tone="blue">Tú</Badge>}
                      </div>
                    </td>
                    <td class="px-3 py-3">
                      <Badge tone={user.rol === 'admin' ? 'purple' : 'blue'}>
                        {user.rol === 'admin' ? 'Administrador' : 'Editor'}
                      </Badge>
                    </td>
                    <td class="px-3 py-3 text-gray-400">
                      {user.rol === 'admin' ? 'Global' : user.ciudad_nombre || '—'}
                    </td>
                    <td class="px-3 py-3">
                      <Badge tone={user.activo ? 'green' : 'gray'}>
                        {user.activo ? 'Activo' : 'Inactivo'}
                      </Badge>
                    </td>
                    <td class="px-3 py-3 text-xs text-gray-500">
                      {formatDate(user.created_at)}
                    </td>
                    <td class="px-3 py-3 text-right">
                      <div class="flex justify-end gap-1">
                        <Button variant="secondary" size="sm" onClick={() => openEdit(user)}>
                          Editar
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={self || busyId === user.id}
                          loading={busyId === user.id}
                          title={self ? 'No puedes desactivar tu propio usuario' : undefined}
                          onClick={() => toggleActive(user)}
                        >
                          {user.activo ? 'Desactivar' : 'Activar'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <p class="text-xs text-gray-500">
        Los usuarios no se borran: se desactivan. Recomendamos contraseñas de al menos 8 caracteres.
      </p>

      <Modal
        open={open}
        title={editing ? 'Editar usuario' : 'Nuevo usuario'}
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" form="user-form" loading={saving}>
              {editing ? 'Guardar' : 'Crear'}
            </Button>
          </>
        }
      >
        <form id="user-form" onSubmit={save} class="space-y-4">
          <Field label="Usuario" htmlFor="user-username" required error={errors.username}>
            <Input
              id="user-username"
              value={form.username}
              maxLength={50}
              autocomplete="off"
              invalid={Boolean(errors.username)}
              onInput={(event) => setField('username', event.currentTarget.value)}
            />
          </Field>

          <Field
            label={editing ? 'Nueva contraseña' : 'Contraseña'}
            htmlFor="user-password"
            required={!editing}
            error={errors.password}
            hint={
              editing
                ? 'Déjala vacía para no cambiarla. Mínimo recomendado: 8 caracteres.'
                : 'Mínimo recomendado: 8 caracteres.'
            }
          >
            <Input
              id="user-password"
              type="password"
              autocomplete="new-password"
              value={form.password}
              invalid={Boolean(errors.password)}
              onInput={(event) => setField('password', event.currentTarget.value)}
            />
          </Field>

          <div class="grid gap-4 sm:grid-cols-2">
            <Field
              label="Rol"
              htmlFor="user-rol"
              error={errors.rol}
              hint={isSelf ? 'No puedes cambiar tu propio rol.' : undefined}
            >
              <Select
                id="user-rol"
                value={form.rol}
                disabled={isSelf}
                invalid={Boolean(errors.rol)}
                onChange={(event) => setField('rol', event.currentTarget.value)}
              >
                {ROLES.map((role) => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label="Ciudad"
              htmlFor="user-ciudad"
              error={errors.ciudad_id}
              hint={form.rol === 'admin' ? 'Los administradores son globales.' : undefined}
            >
              <Select
                id="user-ciudad"
                value={form.ciudad_id}
                disabled={form.rol === 'admin'}
                invalid={Boolean(errors.ciudad_id)}
                onChange={(event) => setField('ciudad_id', event.currentTarget.value)}
              >
                <option value="">Elige una ciudad</option>
                {cities.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.nombre}
                    {city.activo ? '' : ' (inactiva)'}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <Checkbox
            label="Usuario activo"
            hint={
              isSelf
                ? 'No puedes desactivar tu propio usuario.'
                : 'Los usuarios inactivos no pueden iniciar sesión.'
            }
            checked={form.activo}
            disabled={isSelf}
            onChange={(event) => setField('activo', event.currentTarget.checked)}
          />
        </form>
      </Modal>
    </div>
  )
}
