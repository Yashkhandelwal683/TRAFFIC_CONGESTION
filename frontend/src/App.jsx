import { lazy } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { Compass } from 'lucide-react'

import { ThemeProvider } from './context/ThemeContext'
import ErrorBoundary from './components/common/ErrorBoundary'
import AppLayout from './layout/AppLayout'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const TrafficAnalytics = lazy(() => import('./pages/TrafficAnalytics'))
const TrafficMap = lazy(() => import('./pages/TrafficMap'))
const VideoAnalysis = lazy(() => import('./pages/VideoAnalysis'))
const CongestionPrediction = lazy(() => import('./pages/CongestionPrediction'))
const HistoricalData = lazy(() => import('./pages/HistoricalData'))
const DatasetOverview = lazy(() => import('./pages/DatasetOverview'))
const ModelInfo = lazy(() => import('./pages/ModelInfo'))

function NotFound() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="card max-w-md p-8 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-control border border-line bg-elevated text-muted">
          <Compass size={20} aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-lg font-semibold text-ink">Page not found</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          That route does not exist. Return to the command center to continue.
        </p>
        <Link to="/" className="btn-primary mt-5">
          Back to overview
        </Link>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <ErrorBoundary>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="analytics" element={<TrafficAnalytics />} />
              <Route path="map" element={<TrafficMap />} />
              <Route path="video" element={<VideoAnalysis />} />
              <Route path="prediction" element={<CongestionPrediction />} />
              <Route path="history" element={<HistoricalData />} />
              <Route path="dataset" element={<DatasetOverview />} />
              <Route path="model" element={<ModelInfo />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </ErrorBoundary>
      </BrowserRouter>
    </ThemeProvider>
  )
}
