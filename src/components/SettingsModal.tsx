import { useEffect, useState, type FormEvent } from 'react'
import { Check, Clock, Database, Info, X } from 'lucide-react'
import type { AttendanceSettings } from '../types'
import { isValidSettings } from '../lib/attendance'

interface SettingsModalProps {
  settings: AttendanceSettings
  onSave: (settings: AttendanceSettings) => boolean
  onClose: () => void
}

export function SettingsModal({ settings, onSave, onClose }: SettingsModalProps) {
  const [draft, setDraft] = useState(settings)
  const [error, setError] = useState('')

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!isValidSettings(draft)) {
      setError('请输入有效时间，并确保下班时间晚于上班时间。')
      return
    }
    if (onSave(draft)) onClose()
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className="modal-header">
          <div className="modal-title-icon"><Clock size={21} /></div>
          <div><h2 id="settings-title">考勤设置</h2><p>设置你的标准上下班时间</p></div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="关闭设置"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="settings-time-grid">
            <label className="settings-field">
              <span>上班时间</span>
              <input
                type="time"
                value={draft.workStart}
                onChange={(event) => setDraft({ ...draft, workStart: event.target.value })}
                required
                autoFocus
              />
              <small>晚于此时间打卡记为迟到</small>
            </label>
            <label className="settings-field">
              <span>下班时间</span>
              <input
                type="time"
                value={draft.workEnd}
                onChange={(event) => setDraft({ ...draft, workEnd: event.target.value })}
                required
              />
              <small>早于此时间打卡记为早退</small>
            </label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="settings-notice">
            <Info size={18} />
            <p>修改后将按新时间重新计算所有记录的考勤状态，不会更改原始打卡时间。</p>
          </div>
          <div className="settings-notice storage-notice">
            <Database size={18} />
            <p>当前为单员工本地版，记录仅保存在此浏览器。清除网站数据会同时删除考勤记录，请及时导出备份。</p>
          </div>
          <div className="modal-actions">
            <button className="secondary-button" type="button" onClick={onClose}>取消</button>
            <button className="primary-button" type="submit"><Check size={17} /> 保存设置</button>
          </div>
        </form>
      </section>
    </div>
  )
}
