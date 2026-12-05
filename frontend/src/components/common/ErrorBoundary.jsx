import { Component } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import Button from './Button'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Dashboard render error:', error, info)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-[60vh] items-center justify-center px-4">
          <div className="card max-w-md p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
              <AlertTriangle size={24} aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              The dashboard hit an unexpected rendering error. Reload the page to continue with the
              simulated dataset.
            </p>
            <Button className="mt-5" onClick={() => window.location.reload()}>
              <RefreshCw size={16} aria-hidden="true" />
              Reload dashboard
            </Button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
