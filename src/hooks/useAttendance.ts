import { useCallback, useEffect, useState } from 'react'
import type { AttendanceSettings } from '../types'
import { applyPunch, DEFAULT_SETTINGS, isValidSettings } from '../lib/attendance'
import { loadAttendance, saveAttendance } from '../lib/storage'

interface ToastMessage {
  id: number
  type: 'success' | 'info' | 'error'
  text: string
}

export function useAttendance() {
  const [initialData] = useState(loadAttendance)
  const [records, setRecords] = useState(initialData.records)
  const [settings, setSettings] = useState(initialData.settings ?? DEFAULT_SETTINGS)
  const [now, setNow] = useState(new Date())
  const [storageAvailable, setStorageAvailable] = useState(true)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    setStorageAvailable(saveAttendance(records, settings))
  }, [records, settings])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const showToast = useCallback((type: ToastMessage['type'], text: string) => {
    setToast({ id: Date.now(), type, text })
  }, [])

  const punch = useCallback(() => {
    const result = applyPunch(records, new Date())
    if (result.type === 'complete') {
      showToast('info', '今天的上下班打卡已完成')
      return
    }

    setRecords(result.records)
    if (result.type === 'check-in') {
      showToast('success', '上班打卡成功，开启高效的一天吧')
    } else {
      showToast('success', '下班打卡成功，今天辛苦了')
    }
  }, [records, showToast])

  const updateSettings = useCallback(
    (nextSettings: AttendanceSettings) => {
      if (!isValidSettings(nextSettings)) return false
      setSettings(nextSettings)
      showToast('success', '考勤时间设置已保存')
      return true
    },
    [showToast],
  )

  return {
    records,
    settings,
    now,
    punch,
    updateSettings,
    storageAvailable,
    toast,
    dismissToast: () => setToast(null),
  }
}
