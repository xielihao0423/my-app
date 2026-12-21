import type { AttendanceRecord, AttendanceSettings } from '../types'
import { DEFAULT_SETTINGS, isValidSettings } from './attendance'
import { createDemoRecords } from './demo'

const STORAGE_KEY = 'qingdaka-attendance-v1'

interface StoredAttendance {
  version: 1
  records: AttendanceRecord[]
  settings: AttendanceSettings
}

function isAttendanceRecord(value: unknown): value is AttendanceRecord {
  if (!value || typeof value !== 'object') return false
  const record = value as Partial<AttendanceRecord>
  return (
    typeof record.id === 'string' &&
    typeof record.date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(record.date) &&
    (record.checkIn === undefined || !Number.isNaN(Date.parse(record.checkIn))) &&
    (record.checkOut === undefined || !Number.isNaN(Date.parse(record.checkOut))) &&
    (record.source === 'demo' || record.source === 'user')
  )
}

export function loadAttendance(): StoredAttendance {
  const fallback = {
    version: 1 as const,
    records: createDemoRecords(),
    settings: DEFAULT_SETTINGS,
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<StoredAttendance>
    if (parsed.version !== 1 || !Array.isArray(parsed.records)) return fallback
    return {
      version: 1,
      records: parsed.records.filter(isAttendanceRecord),
      settings:
        parsed.settings && isValidSettings(parsed.settings) ? parsed.settings : DEFAULT_SETTINGS,
    }
  } catch {
    return fallback
  }
}

export function saveAttendance(records: AttendanceRecord[], settings: AttendanceSettings): boolean {
  try {
    const value: StoredAttendance = { version: 1, records, settings }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function exportRecordsCsv(records: AttendanceRecord[], statusLabel: (record: AttendanceRecord) => string): void {
  const escapeCell = (value: string) => `"${value.replaceAll('"', '""')}"`
  const rows = records.map((record) => [
    record.date,
    record.checkIn ? new Date(record.checkIn).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }) : '',
    record.checkOut ? new Date(record.checkOut).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }) : '',
    statusLabel(record),
    record.source === 'demo' ? '演示数据' : '手动打卡',
  ])
  const csv = [['日期', '上班时间', '下班时间', '状态', '来源'], ...rows]
    .map((row) => row.map(escapeCell).join(','))
    .join('\r\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `考勤记录-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
