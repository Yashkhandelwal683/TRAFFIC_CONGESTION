import { useEffect } from 'react'
import { ChevronRight, Cpu, Menu, Moon, Sun } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { NAV_ITEMS } from './navigation'
import { useTheme } from '../context/ThemeContext'

export default function Header({ onMenuClick }) {
  const { pathname } = useLocation()
  const { isDark, toggleTheme } = useTheme()

  const current =
    NAV_ITEMS.find((item) => (item.end ? pathname === '/' : pathname.startsWith(item.to))) ??
    NAV_ITEMS[0]

  useEffect(() => {
    document.title = `${current.title} · TrafficIQ`
  }, [current.title])

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas">
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onMenuClick}
          className="btn-ghost !h-9 !w-9 !px-0 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu size={18} aria-hidden="true" />
        </button>

        <nav className="flex min-w-0 flex-1 items-center gap-1.5 text-xs" aria-label="Breadcrumb">
          <span className="hidden font-semibold text-ink sm:inline">TrafficIQ</span>
          <ChevronRight size={13} aria-hidden="true" className="hidden text-muted/60 sm:inline" />
          <span className="hidden text-muted md:inline">{current.group}</span>
          <ChevronRight size={13} aria-hidden="true" className="hidden text-muted/60 md:inline" />
          <span className="truncate font-medium text-ink">{current.label}</span>
        </nav>

        <div className="hidden items-center gap-2 sm:flex">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-muted">
            <span className="status-dot bg-emerald-500" />
            Data connected
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-muted">
            <Cpu size={11} aria-hidden="true" />
            SADG model
          </span>
        </div>

        <span className="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden="true" />

        <button
          type="button"
          onClick={toggleTheme}
          className="btn-secondary !h-9 !w-9 !px-0"
          aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
          title={`Switch to ${isDark ? 'light' : 'dark'} theme`}
        >
          {isDark ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
        </button>
      </div>
    </header>
  )
}
