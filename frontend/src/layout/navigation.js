import {
  BookOpen,
  BrainCircuit,
  Database,
  LayoutDashboard,
  LineChart,
  Map,
  Table2,
  Video,
} from 'lucide-react'

export const NAV_GROUPS = [
  {
    label: 'Operations',
    items: [
      {
        to: '/',
        end: true,
        label: 'Overview',
        title: 'Traffic Dashboard',
        subtitle: 'Network state, peak periods, congestion exposure and recent windows.',
        icon: LayoutDashboard,
      },
      {
        to: '/map',
        label: 'Network Map',
        title: 'Network Map',
        subtitle: 'Latest observed congestion across the 36 sensor locations.',
        icon: Map,
      },
      {
        to: '/analytics',
        label: 'Analytics',
        title: 'Traffic Analytics',
        subtitle: 'Sequence, hourly and location patterns in the SADG dataset.',
        icon: LineChart,
      },
      {
        to: '/prediction',
        label: 'Prediction',
        title: 'Congestion Prediction',
        subtitle: 'Score a real dataset window with the trained model.',
        icon: BrainCircuit,
      },
    ],
  },
  {
    label: 'Evidence',
    items: [
      {
        to: '/history',
        label: 'Records',
        title: 'Historical Traffic Data',
        subtitle: 'Search, filter and inspect every observation.',
        icon: Table2,
      },
      {
        to: '/dataset',
        label: 'Dataset',
        title: 'Dataset Explorer',
        subtitle: 'Coverage, feature dictionary, thresholds and adjacency.',
        icon: Database,
      },
    ],
  },
  {
    label: 'Platform',
    items: [
      {
        to: '/video',
        label: 'Video Analysis',
        title: 'Video Analysis',
        subtitle: 'Vehicle detection, tracking, line counts and signal advisories.',
        icon: Video,
      },
      {
        to: '/model',
        label: 'Model',
        title: 'Model & Methodology',
        subtitle: 'Verified metrics, validation method and system pipeline.',
        icon: BookOpen,
      },
    ],
  },
]

export const NAV_ITEMS = NAV_GROUPS.flatMap((group) =>
  group.items.map((item) => ({ ...item, group: group.label }))
)
