import { useEffect, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { Activity, Database, X } from 'lucide-react'
import { NAV_GROUPS } from './navigation'
import { getMlInfo } from '../api/mlApi'

export default function Sidebar({ open, onClose }) {
  const [info, setInfo] = useState(null)

  useEffect(() => {
    let active = true
    getMlInfo().then((data) => active && setInfo(data)).catch(() => {})
    return () => {
      active = false
    }
  }, [])

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex w-[17rem] flex-col border-r border-white/5 bg-sidebar text-slate-300 transition-transform duration-200 lg:translate-x-0 ${
        open ? 'translate-x-0' : '-translate-x-full'
      }`}
      aria-label="Sidebar"
    >
      <div className="flex h-16 items-center justify-between border-b border-white/[0.06] px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-control bg-accent text-white shadow-sm">
            <Activity size={17} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-[-0.01em] text-white">TrafficIQ</p>
            <p className="truncate text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500">
              Network intelligence
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-control p-1.5 text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X size={17} aria-hidden="true" />
        </button>
      </div>

      <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-2.5">
        <span className="status-dot bg-emerald-400 shadow-[0_0_0_3px_rgba(52,211,153,0.12)]" />
        <span className="text-[11px] font-medium text-slate-300">Dataset operations</span>
        <span className="ml-auto rounded border border-white/10 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
          SADG
        </span>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 scrollbar-thin" aria-label="Primary">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-5 last:mb-0">
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `group relative flex items-center gap-2.5 rounded-control px-2.5 py-2 text-[13px] font-medium transition-colors ${
                        isActive
                          ? 'bg-white/[0.07] text-white'
                          : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive ? (
                          <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-blue-400" aria-hidden="true" />
                        ) : null}
                        <Icon
                          size={16}
                          className={isActive ? 'text-blue-300' : 'text-slate-500 group-hover:text-slate-300'}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.label}</span>
                      </>
                    )}
                  </NavLink>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/[0.06] p-3">
        <div className="rounded-control border border-white/[0.07] bg-white/[0.03] p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
              <Database size={12} aria-hidden="true" className="text-slate-400" />
              Data & model
            </p>
            <span className="flex items-center gap-1 text-[10px] font-medium text-emerald-400">
              <span className="status-dot bg-emerald-400" />
              Connected
            </span>
          </div>
          <dl className="mt-2.5 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">Observations</dt>
              <dd className="font-medium tabular-nums text-slate-300">
                {info?.dataset ? info.dataset.rows.toLocaleString('en-IN') : '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">Sensors</dt>
              <dd className="font-medium tabular-nums text-slate-300">
                {info?.dataset?.locations ?? '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-slate-500">Regressor</dt>
              <dd className="max-w-[8.5rem] truncate font-medium text-slate-300">
                {info?.model?.algorithm ?? 'HistGradientBoosting'}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </aside>
  )
}
