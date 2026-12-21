import { describe, expect, it } from 'vitest'
import type { AttendanceRecord } from '../types'
import {
  applyPunch,
  DEFAULT_SETTINGS,
  filterRecords,
  getExpectedWorkdays,
  getMonthRecords,
  getMonthlyStats,
  getRecordStatus,
  getWeekSummary,
  getWorkHours,
  isValidSettings,
  toDateKey,
} from './attendance'
import { createDemoRecords } from './demo'

const at = (day: number, hour: number, minute: number, month = 11) =>
  new Date(2026, month, day, hour, minute)

const record = (
  date: string,
  checkIn?: Date,
  checkOut?: Date,
): AttendanceRecord => ({
  id: `record-${date}`,
  date,
  checkIn: checkIn?.toISOString(),
  checkOut: checkOut?.toISOString(),
  source: 'user',
})

describe('applyPunch', () => {
  it('creates a check-in, completes check-out, and rejects a third punch', () => {
    const first = applyPunch([], at(21, 8, 55), 'first-id')
    expect(first.type).toBe('check-in')
    expect(first.records).toHaveLength(1)
    expect(first.record).toMatchObject({
      id: 'first-id',
      date: '2026-12-21',
      source: 'user',
    })
    expect(first.record.checkOut).toBeUndefined()

    const second = applyPunch(first.records, at(21, 18, 5), 'unused-id')
    expect(second.type).toBe('check-out')
    expect(second.records).toHaveLength(1)
    expect(second.record.checkIn).toBe(first.record.checkIn)
    expect(second.record.checkOut).toBe(at(21, 18, 5).toISOString())

    const third = applyPunch(second.records, at(21, 19, 0), 'unused-id')
    expect(third.type).toBe('complete')
    expect(third.records).toBe(second.records)
  })

  it('allows a new attendance day without modifying previous days', () => {
    const yesterday = applyPunch([], at(20, 8, 50), 'yesterday').records
    const completed = applyPunch(yesterday, at(20, 18, 0)).records
    const today = applyPunch(completed, at(21, 8, 52), 'today')

    expect(today.records).toHaveLength(2)
    expect(today.records.map((item) => item.date)).toEqual(['2026-12-21', '2026-12-20'])
    expect(today.records[1]).toEqual(completed[0])
  })
})

describe('getRecordStatus and work duration', () => {
  it('classifies normal, late, early, and combined abnormal records', () => {
    expect(getRecordStatus(record('2026-12-18', at(18, 9, 0), at(18, 18, 0)))).toBe('normal')
    expect(getRecordStatus(record('2026-12-17', at(17, 9, 1), at(17, 18, 0)))).toBe('late')
    expect(getRecordStatus(record('2026-12-16', at(16, 8, 50), at(16, 17, 59)))).toBe('early')
    expect(getRecordStatus(record('2026-12-15', at(15, 9, 10), at(15, 17, 30)))).toBe('lateEarly')
  })

  it('distinguishes a current working record from historical incomplete records', () => {
    const working = record('2026-12-21', at(21, 8, 55))
    const missing = record('2026-12-18')

    expect(getRecordStatus(working, DEFAULT_SETTINGS, '2026-12-21')).toBe('working')
    expect(getRecordStatus(record('2026-12-18', at(18, 8, 55)), DEFAULT_SETTINGS, '2026-12-21')).toBe('incomplete')
    expect(getRecordStatus(missing, DEFAULT_SETTINGS, '2026-12-21')).toBe('incomplete')
  })

  it('honors configured work times and calculates complete durations only', () => {
    const item = record('2026-12-18', at(18, 9, 20), at(18, 18, 20))
    expect(getRecordStatus(item, { workStart: '09:30', workEnd: '18:00' })).toBe('normal')
    expect(getWorkHours(item)).toBe(9)
    expect(getWorkHours({ ...item, checkOut: undefined })).toBe(0)
    expect(getWorkHours({ ...item, checkOut: at(18, 8, 0).toISOString() })).toBe(0)
  })
})

describe('filtering and monthly statistics', () => {
  const records = [
    record('2026-12-21', at(21, 8, 55)),
    record('2026-12-18', at(18, 8, 50), at(18, 18, 5)),
    record('2026-12-17', at(17, 9, 12), at(17, 18, 10)),
    record('2026-12-16', at(16, 8, 45)),
    record('2026-11-30', at(30, 8, 50, 10), at(30, 18, 0, 10)),
  ]

  it('filters by month and each supported status group', () => {
    expect(filterRecords(records, '2026-12', 'all', DEFAULT_SETTINGS, '2026-12-21')).toHaveLength(4)
    expect(filterRecords(records, '2026-12', 'normal', DEFAULT_SETTINGS, '2026-12-21').map((item) => item.date)).toEqual(['2026-12-18'])
    expect(filterRecords(records, '2026-12', 'abnormal', DEFAULT_SETTINGS, '2026-12-21').map((item) => item.date)).toEqual(['2026-12-17'])
    expect(filterRecords(records, '2026-12', 'incomplete', DEFAULT_SETTINGS, '2026-12-21').map((item) => item.date)).toEqual(['2026-12-21', '2026-12-16'])
  })

  it('returns consistent empty statistics when the selected month is cleared', () => {
    expect(getMonthRecords(records, '')).toEqual([])
    expect(getMonthlyStats(records, '', DEFAULT_SETTINGS, at(21, 12, 0))).toEqual({
      presentDays: 0,
      normalDays: 0,
      abnormalDays: 0,
      lateDays: 0,
      totalHours: 0,
      expectedDays: 0,
      attendanceRate: 0,
    })
  })

  it('calculates attendance counts, elapsed weekdays, hours, and rate', () => {
    const stats = getMonthlyStats(records, '2026-12', DEFAULT_SETTINGS, at(21, 12, 0))
    expect(stats).toMatchObject({
      presentDays: 4,
      normalDays: 1,
      abnormalDays: 2,
      lateDays: 1,
      expectedDays: 15,
      attendanceRate: 27,
    })
    expect(stats.totalHours).toBeCloseTo(18 + 13 / 60, 10)
    expect(getExpectedWorkdays('2027-01', at(21, 12, 0))).toBe(0)
    expect(getExpectedWorkdays('invalid', at(21, 12, 0))).toBe(0)
  })
})

describe('week summaries and settings validation', () => {
  it('builds a Monday-first week and marks today and future days', () => {
    const week = getWeekSummary([
      record('2026-12-21', at(21, 9, 0), at(21, 18, 0)),
      record('2026-12-18', at(18, 9, 0), at(18, 18, 30)),
    ], at(21, 12, 0))

    expect(week).toHaveLength(7)
    expect(week[0]).toMatchObject({ date: '2026-12-21', dayLabel: '周一', hours: 9, isToday: true, isFuture: false })
    expect(week[4].date).toBe('2026-12-25')
    expect(week[4].isFuture).toBe(true)
    expect(week[6].date).toBe('2026-12-27')
  })

  it('accepts only valid chronological same-day settings', () => {
    expect(isValidSettings({ workStart: '09:00', workEnd: '18:00' })).toBe(true)
    expect(isValidSettings({ workStart: '18:00', workEnd: '09:00' })).toBe(false)
    expect(isValidSettings({ workStart: '09:00', workEnd: '09:00' })).toBe(false)
    expect(isValidSettings({ workStart: '25:00', workEnd: '18:00' })).toBe(false)
  })
})

describe('demo records', () => {
  it('creates weekday-only history without modifying the current day', () => {
    const today = at(21, 12, 0)
    const demo = createDemoRecords(today)
    expect(demo).toHaveLength(24)
    expect(demo.every((item) => item.date < toDateKey(today))).toBe(true)
    expect(demo.every((item) => ![0, 6].includes(new Date(`${item.date}T12:00:00`).getDay()))).toBe(true)
    expect(demo.every((item) => item.source === 'demo')).toBe(true)
  })
})
