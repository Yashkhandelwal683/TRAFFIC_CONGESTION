export const CONGESTION_ORDER = ['low', 'moderate', 'high', 'severe']

export const CONGESTION_META = {
  low: {
    label: 'Low',
    hex: '#10b981',
    dot: 'bg-emerald-500',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
    description: 'Lightest quarter-hour windows in the dataset (below the P25 cut of train targets).',
  },
  moderate: {
    label: 'Moderate',
    hex: '#f59e0b',
    dot: 'bg-amber-500',
    badge: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
    description: 'Between the P25 and P60 cut points of the train partition targets.',
  },
  high: {
    label: 'High',
    hex: '#f97316',
    dot: 'bg-orange-500',
    badge: 'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-300',
    description: 'Between the P60 and P85 cut points of the train partition targets.',
  },
  severe: {
    label: 'Severe',
    hex: '#ef4444',
    dot: 'bg-rose-500',
    badge: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300',
    description: 'At or above the P85 cut point of the train partition targets.',
  },
}

export const SPLIT_OPTIONS = [
  { value: 'all', label: 'All rows (train + test)' },
  { value: 'train', label: 'Train partition' },
  { value: 'test', label: 'Test partition' },
]
