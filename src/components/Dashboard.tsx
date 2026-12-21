import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  Clock,
  Fingerprint,
  LogIn,
  LogOut,
  Timer,
  TrendingUp,
} from 'lucide-react'
import type { AttendanceRecord, AttendanceSettings, PageKey } from '../types'
import {
  formatFullDate,
  formatHours,
  formatShortDate,
  formatTime,
  getGreeting,
  getMonthlyStats,
  getRecordStatus,
  getWorkHours,
  sortRecords,
  toDateKey,
} from '../lib/attendance'
import { StatCard } from './StatCard'
import { StatusBadge } from './StatusBadge'
import { WeekChart } from './WeekChart'

interface DashboardProps {
  records: AttendanceRecord[]
  settings: AttendanceSettings
  now: Date
  onPunch: () => void
  onNavigate: (page: PageKey) => void
}

export function Dashboard({ records, settings, now, onPunch, onNavigate }: DashboardProps) {
  const todayKey = toDateKey(now)
  const todayRecord = records.find((record) => record.date === todayKey)
  const month = todayKey.slice(0, 7)
  const stats = getMonthlyStats(records, month, settings, now)
  const recentRecords = sortRecords(records).slice(0, 4)
  const isWorking = Boolean(todayRecord?.checkIn && !todayRecord.checkOut)
  const isComplete = Boolean(todayRecord?.checkIn && todayRecord.checkOut)
  const timeString = new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now)

  const punchLabel = isComplete ? '今日打卡已完成' : isWorking ? '下班打卡' : '上班打卡'
  const PunchIcon = isWorking ? LogOut : LogIn

  return (
    <div className="dashboard-page page-stack">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">MY WORKSPACE</p>
          <h1>{getGreeting(now)}，陈晨</h1>
          <p>{formatFullDate(now)}，愿今天也是充实的一天。</p>
        </div>
        <div className="workday-chip">
          <CalendarDays size={18} aria-hidden="true" />
          <span>标准工作制</span>
          <strong>{settings.workStart} — {settings.workEnd}</strong>
        </div>
      </section>

      <section className="attendance-grid">
        <article className="clock-card">
          <div className="clock-card-decoration decoration-one" />
          <div className="clock-card-decoration decoration-two" />
          <div className="clock-card-top">
            <span className="clock-card-label">
              <span className={`live-dot${isWorking ? ' active' : ''}`} />
              {isComplete ? '今日考勤已完成' : isWorking ? '当前出勤中' : '等待上班打卡'}
            </span>
            <span className="local-time-label"><Clock size={14} /> 本机实时时间</span>
          </div>
          <div className="digital-clock">{timeString}</div>
          <p className="clock-date">{formatFullDate(now)}</p>
          <div className="punch-row">
            <button
              className={`punch-button${isWorking ? ' punch-out' : ''}`}
              type="button"
              onClick={onPunch}
              disabled={isComplete}
            >
              <span className="punch-icon"><Fingerprint size={25} strokeWidth={1.8} /></span>
              <span>
                <strong>{punchLabel}</strong>
                <small>{isComplete ? '明天见，注意休息' : '点击记录当前时间'}</small>
              </span>
              {!isComplete && <PunchIcon size={20} className="punch-arrow" />}
            </button>
            <div className="punch-hint">
              <span>当前状态</span>
              <strong>{isComplete ? '已下班' : isWorking ? '工作中' : '未打卡'}</strong>
            </div>
          </div>
        </article>

        <article className="panel today-panel">
          <div className="panel-heading">
            <div>
              <h2>今日考勤</h2>
              <p>{todayKey.replaceAll('-', ' / ')}</p>
            </div>
            <span className={`today-state${isWorking ? ' working' : ''}${isComplete ? ' complete' : ''}`}>
              {isComplete ? '已完成' : isWorking ? '进行中' : '待打卡'}
            </span>
          </div>
          <div className="attendance-timeline">
            <div className={`timeline-item${todayRecord?.checkIn ? ' done' : ''}`}>
              <div className="timeline-marker"><ArrowUpRight size={18} /></div>
              <div className="timeline-detail">
                <span>上班打卡</span>
                <strong>{formatTime(todayRecord?.checkIn)}</strong>
                <small>应到时间 {settings.workStart}</small>
              </div>
            </div>
            <div className={`timeline-connector${todayRecord?.checkIn ? ' done' : ''}`} />
            <div className={`timeline-item${todayRecord?.checkOut ? ' done' : ''}`}>
              <div className="timeline-marker"><ArrowDownRight size={18} /></div>
              <div className="timeline-detail">
                <span>下班打卡</span>
                <strong>{formatTime(todayRecord?.checkOut)}</strong>
                <small>应退时间 {settings.workEnd}</small>
              </div>
            </div>
          </div>
          <div className="today-duration">
            <Timer size={16} />
            <span>今日有效工时</span>
            <strong>{formatHours(getWorkHours(todayRecord ?? { id: '', date: todayKey, source: 'user' }))} 小时</strong>
          </div>
        </article>
      </section>

      <section className="stats-grid" aria-label="本月考勤摘要">
        <StatCard
          label="本月出勤"
          value={String(stats.presentDays)}
          suffix="天"
          note={`应出勤 ${stats.expectedDays} 个工作日`}
          icon={CalendarCheck}
          tone="green"
        />
        <StatCard
          label="出勤率"
          value={String(stats.attendanceRate)}
          suffix="%"
          note="按工作日打卡天数计算"
          icon={TrendingUp}
          tone="blue"
        />
        <StatCard
          label="累计工时"
          value={formatHours(stats.totalHours)}
          suffix="h"
          note="仅统计完整打卡记录"
          icon={Timer}
          tone="purple"
        />
        <StatCard
          label="异常考勤"
          value={String(stats.abnormalDays)}
          suffix="次"
          note={`其中迟到 ${stats.lateDays} 次`}
          icon={Clock}
          tone="amber"
        />
      </section>

      <section className="dashboard-bottom-grid">
        <WeekChart records={records} now={now} />
        <article className="panel recent-panel">
          <div className="panel-heading">
            <div>
              <h2>最近记录</h2>
              <p>每一次努力都有迹可循</p>
            </div>
            <button className="text-button" type="button" onClick={() => onNavigate('history')}>
              全部 <ChevronRight size={15} />
            </button>
          </div>
          <div className="recent-list">
            {recentRecords.map((record) => (
              <div className="recent-item" key={record.id}>
                <div className="recent-date-icon"><CalendarDays size={18} /></div>
                <div className="recent-main">
                  <strong>{formatShortDate(record.date)}</strong>
                  <span>{formatTime(record.checkIn)} — {formatTime(record.checkOut)}</span>
                </div>
                <StatusBadge status={getRecordStatus(record, settings, todayKey)} />
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  )
}
