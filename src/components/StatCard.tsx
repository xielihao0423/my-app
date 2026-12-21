import type { LucideIcon } from 'lucide-react'

interface StatCardProps {
  label: string
  value: string
  suffix?: string
  note: string
  icon: LucideIcon
  tone: 'green' | 'blue' | 'amber' | 'purple'
}

export function StatCard({ label, value, suffix, note, icon: Icon, tone }: StatCardProps) {
  return (
    <article className="stat-card">
      <div className={`stat-icon stat-icon-${tone}`}>
        <Icon size={21} strokeWidth={1.9} aria-hidden="true" />
      </div>
      <div className="stat-content">
        <span className="stat-label">{label}</span>
        <div className="stat-value">
          {value}
          {suffix && <span>{suffix}</span>}
        </div>
        <span className="stat-note">{note}</span>
      </div>
    </article>
  )
}
