import { useMemo, useState } from 'react'
import { AlertCircle, CalendarCheck, CalendarDays, CheckCircle2, Clock, Timer, TrendingUp } from 'lucide-react'
import type { AttendanceRecord, AttendanceSettings } from '../types'
import {
  formatHours,
  getMonthlyStats,
  getRecordStatus,
  getWorkHours,
  parseDateKey,
  toDateKey,
  toMonthKey,
} from '../lib/attendance'
import { StatCard } from './StatCard'

interface StatsProps {
  records: AttendanceRecord[]
  settings: AttendanceSettings
  now: Date
}

export function Stats({ records, settings, now }: StatsProps) {
  const [month, setMonth] = useState(toMonthKey(now))
  const todayKey = toDateKey(now)
  const stats = getMonthlyStats(records, month, settings, now)
  const monthRecords = useMemo(
    () => records.filter((record) => record.date.startsWith(month) && record.checkIn),
    [records, month],
  )
  const completeDays = monthRecords.filter((record) => record.checkOut).length
  const averageHours = completeDays > 0 ? stats.totalHours / completeDays : 0
  const statusCounts = useMemo(() => {
    const counts = { normal: 0, late: 0, early: 0, incomplete: 0 }
    monthRecords.forEach((record) => {
      const status = getRecordStatus(record, settings, todayKey)
      if (status === 'normal') counts.normal += 1
      if (status === 'late' || status === 'lateEarly') counts.late += 1
      if (status === 'early' || status === 'lateEarly') counts.early += 1
      if (status === 'incomplete') counts.incomplete += 1
    })
    return counts
  }, [monthRecords, settings, todayKey])

  const weeklyHours = useMemo(() => {
    if (!month) return []
    const [year, monthNumber] = month.split('-').map(Number)
    const daysInMonth = new Date(year, monthNumber, 0).getDate()
    const weeks = Array.from({ length: Math.ceil(daysInMonth / 7) }, (_, index) => ({
      label: `${index * 7 + 1}–${Math.min((index + 1) * 7, daysInMonth)}日`,
      hours: 0,
      days: 0,
    }))
    monthRecords.forEach((record) => {
      const day = parseDateKey(record.date).getDate()
      const week = weeks[Math.floor((day - 1) / 7)]
      week.hours += getWorkHours(record)
      week.days += 1
    })
    return weeks
  }, [monthRecords, month])
  const maxWeekHours = Math.max(...weeklyHours.map((week) => week.hours), 1)

  return (
    <div className="page-stack">
      <section className="page-title-row">
        <div>
          <p className="eyebrow">ATTENDANCE OVERVIEW</p>
          <h1>统计概览</h1>
          <p>用清晰的数据，回顾每一个认真工作的日子。</p>
        </div>
        <label className="field-with-icon month-picker-large">
          <CalendarDays size={17} aria-hidden="true" />
          <span className="sr-only">统计月份</span>
          <input type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
        </label>
      </section>

      <section className="stats-grid" aria-label="月度统计摘要">
        <StatCard label="出勤天数" value={String(stats.presentDays)} suffix="天" note={`应出勤 ${stats.expectedDays} 天`} icon={CalendarCheck} tone="green" />
        <StatCard label="正常考勤" value={String(stats.normalDays)} suffix="天" note="上下班均符合时间要求" icon={CheckCircle2} tone="blue" />
        <StatCard label="累计工时" value={formatHours(stats.totalHours)} suffix="h" note={`完整日均 ${formatHours(averageHours)} 小时`} icon={Timer} tone="purple" />
        <StatCard label="异常考勤" value={String(stats.abnormalDays)} suffix="次" note={`迟到 ${stats.lateDays} 次`} icon={AlertCircle} tone="amber" />
      </section>

      <section className="analytics-grid">
        <article className="panel attendance-rate-panel">
          <div className="panel-heading">
            <div><h2>月度出勤</h2><p>{month || '未选择月份'} · 工作日统计</p></div>
            <span className="subtle-chip"><TrendingUp size={14} /> 实时计算</span>
          </div>
          <div className="rate-content">
            <div
              className="rate-ring"
              style={{ background: `conic-gradient(#16745f ${stats.attendanceRate * 3.6}deg, #e8efec 0deg)` }}
              role="img"
              aria-label={`出勤率 ${stats.attendanceRate}%`}
            >
              <div className="rate-ring-inner">
                <strong>{stats.attendanceRate}<span>%</span></strong>
                <small>出勤率</small>
              </div>
            </div>
            <div className="rate-details">
              <div><span>实际出勤</span><strong>{stats.presentDays} 天</strong></div>
              <div><span>应出勤</span><strong>{stats.expectedDays} 天</strong></div>
              <div><span>正常打卡</span><strong>{stats.normalDays} 天</strong></div>
            </div>
          </div>
          <p className="panel-note">当月仅统计至今天，周末不计入应出勤天数，暂未配置节假日。</p>
        </article>

        <article className="panel status-stats-panel">
          <div className="panel-heading">
            <div><h2>考勤状态分布</h2><p>快速了解本月打卡情况</p></div>
          </div>
          <div className="status-bars">
            {[
              { label: '正常', count: statusCounts.normal, className: 'normal' },
              { label: '迟到', count: statusCounts.late, className: 'late' },
              { label: '早退', count: statusCounts.early, className: 'early' },
              { label: '缺卡', count: statusCounts.incomplete, className: 'incomplete' },
            ].map((item) => {
              const width = stats.presentDays > 0 ? (item.count / stats.presentDays) * 100 : 0
              return (
                <div className="status-bar-row" key={item.label}>
                  <span>{item.label}</span>
                  <div className="status-bar-track"><div className={`status-bar-value ${item.className}`} style={{ width: `${width}%` }} /></div>
                  <strong>{item.count}<small> 天</small></strong>
                </div>
              )
            })}
          </div>
          <div className="status-legend"><Clock size={14} /> 同一记录迟到且早退时，两项分别计数。</div>
        </article>
      </section>

      <section className="panel monthly-hours-panel">
        <div className="panel-heading">
          <div><h2>本月工时分布</h2><p>按自然日每 7 天汇总，完整打卡记录计入工时</p></div>
          <div className="week-total"><strong>{formatHours(stats.totalHours)}</strong><span>总小时</span></div>
        </div>
        <div className="monthly-bars" aria-label="本月各周工时柱状图">
          {weeklyHours.map((week) => (
            <div className="monthly-bar-item" key={week.label}>
              <span className="monthly-bar-value">{formatHours(week.hours)}h</span>
              <div className="monthly-bar-track">
                <div className="monthly-bar-fill" style={{ height: `${week.hours > 0 ? Math.max(6, (week.hours / maxWeekHours) * 100) : 0}%` }} />
              </div>
              <strong>{week.label}</strong>
              <span>{week.days} 天出勤</span>
            </div>
          ))}
          {weeklyHours.length === 0 && <div className="chart-empty">请选择月份查看工时分布</div>}
        </div>
      </section>
    </div>
  )
}
