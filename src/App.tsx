import { useCallback, useState } from 'react'
import {
  AlertCircle,
  BarChart3,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  History,
  Info,
  LayoutDashboard,
  Settings2,
  ShieldCheck,
  X,
} from 'lucide-react'
import type { PageKey } from './types'
import { useAttendance } from './hooks/useAttendance'
import { Dashboard } from './components/Dashboard'
import { History as HistoryPage } from './components/History'
import { Stats } from './components/Stats'
import { SettingsModal } from './components/SettingsModal'
import './styles.css'

const navigation: { key: PageKey; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  { key: 'dashboard', label: '打卡工作台', shortLabel: '工作台', icon: LayoutDashboard },
  { key: 'history', label: '考勤记录', shortLabel: '记录', icon: History },
  { key: 'stats', label: '统计概览', shortLabel: '统计', icon: BarChart3 },
]

export default function App() {
  const [page, setPage] = useState<PageKey>('dashboard')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const {
    records,
    settings,
    now,
    punch,
    updateSettings,
    storageAvailable,
    toast,
    dismissToast,
  } = useAttendance()
  const closeSettings = useCallback(() => setSettingsOpen(false), [])
  const currentPage = navigation.find((item) => item.key === page) ?? navigation[0]

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><CalendarCheck size={25} strokeWidth={2.2} /></div>
          <div><strong>轻打卡</strong><span>QING DAKA</span></div>
        </div>
        <div className="workspace-switcher">
          <div className="workspace-icon"><Briefcase size={18} /></div>
          <div><span>当前工作区</span><strong>我的个人考勤</strong></div>
        </div>
        <nav className="side-nav" aria-label="主导航">
          <span className="nav-section-label">工作空间</span>
          {navigation.map((item) => {
            const Icon = item.icon
            return (
              <button
                type="button"
                className={page === item.key ? 'active' : ''}
                key={item.key}
                onClick={() => setPage(item.key)}
                aria-current={page === item.key ? 'page' : undefined}
              >
                <Icon size={19} strokeWidth={1.9} />
                <span>{item.label}</span>
                {page === item.key && <span className="nav-active-dot" />}
              </button>
            )
          })}
        </nav>
        <div className="sidebar-bottom">
          <button className="settings-link" type="button" onClick={() => setSettingsOpen(true)}>
            <Settings2 size={18} /> 考勤设置
          </button>
          <div className="local-mode-card">
            <ShieldCheck size={18} />
            <div><strong>本地演示模式</strong><span>数据仅保存在此浏览器</span></div>
          </div>
          <div className="profile-card">
            <div className="avatar">陈<span /></div>
            <div><strong>陈晨</strong><span>产品设计师</span></div>
            <span className="profile-badge">员工</span>
          </div>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="mobile-brand">
            <div className="brand-mark"><CalendarCheck size={21} /></div>
            <strong>轻打卡</strong>
          </div>
          <div className="breadcrumb"><span>工作空间</span><i>/</i><strong>{currentPage.label}</strong></div>
          <div className="topbar-actions">
            <span className="secure-label"><ShieldCheck size={16} /> 本地安全存储</span>
            <button className="icon-button mobile-settings" type="button" onClick={() => setSettingsOpen(true)} aria-label="考勤设置"><Settings2 size={19} /></button>
            <div className="topbar-divider" />
            <div className="mini-profile"><div className="avatar">陈<span /></div><div><strong>陈晨</strong><span>产品设计师</span></div></div>
          </div>
        </header>

        <main className="page-content">
          {!storageAvailable && (
            <div className="storage-warning" role="alert">
              <AlertCircle size={18} /> 浏览器无法保存数据，本次打卡仅在当前页面有效。请检查隐私或存储设置。
            </div>
          )}
          {page === 'dashboard' && <Dashboard records={records} settings={settings} now={now} onPunch={punch} onNavigate={setPage} />}
          {page === 'history' && <HistoryPage records={records} settings={settings} now={now} />}
          {page === 'stats' && <Stats records={records} settings={settings} now={now} />}
        </main>
      </div>

      <nav className="mobile-nav" aria-label="移动端主导航">
        {navigation.map((item) => {
          const Icon = item.icon
          return (
            <button
              type="button"
              key={item.key}
              className={page === item.key ? 'active' : ''}
              onClick={() => setPage(item.key)}
              aria-current={page === item.key ? 'page' : undefined}
            >
              <Icon size={21} />
              <span>{item.shortLabel}</span>
            </button>
          )
        })}
      </nav>

      {settingsOpen && <SettingsModal settings={settings} onSave={updateSettings} onClose={closeSettings} />}

      {toast && (
        <div className={`toast toast-${toast.type}`} role="status" key={toast.id}>
          {toast.type === 'success' ? <CheckCircle2 size={20} /> : toast.type === 'error' ? <AlertCircle size={20} /> : <Info size={20} />}
          <span>{toast.text}</span>
          <button type="button" onClick={dismissToast} aria-label="关闭提示"><X size={17} /></button>
        </div>
      )}
    </div>
  )
}
