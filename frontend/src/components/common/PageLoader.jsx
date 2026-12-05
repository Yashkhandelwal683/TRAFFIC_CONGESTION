import { Loader2 } from 'lucide-react'

export default function PageLoader({ label = 'Loading page…' }) {
  return (
    <div
      className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sm text-muted"
      role="status"
      aria-live="polite"
    >
      <Loader2 size={22} className="animate-spin text-accent" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}
