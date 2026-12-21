import { AlertCircle, CheckCircle2, Clock, LogIn } from 'lucide-react'
import type { AttendanceStatus } from '../types'
import { STATUS_LABELS } from '../lib/attendance'

export function StatusBadge({ status }: { status: AttendanceStatus }) {
  const Icon = status === 'normal'
    ? CheckCircle2
    : status === 'working'
      ? LogIn
      : status === 'incomplete'
        ? Clock
        : AlertCircle

  return (
    <span className={`status-badge status-${status}`}>
      <Icon size={13} strokeWidth={2.2} aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  )
}
