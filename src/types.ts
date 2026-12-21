export type AttendanceStatus =
  | 'normal'
  | 'late'
  | 'early'
  | 'lateEarly'
  | 'working'
  | 'incomplete'

export interface AttendanceRecord {
  id: string
  date: string
  checkIn?: string
  checkOut?: string
  source: 'demo' | 'user'
}

export interface AttendanceSettings {
  workStart: string
  workEnd: string
}

export type PageKey = 'dashboard' | 'history' | 'stats'

export type HistoryFilter = 'all' | 'normal' | 'abnormal' | 'incomplete'
