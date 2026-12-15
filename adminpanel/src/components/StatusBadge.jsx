import { Badge } from './ui'
import { STATUS_LABELS } from '../lib/constants'

const TONES = {
  borrador: 'yellow',
  pendiente: 'blue',
  publicado: 'green',
  rechazado: 'red',
  archivado: 'gray',
}

export default function StatusBadge({ status }) {
  return <Badge tone={TONES[status] || 'gray'}>{STATUS_LABELS[status] || status}</Badge>
}
