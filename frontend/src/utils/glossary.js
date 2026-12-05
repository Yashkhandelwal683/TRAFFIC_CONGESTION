export const GLOSSARY = {
  'traffic index': {
    title: 'Traffic index',
    body: "A dimensionless 0–1 value describing how busy a sensor window is. It comes normalized from the source export — it is NOT a vehicle count (no vehicles/hour unit exists in this dataset).",
  },
  'sequence window': {
    title: 'Sequence window',
    body: 'One observation window = one 15-minute interval at one sensor location. Windows are numbered by sequence position (sample_index); positions restart per location.',
  },
  'one-hot': {
    title: 'One-hot encoding',
    body: 'A coding style where mutually exclusive categories get their own column: exactly one of the columns carries 1 and the rest 0. The dataset stores hour-of-day this way (24 columns per hour).',
  },
  lag: {
    title: 'Lag feature',
    body: 'Historical readings fed to the model as extra context. feature_9 is the most recent reading (15 minutes before the predicted window); feature_0 is the oldest used (150 minutes back).',
  },
  'P85 quantile': {
    title: 'P85 quantile',
    body: 'The value below which 85% of the training-partition traffic indices fall. Windows at or above this cut are labeled "severe". Cuts are learned from train rows only to avoid leaking test information.',
  },
  'train/test split': {
    title: 'Train / test split',
    body: 'Two disjoint time blocks of the same reporting format. The model learns from the train block; test rows are untouched during training and are used only to report final performance.',
  },
  'R²': {
    title: 'R² (coefficient of determination)',
    body: 'Fraction (0–1) of target variance explained by the model on the test partition. 1.0 = perfect predictions; 0 = no better than predicting the mean; negative = worse than that mean.',
  },
  MAE: {
    title: 'MAE (mean absolute error)',
    body: 'Average of |predicted − actual| over the test rows, in the same unit as the target (traffic index 0–1). Smaller is better; it treats all windows equally.',
  },
  RMSE: {
    title: 'RMSE (root mean squared error)',
    body: 'Square root of the mean squared prediction error, in traffic-index units. Larger errors are penalized more heavily than in MAE, so RMSE ≥ MAE.',
  },
  'adjacency matrix': {
    title: 'Adjacency matrix',
    body: 'A 36×36 table where cell (i, j) = 1 when sensor locations i and j are directly connected road nodes, else 0. In this app it is loaded and displayed for exploration only — the trained regressor never reads it.',
  },
  SADG: {
    title: 'SADG dataset',
    body: 'Sensor Attached Dynamic Graph traffic dataset (Zhao, Gkountouna, Pfoser; ACM TSAS 5(3), 2019). 36 sensors, 15-minute cadence, 48 derived features per window.',
  },
  'HistGradientBoosting': {
    title: 'HistGradientBoosting',
    body: "Scikit-learn's histogram-based gradient-boosted decision trees: hundreds of shallow trees are fit sequentially, each correcting the residual errors of the previous sum.",
  },
  '15-minute cadence': {
    title: '15-minute cadence',
    body: 'Every observation covers a quarter-hour window. 96 windows cover a full day per sensor.',
  },
  validation: {
    title: 'Validation performance',
    body: 'Metrics computed on the last 10% of the training block (held-out in chronological order) while choosing the algorithm. Good for comparing candidates; final reported numbers come from the test block.',
  },
}

export function glossaryList() {
  return Object.entries(GLOSSARY).map(([key, value]) => ({ key, ...value }))
}
