import type { AttendanceRecord } from '../types'
import { createLocalDateTime, toDateKey } from './attendance'

export function createDemoRecords(referenceDate = new Date()): AttendanceRecord[] {
  const records: AttendanceRecord[] = []
  const cursor = new Date(referenceDate)
  cursor.setHours(12, 0, 0, 0)
  cursor.setDate(cursor.getDate() - 1)

  while (records.length < 24) {
    if (cursor.getDay() !== 0 && cursor.getDay() !== 6) {
      const index = records.length
      const date = toDateKey(cursor)
      const isLate = index % 7 === 3
      const isEarly = index % 6 === 4
      const checkInMinutes = isLate ? 9 * 60 + 8 + (index % 12) : 8 * 60 + 35 + ((index * 7) % 23)
      const checkOutMinutes = isEarly ? 17 * 60 + 28 + (index % 15) : 18 * 60 + 6 + ((index * 9) % 42)
      const checkIn = new Date(createLocalDateTime(date, '00:00'))
      const checkOut = new Date(createLocalDateTime(date, '00:00'))
      checkIn.setMinutes(checkInMinutes)
      checkOut.setMinutes(checkOutMinutes)

      records.push({
        id: `demo-${date}`,
        date,
        checkIn: checkIn.toISOString(),
        checkOut: checkOut.toISOString(),
        source: 'demo',
      })
    }
    cursor.setDate(cursor.getDate() - 1)
  }

  return records
}
