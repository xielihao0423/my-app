import type {
  AttendanceRecord,
  AttendanceSettings,
  AttendanceStatus,
  HistoryFilter,
} from '../types'

export const DEFAULT_SETTINGS: AttendanceSettings = {
  workStart: '09:00',
  workEnd: '18:00',
}

export interface MonthlyStats {
  presentDays: number
  normalDays: number
  abnormalDays: number
  lateDays: number
  totalHours: number
  expectedDays: number
  attendanceRate: number
}

export interface WeekDaySummary {
  date: string
  dayLabel: string
  dayNumber: number
  hours: number
  isToday: boolean
  isFuture: boolean
  hasRecord: boolean
}

export type PunchResult =
  | { type: 'check-in'; records: AttendanceRecord[]; record: AttendanceRecord }
  | { type: 'check-out'; records: AttendanceRecord[]; record: AttendanceRecord }
  | { type: 'complete'; records: AttendanceRecord[]; record: AttendanceRecord }

const pad = (value: number) => String(value).padStart(2, '0')

export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function toMonthKey(date: Date): string {
  return toDateKey(date).slice(0, 7)
}

export function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function createLocalDateTime(dateKey: string, time: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number)
  const [hours, minutes] = time.split(':').map(Number)
  return new Date(year, month - 1, day, hours, minutes, 0, 0)
}

export function formatTime(isoString?: string): string {
  if (!isoString) return '--:--'
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(isoString))
}

export function formatFullDate(date: Date): string {
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(date)
}

export function formatShortDate(dateKey: string): string {
  const date = parseDateKey(dateKey)
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
  }).format(date)
}

export function minutesFromMidnight(isoString: string): number {
  const date = new Date(isoString)
  return date.getHours() * 60 + date.getMinutes()
}

export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

export function getRecordStatus(
  record: AttendanceRecord,
  settings: AttendanceSettings = DEFAULT_SETTINGS,
  todayKey = toDateKey(new Date()),
): AttendanceStatus {
  if (!record.checkIn) return 'incomplete'
  if (!record.checkOut) return record.date === todayKey ? 'working' : 'incomplete'

  const isLate = minutesFromMidnight(record.checkIn) > timeToMinutes(settings.workStart)
  const isEarly = minutesFromMidnight(record.checkOut) < timeToMinutes(settings.workEnd)

  if (isLate && isEarly) return 'lateEarly'
  if (isLate) return 'late'
  if (isEarly) return 'early'
  return 'normal'
}

export const STATUS_LABELS: Record<AttendanceStatus, string> = {
  normal: '正常',
  late: '迟到',
  early: '早退',
  lateEarly: '迟到 · 早退',
  working: '出勤中',
  incomplete: '缺卡',
}

export function getWorkHours(record: AttendanceRecord): number {
  if (!record.checkIn || !record.checkOut) return 0
  const duration = new Date(record.checkOut).getTime() - new Date(record.checkIn).getTime()
  return duration > 0 ? duration / 3_600_000 : 0
}

export function formatHours(hours: number): string {
  return hours.toFixed(1)
}

export function applyPunch(
  records: AttendanceRecord[],
  timestamp: Date,
  id = createRecordId(),
): PunchResult {
  const date = toDateKey(timestamp)
  const isoString = timestamp.toISOString()
  const existing = records.find((record) => record.date === date)

  if (existing?.checkIn && existing.checkOut) {
    return { type: 'complete', records, record: existing }
  }

  if (existing) {
    const updated = { ...existing, checkIn: existing.checkIn ?? isoString }
    if (existing.checkIn) updated.checkOut = isoString
    return {
      type: existing.checkIn ? 'check-out' : 'check-in',
      records: records.map((record) => (record.id === existing.id ? updated : record)),
      record: updated,
    }
  }

  const record: AttendanceRecord = {
    id,
    date,
    checkIn: isoString,
    source: 'user',
  }
  return { type: 'check-in', records: [record, ...records], record }
}

export function sortRecords(records: AttendanceRecord[]): AttendanceRecord[] {
  return [...records].sort((a, b) => {
    const dateOrder = b.date.localeCompare(a.date)
    if (dateOrder !== 0) return dateOrder
    return (b.checkIn ?? '').localeCompare(a.checkIn ?? '')
  })
}

export function filterRecords(
  records: AttendanceRecord[],
  month: string,
  filter: HistoryFilter,
  settings: AttendanceSettings,
  todayKey: string,
): AttendanceRecord[] {
  return sortRecords(records).filter((record) => {
    if (!record.date.startsWith(month)) return false
    const status = getRecordStatus(record, settings, todayKey)
    if (filter === 'normal') return status === 'normal'
    if (filter === 'abnormal') return ['late', 'early', 'lateEarly'].includes(status)
    if (filter === 'incomplete') return status === 'incomplete' || status === 'working'
    return true
  })
}

function isWeekday(date: Date): boolean {
  return date.getDay() !== 0 && date.getDay() !== 6
}

export function getExpectedWorkdays(month: string, today: Date): number {
  const [year, monthIndex] = month.split('-').map(Number)
  if (!year || monthIndex === undefined) return 0

  const monthStart = new Date(year, monthIndex - 1, 1)
  const monthEnd = new Date(year, monthIndex, 0)
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (monthStart > todayStart) return 0

  const end = monthEnd < todayStart ? monthEnd : todayStart
  let count = 0
  for (const cursor = new Date(monthStart); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
    if (isWeekday(cursor)) count += 1
  }
  return count
}

export function getMonthRecords(records: AttendanceRecord[], month: string): AttendanceRecord[] {
  if (!month) return []
  return records.filter((record) => record.date.startsWith(month) && record.checkIn)
}

export function getMonthlyStats(
  records: AttendanceRecord[],
  month: string,
  settings: AttendanceSettings,
  today: Date,
): MonthlyStats {
  const todayKey = toDateKey(today)
  const monthRecords = getMonthRecords(records, month)
  const statuses = monthRecords.map((record) => getRecordStatus(record, settings, todayKey))
  const expectedDays = getExpectedWorkdays(month, today)
  const presentDays = monthRecords.length

  return {
    presentDays,
    normalDays: statuses.filter((status) => status === 'normal').length,
    abnormalDays: statuses.filter((status) =>
      ['late', 'early', 'lateEarly', 'incomplete'].includes(status),
    ).length,
    lateDays: statuses.filter((status) => status === 'late' || status === 'lateEarly').length,
    totalHours: monthRecords.reduce((total, record) => total + getWorkHours(record), 0),
    expectedDays,
    attendanceRate: expectedDays > 0 ? Math.min(100, Math.round((presentDays / expectedDays) * 100)) : 0,
  }
}

export function getWeekSummary(
  records: AttendanceRecord[],
  referenceDate: Date,
): WeekDaySummary[] {
  const todayKey = toDateKey(referenceDate)
  const mondayOffset = (referenceDate.getDay() + 6) % 7
  const monday = new Date(referenceDate)
  monday.setHours(0, 0, 0, 0)
  monday.setDate(monday.getDate() - mondayOffset)
  const labels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

  return labels.map((dayLabel, index) => {
    const date = new Date(monday)
    date.setDate(monday.getDate() + index)
    const dateKey = toDateKey(date)
    const dayRecords = records.filter((record) => record.date === dateKey)
    return {
      date: dateKey,
      dayLabel,
      dayNumber: date.getDate(),
      hours: dayRecords.reduce((total, record) => total + getWorkHours(record), 0),
      isToday: dateKey === todayKey,
      isFuture: dateKey > todayKey,
      hasRecord: dayRecords.some((record) => record.checkIn),
    }
  })
}

export function getGreeting(date: Date): string {
  const hour = date.getHours()
  if (hour < 6) return '夜深了'
  if (hour < 11) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export function createRecordId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `attendance-${Date.now()}-${Math.random()}`
}

export function isValidSettings(settings: AttendanceSettings): boolean {
  return (
    /^([01]\d|2[0-3]):[0-5]\d$/.test(settings.workStart) &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(settings.workEnd) &&
    timeToMinutes(settings.workEnd) > timeToMinutes(settings.workStart)
  )
}
