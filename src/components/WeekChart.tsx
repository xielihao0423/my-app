import type { AttendanceRecord } from '../types'
import { formatHours, getWeekSummary } from '../lib/attendance'

interface WeekChartProps {
  records: AttendanceRecord[]
  now: Date
}

export function WeekChart({ records, now }: WeekChartProps) {
  const week = getWeekSummary(records, now)
  const totalHours = week.reduce((total, day) => total + day.hours, 0)

  return (
    <section className="panel week-panel">
      <div className="panel-heading">
        <div>
          <h2>本周工时</h2>
          <p>每日实际打卡时长</p>
        </div>
        <div className="week-total">
          <strong>{formatHours(totalHours)}</strong>
          <span>小时</span>
        </div>
      </div>
      <div className="week-chart" aria-label="本周每日工时柱状图">
        {week.map((day) => (
          <div
            className={`week-day${day.isToday ? ' is-today' : ''}${day.isFuture ? ' is-future' : ''}`}
            key={day.date}
            title={`${day.date}：${formatHours(day.hours)} 小时`}
          >
            <span className="week-hours">{day.hours > 0 ? formatHours(day.hours) : ''}</span>
            <div className="bar-track">
              <div
                className="bar-value"
                style={{ height: `${day.hours > 0 ? Math.max(8, Math.min(100, (day.hours / 10) * 100)) : 0}%` }}
              />
            </div>
            <span className="week-label">{day.dayLabel}</span>
            <span className="week-date">{day.dayNumber}日</span>
          </div>
        ))}
      </div>
      <div className="chart-caption">
        <span><i className="legend-dot" /> 实际工时</span>
        <span>每日 10 小时为图表上限</span>
      </div>
    </section>
  )
}
