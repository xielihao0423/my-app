import { useMemo, useState } from 'react'
import { CalendarDays, Download, FileSearch, Search, TimerReset } from 'lucide-react'
import type { AttendanceRecord, AttendanceSettings, HistoryFilter } from '../types'
import {
  filterRecords,
  formatHours,
  formatShortDate,
  formatTime,
  getRecordStatus,
  getWorkHours,
  STATUS_LABELS,
  toDateKey,
  toMonthKey,
} from '../lib/attendance'
import { exportRecordsCsv } from '../lib/storage'
import { StatusBadge } from './StatusBadge'

interface HistoryProps {
  records: AttendanceRecord[]
  settings: AttendanceSettings
  now: Date
}

const filterOptions: { value: HistoryFilter; label: string }[] = [
  { value: 'all', label: '全部状态' },
  { value: 'normal', label: '正常' },
  { value: 'abnormal', label: '异常（迟到/早退）' },
  { value: 'incomplete', label: '缺卡/出勤中' },
]

export function History({ records, settings, now }: HistoryProps) {
  const [month, setMonth] = useState(toMonthKey(now))
  const [filter, setFilter] = useState<HistoryFilter>('all')
  const [keyword, setKeyword] = useState('')
  const todayKey = toDateKey(now)
  const filteredRecords = useMemo(() => {
    const monthRecords = filterRecords(records, month, filter, settings, todayKey)
    const normalizedKeyword = keyword.trim()
    if (!normalizedKeyword) return monthRecords
    return monthRecords.filter((record) => {
      const status = STATUS_LABELS[getRecordStatus(record, settings, todayKey)]
      return `${record.date}${formatShortDate(record.date)}${status}`.includes(normalizedKeyword)
    })
  }, [records, month, filter, keyword, settings, todayKey])

  const resetFilters = () => {
    setMonth(toMonthKey(now))
    setFilter('all')
    setKeyword('')
  }

  return (
    <div className="page-stack">
      <section className="page-title-row">
        <div>
          <p className="eyebrow">ATTENDANCE RECORDS</p>
          <h1>考勤记录</h1>
          <p>查询每一次上下班打卡，掌握自己的出勤情况。</p>
        </div>
        <button
          className="secondary-button export-button"
          type="button"
          disabled={filteredRecords.length === 0}
          onClick={() => exportRecordsCsv(filteredRecords, (record) => STATUS_LABELS[getRecordStatus(record, settings, todayKey)])}
        >
          <Download size={17} /> 导出记录
        </button>
      </section>

      <section className="panel history-panel">
        <div className="filter-bar">
          <label className="search-field">
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">搜索日期或状态</span>
            <input
              type="search"
              placeholder="搜索日期或状态"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
            />
          </label>
          <div className="filter-controls">
            <label className="field-with-icon">
              <CalendarDays size={16} aria-hidden="true" />
              <span className="sr-only">选择月份</span>
              <input type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
            </label>
            <label className="select-field">
              <span className="sr-only">考勤状态</span>
              <select value={filter} onChange={(event) => setFilter(event.target.value as HistoryFilter)}>
                {filterOptions.map((option) => (
                  <option value={option.value} key={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="records-summary">
          <span>共 <strong>{filteredRecords.length}</strong> 条记录</span>
          <span>数据按日期倒序排列</span>
        </div>

        {filteredRecords.length > 0 ? (
          <>
            <div className="table-wrapper">
              <table className="attendance-table">
                <thead>
                  <tr>
                    <th>日期</th>
                    <th>上班时间</th>
                    <th>下班时间</th>
                    <th>有效工时</th>
                    <th>考勤状态</th>
                    <th>记录来源</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((record) => (
                    <tr key={record.id}>
                      <td><strong>{formatShortDate(record.date)}</strong><small>{record.date}</small></td>
                      <td className="time-cell">{formatTime(record.checkIn)}</td>
                      <td className="time-cell">{formatTime(record.checkOut)}</td>
                      <td>{record.checkIn && record.checkOut ? `${formatHours(getWorkHours(record))} 小时` : '—'}</td>
                      <td><StatusBadge status={getRecordStatus(record, settings, todayKey)} /></td>
                      <td><span className={`source-label${record.source === 'demo' ? ' demo' : ''}`}>{record.source === 'demo' ? '演示数据' : '本机打卡'}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mobile-record-list">
              {filteredRecords.map((record) => (
                <article className="mobile-record-card" key={record.id}>
                  <div className="mobile-record-head">
                    <div><strong>{formatShortDate(record.date)}</strong><span>{record.date}</span></div>
                    <StatusBadge status={getRecordStatus(record, settings, todayKey)} />
                  </div>
                  <div className="mobile-record-times">
                    <div><span>上班</span><strong>{formatTime(record.checkIn)}</strong></div>
                    <div><span>下班</span><strong>{formatTime(record.checkOut)}</strong></div>
                    <div><span>工时</span><strong>{record.checkIn && record.checkOut ? `${formatHours(getWorkHours(record))}h` : '—'}</strong></div>
                  </div>
                  {record.source === 'demo' && <span className="source-label demo">演示数据</span>}
                </article>
              ))}
            </div>
          </>
        ) : (
          <div className="empty-state">
            <div className="empty-icon"><FileSearch size={32} /></div>
            <h2>没有找到相关记录</h2>
            <p>试试更换月份、考勤状态或搜索关键词。</p>
            <button className="secondary-button" type="button" onClick={resetFilters}>
              <TimerReset size={16} /> 重置筛选
            </button>
          </div>
        )}
      </section>
      <p className="page-footnote">提示：异常状态按当前工作时间设置计算；CSV 文件包含当前筛选结果。</p>
    </div>
  )
}
