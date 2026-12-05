# Network Map Page — Poori Project Walkthrough (Hindi/Hinglish)

Ye guide sirf isi repo (`traffic_congestion`) ke actual source code par based hai. Yahan koi textbook theory, koi imaginary API, koi generic library explanation nahi hai. Har baat maine is project ki files, functions, routes, dataset aur model artifacts se match karke likhi hai.

Ek chhoti si shuruat mein clarity:

- Sidebar mein page ka naam **Network Map** hai.
- Page ke andar `<h1>` ka actual text **“Sensor network map”** hai.
- Ye koi geographic/GPS map nahi hai. Dataset mein GPS coordinates nahi hain. Screen par jo 6×6 grid hai, wo **schematic** hai — matlab tiles sensor identity (L0 se L35) dikhate hain, road/network ki actual jagah nahi.
- Is page ko sirf do API calls chalaati hain:
  - `GET /api/ml/summary?split=...`
  - `GET /api/ml/analytics?split=...&location_id=...`
- Is page se koi `/api/ml/predict` call nahi hota. Model ka actual prediction doosre page (Prediction) par hota hai. Network Map ko model se sirf **train-quantile cut points** indirectly milte hain, jo congestion level/color decide karte hain.

---

## 1. Network Map page ka purpose aur project mein iska role

### Screen par kya dikh raha hai?

Jab hum browser mein `/map` open karte hain to upar header mein breadcrumb dikhta hai:

`TrafficIQ › Operations › Network Map`

Sidebar mein **Network Map** active hota hai. Main content mein sabse upar **Sensor network map** heading, uske neeche description, phir filters, 4 KPI cards, 36-tile grid, selected location panel aur charts dikhte hain.

### Iska mere project mein kya kaam hai?

Is page ka kaam hai: **selected partition (train/test/all) ke historical SADG dataset ko 36 sensor locations ke hisaab se summary aur selected location ke sequence ke roop mein dikhana**.

Ye page live monitoring page nahi hai. “Sensors reporting” ka matlab yahan live heartbeat nahi hai; iska matlab hai — selected partition mein kitne `location_id` ke liye kam se kam ek observed row hai. AppLayout ke footer mein khud likha hai:

> `Dataset-backed · no live GPS, camera feed or signal control connected`

### Ye kis actual file se kaam kar raha hai?

Route `App.jsx` mein defined hai:

```jsx
// frontend/src/App.jsx:11,46
const TrafficMap = lazy(() => import('./pages/TrafficMap'))

<Route path="map" element={<TrafficMap />} />
```

Poori page logic ek hi file mein hai:

`frontend/src/pages/TrafficMap.jsx`

Uske andar state aur do API hooks yahan hain:

```jsx
// frontend/src/pages/TrafficMap.jsx:32-42
export default function TrafficMap() {
  const [split, setSplit] = useState('test')
  const [locationId, setLocationId] = useState(0)

  const summaryState = useApi(() => getMlSummary(split), [split])
  const analyticsState = useApi(() => getMlAnalytics({ split, locationId }), [split, locationId])

  const retry = () => {
    summaryState.refetch()
    analyticsState.refetch()
  }
```

### Is code ka matlab kya hai?

- `split` ki default value `'test'` hai. Isliye page khulte hi Test partition dikhta hai.
- `locationId` ki default value `0` hai. Isliye selected location `Location 0` hoti hai.
- `summaryState` sirf `split` par depend karta hai. MATLAB jab partition badlega, summary dobara fetch hogi.
- `analyticsState` `split` aur `locationId` dono par depend karta hai. MATLAB location ya partition badlega, analytics dobara fetch hogi.
- `retry()` sirf tab dikhta hai jab dono API fail ho. Ye dono hooks ko dobara call karata hai.

### Data kahan se aa raha hai?

Frontend API layer `frontend/src/api/mlApi.js` hai:

```js
// frontend/src/api/mlApi.js:48-57
export const getMlSummary = (split) =>
  request(`/api/ml/summary?split=${encodeURIComponent(split)}`)

export const getMlAnalytics = ({ split, locationId } = {}) => {
  const params = new URLSearchParams({ split })
  if (locationId !== null && locationId !== undefined && locationId !== 'all') {
    params.set('location_id', String(locationId))
  }
  return request(`/api/ml/analytics?${params.toString()}`)
}
```

Development mein `/api` requests Vite proxy se backend par jaati hain:

```js
// frontend/vite.config.js:17-28
server: {
  port: 5173,
  proxy: {
    '/api': {
      target: 'http://localhost:8000',
      changeOrigin: true
    },
```

Backend router `backend/app/api/ml_router.py` mein hai:

```py
# backend/app/api/ml_router.py:34-44
@router.get("/summary")
def get_summary(split: str = Query(default="test", pattern="^(all|train|test)$")):
    return ml_state.summary(split)


@router.get("/analytics")
def get_analytics(
    split: str = Query(default="test", pattern="^(all|train|test)$"),
    location_id: int | None = Query(default=None, ge=0, le=35),
):
    return ml_state.analytics(split, location_id)
```

### Output screen par kaise dikhta hai?

`useApi` data, loading, error aur refetch handle karta hai. Jab tak dono responses nahi milte, `MapSkeleton()` dikhta hai — 4 KPI placeholders aur 36 square placeholders:

```jsx
// frontend/src/pages/TrafficMap.jsx:88-98
{summaryState.loading || analyticsState.loading || !summary || !analytics ? (
  <MapSkeleton />
) : (
  <MapBody
    summary={summary}
    analytics={analytics}
    split={split}
    locationId={locationId}
    setLocationId={setLocationId}
  />
)}
```

Dono responses milne ke baad `MapBody()` actual screen banata hai.

### Real / hardcoded / mock

- **Real:** saare numbers dataset se aate hain (`traffic_dataset_readable.csv`).
- **Hardcoded:** 36 sensor count, default `test`, default `Location 0`, colors, labels, headings.
- **Mock:** actively koi mock data nahi hai. `frontend/src/data/mockTrafficData.js` file exist karti hai lekin `TrafficMap.jsx` usse import nahi karta.

---

## 2. Sidebar ke options aur actual project mein unke implemented pages/functions

### Screen par kya dikh raha hai?

Left sidebar (desktop par fixed `17rem` wide) mein teen groups dikhte hain:

1. **Operations**
2. **Evidence**
3. **Platform**

Upar `TrafficIQ / Network intelligence`, neeche `Dataset operations` aur `SADG` badge, aur sabse neeche `Data & model` footer panel.

### Ye kis file se aa raha hai?

Saare options `frontend/src/layout/navigation.js` mein defined hain:

```js
// frontend/src/layout/navigation.js:12-30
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
```

`Sidebar.jsx` in groups ko loop karke `NavLink` banata hai:

```jsx
// frontend/src/layout/Sidebar.jsx:55-90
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
```

`/map` open hone par **Network Map** wala `NavLink` active hota hai — usse white background, blue left bar aur blue icon milta hai.

### Actual options aur unke implemented pages

| Group | Sidebar label | Route | Actual component | Page file | Project mein kaam |
|---|---|---|---|---|---|
| Operations | Overview | `/` | `Dashboard` | `frontend/src/pages/Dashboard.jsx` | Network state, peak periods, congestion exposure, recent windows dikhanewala page. Ye bhi `getMlSummary`, `getMlAnalytics`, `getMlInfo` use karta hai. |
| Operations | Network Map | `/map` | `TrafficMap` | `frontend/src/pages/TrafficMap.jsx` | 36 locations ka latest status, selected location trend aur partition summary. |
| Operations | Analytics | `/analytics` | `TrafficAnalytics` | `frontend/src/pages/TrafficAnalytics.jsx` | Sequence/hourly/location patterns. Ye `getMlAnalytics` aur `getMlSummary` use karta hai. |
| Operations | Prediction | `/prediction` | `CongestionPrediction` | `frontend/src/pages/CongestionPrediction.jsx` | Real dataset window ko trained model se score karta hai; yahan `predictFromSample`, `getMlSamples`, `getMlModelInfo`, `getMlInfo` aate hain. |
| Evidence | Records | `/history` | `HistoricalData` | `frontend/src/pages/HistoricalData.jsx` | Har observation ko search/filter karke inspect karta hai; `getMlHistory` aur `getMlInfo` use hota hai. |
| Evidence | Dataset | `/dataset` | `DatasetOverview` | `frontend/src/pages/DatasetOverview.jsx` | Coverage, feature dictionary, thresholds, adjacency; `getMlInfo` se data aata hai. |
| Platform | Video Analysis | `/video` | `VideoAnalysis` | `frontend/src/pages/VideoAnalysis.jsx` | Vehicle detection/tracking/line counts/signal advisories wala alag subsystem. |
| Platform | Model | `/model` | `ModelInfo` | `frontend/src/pages/ModelInfo.jsx` | Verified metrics, validation method, system pipeline; `getMlInfo` se model metadata dikhta hai. |

Saare 8 options actually implemented hain. Koi `Coming soon`, disabled nav item ya placeholder route nahi hai. Sirf unknown URL ke liye `NotFound` page hai:

```jsx
// frontend/src/App.jsx:52
<Route path="*" element={<NotFound />} />
```

### Header breadcrumb bhi isi navigation se aata hai

```jsx
// frontend/src/layout/Header.jsx:11-17
const current =
  NAV_ITEMS.find((item) => (item.end ? pathname === '/' : pathname.startsWith(item.to))) ??
  NAV_ITEMS[0]

useEffect(() => {
  document.title = `${current.title} · TrafficIQ`
}, [current.title])
```

MATLAB `/map` par `current.title = 'Network Map'` milta hai aur browser tab ka title `Network Map · TrafficIQ` ho jata hai.

### Real / hardcoded / mock

- **Real:** route-component mapping, active state, header breadcrumb — sab actual code se chalte hain.
- **Hardcoded:** group labels, item labels, icons, subtitles, `to` paths.
- **Mock:** nahi.

---

## 3. Sensor Network Map heading

### Screen par kya dikh raha hai?

Page ke upar ye dikhta hai:

- Eyebrow: `Network operations`
- H1: `Sensor network map`
- Description: `Schematic 6×6 view of the 36 SADG sensor locations. The dataset has no GPS coordinates, so tiles represent sensor identity, not geographic position.`
- Right side pill: `Schematic layout` (MapPin icon ke saath)

### Ye kis file se kaam kar raha hai?

`MapHeader()` function `frontend/src/pages/TrafficMap.jsx` mein hai:

```jsx
// frontend/src/pages/TrafficMap.jsx:103-117
function MapHeader() {
  return (
    <PageHeader
      eyebrow="Network operations"
      title="Sensor network map"
      description="Schematic 6×6 view of the 36 SADG sensor locations. The dataset has no GPS coordinates, so tiles represent sensor identity, not geographic position."
      actions={
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-medium text-muted">
          <MapPin size={12} aria-hidden="true" />
          Schematic layout
        </span>
      }
    />
  )
}
```

`PageHeader` sirf in props ko layout mein rakhta hai:

```jsx
// frontend/src/components/common/PageHeader.jsx:14-18
{eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
<h1 className="page-title mt-1.5 text-balance">{title}</h1>
{description ? (
  <p className="mt-2 text-sm leading-6 text-muted">{description}</p>
) : null}
```

### Iska project mein kaam kya hai?

Ye header user ko pehle hi bata deta hai ki jo aage grid dikhega wo **actual GPS map nahi** hai. Dataset mein coordinates nahi hain, isliye tile `L7` ka matlab hai `location_id = 7`, kisi road ki jagah nahi.

### Data kahan se aa raha hai?

Is heading mein koi API data nahi aata. Pure static text hai.

### Output screen par kaise dikhta hai?

`TrafficMap()` sabse pehle `<MapHeader />` render karta hai (line 69). Error case mein bhi header dikhta hai, sirf neeche content `Notice` ho jata hai (lines 44-62).

### Real / hardcoded / mock

- **Real:** sirf itna real hai ki description actual dataset ki limitation (no GPS) batati hai.
- **Hardcoded:** eyebrow, title, description, badge — sab static strings.
- **Mock:** nahi.

---

## 4. View, Test Partition, Location selector aur Reset controls

### Screen par kya dikh raha hai?

Heading ke neeche ek compact filter card hai:

- `View` label (chhote screens par hidden)
- Partition dropdown: `All partitions`, `Train partition`, `Test partition`
- Location dropdown: `Location 0` se `Location 35`
- `Reset` button
- Right side count: `<number> observations in partition`

Default selection: **Test partition** aur **Location 0**.

### Ye kis file se kaam kar raha hai?

Controls `FilterBar` component se aate hain, lekin props `TrafficMap.jsx` bhejta hai:

```jsx
// frontend/src/pages/TrafficMap.jsx:71-86
<FilterBar
  idPrefix="map-split"
  split={split}
  onSplitChange={setSplit}
  locations={LOCATION_LIST}
  locationId={locationId}
  onLocationChange={setLocationId}
  showLocation
  includeAllLocations={false}
  onReset={() => {
    setSplit('test')
    setLocationId(0)
  }}
  resultCount={summary?.rows ?? null}
  resultUnit="observations in partition"
/>
```

`LOCATION_LIST` khud yahin hardcoded bana hai:

```js
// frontend/src/pages/TrafficMap.jsx:19-22
const LOCATION_LIST = Array.from({ length: 36 }, (_, id) => ({
  id,
  label: `Location ${id}`,
}))
```

`FilterBar.jsx` mein actual dropdowns:

```jsx
// frontend/src/components/dashboard/FilterBar.jsx:22-39
<span className="hidden items-center gap-1.5 pl-1 pr-1 text-xs font-semibold text-muted sm:flex">
  <SlidersHorizontal size={13} aria-hidden="true" />
  View
</span>

<select
  id={`${idPrefix}-split`}
  className="input !h-9 w-auto min-w-[9.5rem] !py-0 text-xs font-medium"
  value={split}
  onChange={(event) => onSplitChange(event.target.value)}
>
  <option value="all">All partitions</option>
  <option value="train">Train partition</option>
  <option value="test">Test partition</option>
</select>
```

```jsx
// frontend/src/components/dashboard/FilterBar.jsx:46-60
<select
  id={`${idPrefix}-location`}
  className="input !h-9 w-auto min-w-[9.5rem] !py-0 text-xs font-medium"
  value={locationId ?? 'all'}
  onChange={(event) =>
    onLocationChange(event.target.value === 'all' ? 'all' : Number(event.target.value))
  }
>
  {includeAllLocations ? <option value="all">All sensor locations</option> : null}
  {(locations ?? []).map((location) => (
    <option key={location.id} value={location.id}>
      {location.label}
    </option>
  ))}
</select>
```

```jsx
// frontend/src/components/dashboard/FilterBar.jsx:64-68
{onReset ? (
  <Button variant="ghost" onClick={onReset} className="!h-9 !px-2.5 text-xs">
    <RotateCcw size={13} aria-hidden="true" />
    Reset
  </Button>
) : null}
```

### Code ka actual behavior

1. **View dropdown** change hote hi `onSplitChange(event.target.value)` chalata hai. `TrafficMap` mein ye `setSplit` hai.
2. `split` badhte hi `useApi(() => getMlSummary(split), [split])` dobara chalata hai.
3. `useApi(() => getMlAnalytics({ split, locationId }), [split, locationId])` bhi dobara chalata hai.
4. **Location dropdown** change hote hi string ko `Number(...)` mein badal kar `setLocationId` chalata hai.
5. `locationId` badhne par sirf analytics dobara fetch hoti hai; summary nahi, kyunki summary ki dependency sirf `[split]` hai.
6. `includeAllLocations={false}` ki wajah se `All sensor locations` option is page par **nahi** dikhta. (`FilterBar` mein option ka code hai, lekin yahan prop false hone se render nahi hota.)
7. **Reset** exact initial state par laata hai: `split = 'test'`, `locationId = 0`.
8. Right side count `summary.rows` hai, `toLocaleString('en-IN')` se format hota hai. MATLAB 30240 dikhega to `30,240` dikhega.

### Data kahan se aa raha hai aur screen par kaise dikhta hai?

- `split` aur `locationId` local state hain — server se nahi aate.
- Count `summary.rows` backend `summary()` se aata hai:

```py
# backend/app/services/ml_state.py:294-297
return {
    "split": split,
    "rows": int(len(frame)),
    "locations": int(frame["location_id"].nunique()),
```

MATLAB `split='test'` hai to backend `df[df["split"] == "test"]` karke rows ginta hai (line 279), aur wo count filter card mein dikhta hai.

### Real / hardcoded / mock

- **Real:** right side count (`summary.rows`) dataset-derived hai.
- **Hardcoded:** dropdown options, 36 locations, default values, Reset target, `observations in partition` text.
- **Mock:** nahi.

---

## 5. Sensors Reporting block

### Screen par kya dikh raha hai?

Pehla KPI card:

- Label: `Sensors reporting`
- Value: ex. `36/36`
- Hint: `Latest observed window per sensor · test partition.`
- Icon: `MapPin`, blue tone

### Ye kis file se kaam kar raha hai?

`MapBody()` mein ye calculation aur card hai:

```jsx
// frontend/src/pages/TrafficMap.jsx:120-124
const statusMap = new Map(
  (summary.location_status ?? []).map((entry) => [entry.location_id, entry])
)
const selectedStatus = statusMap.get(locationId)
const statuses = summary.location_status ?? []
```

```jsx
// frontend/src/pages/TrafficMap.jsx:142-149
<StatCard
  label="Sensors reporting"
  value={`${statuses.length}/${summary.locations ?? 36}`}
  hint={`Latest observed window per sensor · ${splitLabel}.`}
  icon={MapPin}
  tone="blue"
/>
```

`StatCard` sirf label/value/hint/icon ko card mein dikhalta hai:

```jsx
// frontend/src/components/dashboard/StatCard.jsx:23,32-33
<p className="eyebrow pt-1">{label}</p>
<div className="metric-value mt-3 text-[1.75rem] leading-none">{value}</div>
{hint ? <p className="mt-2 text-xs leading-5 text-muted">{hint}</p> : null}
```

### Data kahan se aa raha hai?

`summary.location_status` backend se aata hai. Backend `summary(split)` pehle partition filter karta hai, phir har location ki **latest** row nikalta hai:

```py
# backend/app/services/ml_state.py:270-273
def _latest_per_location(frame: pd.DataFrame) -> pd.DataFrame:
  frame = frame.sort_values("sample_index")
  idx = frame.groupby("location_id")["sample_index"].idxmax()
  return frame.loc[idx]
```

Phir `location_status` banata hai:

```py
# backend/app/services/ml_state.py:306-314
"location_status": [
    {
        "location_id": int(row["location_id"]),
        "latest_sample_index": int(row["sample_index"]),
        "latest_volume": round(float(row[TARGET]), 6),
        "latest_level": level_for_volume(float(row[TARGET]), CACHE["cuts"]),
    }
    for _, row in latest.sort_values("location_id").iterrows()
],
```

Denominator `summary.locations` backend mein `nunique()` se aata hai (line 297).

### Iska project mein kaam kya hai?

Ye batata hai ki selected partition mein kitni locations ka observation mila. **Important:** yahan “reporting” ka matlab live sensor heartbeat nahi hai. Koi polling, WebSocket ya real-time feed nahi hai. Bas dataset ki latest row per location hai.

### Output screen par kaise dikhta hai?

`statuses.length` = `location_status` list ki length.  
`summary.locations ?? 36` = backend ki location count, agar na mile to hardcoded fallback 36.  
Dono ko template string se `36/36` banakar `StatCard` dikhalta hai.

### Real / hardcoded / mock

- **Real:** numerator aur denominator dono dataset-derived hain.
- **Hardcoded:** fallback `36`, hint text.
- **Mock:** nahi.

---

## 6. Network Index block

### Screen par kya dikh raha hai?

Dosra KPI card:

- Label: `Network index`
- Value: ex. `0.317` (3 decimals)
- Hint: `Average normalized traffic index across the selected partition.`
- Icon: `Gauge`, emerald tone

### Ye kis file se kaam kar raha hai?

```jsx
// frontend/src/pages/TrafficMap.jsx:150-156
<StatCard
  label="Network index"
  value={formatIndex(summary.avg_volume, 3)}
  hint="Average normalized traffic index across the selected partition."
  icon={Gauge}
  tone="emerald"
/>
```

`formatIndex` `frontend/src/utils/analytics.js` mein hai:

```js
// frontend/src/utils/analytics.js:31-34
export function formatIndex(value, digits = 4) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return Number(value).toFixed(digits)
}
```

MATLAB `formatIndex(0.317234, 3)` → `"0.317"`.

### Data kahan se aa raha hai aur kaise process hota hai?

Backend `summary()` partition ke baad target column ka mean nikalta hai:

```py
# backend/app/services/ml_state.py:291,299
target = frame[TARGET]
...
"avg_volume": round(float(target.mean()), 6),
```

`TARGET` kya hai? `backend/ml/preprocessing.py:36` mein:

```py
TARGET = "traffic_volume"
```

Ye `traffic_volume` actual vehicle count nahi, source export ka normalized traffic index hai (0–1 scale). Isliye screen par “index” likha hai.

### Iska project mein kaam kya hai?

Ye poore selected partition ka ek single average number hai. Location selector is value ko change **nahi** karta, kyunki `summary` sirf `split` par depend karti hai. MATLAB aap Location 5 ya Location 20 chuno, Network index waisa hi rahega. Ye tabhi badlega jab aap partition badloge.

### Output screen par kaise dikhta hai?

Backend JSON me `avg_volume` → `formatIndex(..., 3)` → `StatCard` ki `value` → screen par 3-decimal number.

### Real / hardcoded / mock

- **Real:** dataset target mean se aata hai.
- **Hardcoded:** 3 decimal precision aur hint text.
- **Mock/model prediction:** nahi. Ye model prediction nahi hai, observed target ka average hai.

---

## 7. High-Risk Sites block

### Screen par kya dikh raha hai?

Teesra KPI card:

- Label: `High-Risk Sites`
- Value: ex. `9`
- Hint: `3 high · 6 severe in the latest window.`
- Icon: `AlertTriangle`, rose tone

### Ye kis file se kaam kar raha hai?

Frontend khud level counts banata hai:

```jsx
// frontend/src/pages/TrafficMap.jsx:126-137
const counts = statuses.reduce(
  (acc, entry) => {
    const level = entry.latest_level
    if (level in acc) acc[level] += 1
    return acc
  },
  { low: 0, moderate: 0, high: 0, severe: 0 }
)
const unknown = Math.max(0, (summary.locations ?? 36) - statuses.length)
const latestWindow = statuses.length
  ? Math.max(...statuses.map((entry) => entry.latest_sample_index ?? 0))
  : null
```

Card:

```jsx
// frontend/src/pages/TrafficMap.jsx:157-163
<StatCard
  label="High-risk sites"
  value={formatNumber(counts.high + counts.severe)}
  hint={`${counts.high} high · ${counts.severe} severe in the latest window.`}
  icon={AlertTriangle}
  tone="rose"
/>
```

### Data kahan se aa raha hai?

`entry.latest_level` backend se aata hai (`ml_state.py:311`). Backend use `level_for_volume` se banata hai:

```py
# backend/ml/preprocessing.py:87-94
def level_for_volume(volume: float, cuts: tuple[float, float, float]) -> str:
  if volume < cuts[0]:
    return "low"
  if volume < cuts[1]:
    return "moderate"
  if volume < cuts[2]:
    return "high"
  return "severe"
```

MATLAB aapko lag sake ki frontend threshold compare kar raha hai — nahi. Frontend sirf backend ne diya hua string (`low`/`moderate`/`high`/`severe`) ginta hai.

### Iska project mein kaam kya hai?

Ye card batata hai ki latest window mein kitni locations `high` ya `severe` category mein hain. “Latest window” ka matlab har location ki apni latest `sample_index` row hai, poore network ka ek hi timestamp nahi.

### Output screen par kaise dikhta hai?

`counts.high + counts.severe` → `formatNumber()` (Indian digit grouping) → card value. Hint mein dono counts alag-alag bhi dikte hain.

### Real / hardcoded / mock

- **Real:** counts `location_status[].latest_level` se aate hain, jo dataset-derived cuts se classify hue hain.
- **Hardcoded:** level keys (`low`, `moderate`, `high`, `severe`) aur hint text.
- **Mock:** nahi.

---

## 8. Latest Sequence block

### Screen par kya dikh raha hai?

Chautha KPI card:

- Label: `Latest sequence`
- Value: ex. `#840`
- Hint: ex. `840 observed windows for location 0.`
- Icon: `Layers`, slate tone

### Ye kis file se kaam kar raha hai?

```jsx
// frontend/src/pages/TrafficMap.jsx:164-170
<StatCard
  label="Latest sequence"
  value={latestWindow === null ? '—' : `#${formatNumber(latestWindow)}`}
  hint={`${formatNumber(analytics.rows)} observed windows for location ${locationId}.`}
  icon={Layers}
  tone="slate"
/>
```

`latestWindow` upar line 135-137 mein ban tha:

```jsx
const latestWindow = statuses.length
  ? Math.max(...statuses.map((entry) => entry.latest_sample_index ?? 0))
  : null
```

### Data dono API responses se aa raha hai

- Main value (`#...`) → `summary.location_status[].latest_sample_index` ka maximum.
- Hint number → `analytics.rows`.

Backend dono jagah se aata hai:

```py
# backend/app/services/ml_state.py:309
"latest_sample_index": int(row["sample_index"]),
```

```py
# backend/app/services/ml_state.py:376-378
"rows": int(len(frame)),
"trend": trend,
```

`analytics()` mein pehle location filter hota hai:

```py
# backend/app/services/ml_state.py:341-345
frame = df if split == "all" else df[df["split"] == split]
if location_id is not None:
    frame = frame[frame["location_id"] == location_id]
    if frame.empty:
        return {"split": split, "location_id": location_id, "rows": 0}
```

### Yahan ek subtle baat samjho

Is card ke **dobro alag scope** hain:

1. Bada number `#840` → poore partition ki sab locations ke latest `sample_index` ka max. Ye partition-wide hai.
2. Hint `840 observed windows for location 0` → sirf selected location ki row count. Ye location-specific hai.

Backend `summary()` mein `sequence_length` bhi hota hai (`max + 1`), lekin Network Map usse use **nahi** karta. Page directly max `latest_sample_index` dikhata hai.

### Output screen par kaise dikhta hai?

`latestWindow` null ho to `—`, warna `#` + `formatNumber(...)`. Hint `analytics.rows` se banti hai. Choose karo Location 1 to hint badlegi, lekin bada number same reh sakta hai kyunki wo summary se aata hai.

### Real / hardcoded / mock

- **Real:** dono numbers dataset-derived.
- **Hardcoded:** `#` prefix aur hint text.
- **Mock:** nahi.

---

## 9. Location Grid (L0 to L35)

### Screen par kya dikh raha hai?

Bada card:

- Title: `Location grid`
- Subtitle: `Tile colour = latest congestion class · click a location to inspect it`
- Right badge: `Latest window`
- 36 square tiles: `L0`, `L1`, … `L35`
- Har tile par:
  - upar chip label (`L{id}`)
  - beech me latest index (2 decimals), ya `—`
  - neeche chhota dot + class label (`Low`/`Moderate`/`High`/`Severe`), ya `No data`
- Selected tile ke around blue ring.
- Neeche legend: class counts, `No data` count (agar >0), aur `Schematic only · no GPS coordinates`.

Desktop par 6 columns, chhote screen par 4 columns.

### Ye kis file se kaam kar raha hai?

```jsx
// frontend/src/pages/TrafficMap.jsx:174-190
<Card className="p-5 xl:col-span-2">
  <CardHeader
    title="Location grid"
    subtitle="Tile colour = latest congestion class · click a location to inspect it"
    action={
      <span className="rounded-full border border-line px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
        Latest window
      </span>
    }
  />

  <div className="mt-5 grid grid-cols-4 gap-2 sm:grid-cols-6 sm:gap-2.5">
    {Array.from({ length: 36 }, (_, id) => {
      const status = statusMap.get(id)
      const level = status?.latest_level
      const meta = level ? CONGESTION_META[level] : null
      const isActive = id === locationId
```

Tile button:

```jsx
// frontend/src/pages/TrafficMap.jsx:192-205
<button
  key={id}
  type="button"
  onClick={() => setLocationId(id)}
  className={`group relative flex aspect-square flex-col justify-between rounded-control border p-2 text-left transition-all focus:outline-none focus:ring-2 focus:ring-accent ${
    TILE_TONES[level] ?? TILE_TONES.unknown
  } ${isActive ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface' : ''}`}
  aria-label={`Location ${id}${meta ? `, ${meta.label}` : ', no data'}`}
  aria-pressed={isActive}
>
  <span className="text-[10px] font-semibold text-muted">L{id}</span>
  <span className="min-w-0">
    <span className="block truncate text-sm font-semibold tabular-nums text-ink">
      {status?.latest_volume == null ? '—' : formatIndex(status.latest_volume, 2)}
    </span>
```

### Code ka matlab

- `Array.from({ length: 36 }, (_, id) => ...)` frontend mein **36 buttons banata hai**. Ye backend se nahi aate; IDs `0..35` hardcoded hain.
- `statusMap` `summary.location_status` se bana tha. Isliye tile `id = 7`, backend entry `location_id = 7` se match hota hai.
- `status?.latest_volume` tile ka number hai, `formatIndex(..., 2)` se 2 decimals.
- `status?.latest_level` color aur label decide karta hai (agla section).
- `isActive` true hota hai jab tile id selected `locationId` ke barabar ho. Usse blue ring milti hai.
- Click par `setLocationId(id)` chalata hai. Isse analytics API dobara fetch hoti hai; page navigate nahi hota, modal nahi khulta.
- `aria-pressed` accessibility ke liye selected state batata hai.

### Data kahan se aa raha hai?

Har tile ka data `summary.location_status` array se aata hai. Ye array backend `summary()` mein `_latest_per_location(frame)` se bana hai (dekho section 5). MATLAB kisi location ka partition mein koi row nahi to `statusMap.get(id)` undefined hoga aur tile `No data` dikhega.

### Grid layout kis actual data se nahi aata?

- Koi latitude/longitude nahi.
- Koi adjacency-based positioning nahi.
- `traffic_dataset_adjacency_readable.csv` backend `ensure_loaded()` mein edges ke liye zaroor parse hota hai (`ml_state.py:38,189-202,216`), lekin Network Map usse request ya draw nahi karta.
- Tile order simple numeric `0..35` hai.

### Output screen par kaise dikhta hai?

`summary.location_status` → `statusMap` → 36 buttons → each button me value + label + color. Grid ke neeche legend same `counts` object se banta hai:

```jsx
// frontend/src/pages/TrafficMap.jsx:221-237
{CONGESTION_ORDER.map((level) => (
  <span key={level} className="flex items-center gap-1.5 text-[11px] text-muted">
    <span className={`h-1.5 w-1.5 rounded-full ${CONGESTION_META[level].dot}`} aria-hidden="true" />
    {CONGESTION_META[level].label}
    <span className="font-semibold tabular-nums text-ink">{counts[level]}</span>
  </span>
))}
{unknown > 0 ? (
  <span className="flex items-center gap-1.5 text-[11px] text-muted">
    <span className="h-1.5 w-1.5 rounded-full bg-slate-300" aria-hidden="true" />
    No data
    <span className="font-semibold tabular-nums text-ink">{unknown}</span>
  </span>
) : null}
<span className="ml-auto text-[10px] text-muted">Schematic only · no GPS coordinates</span>
```

### Real / hardcoded / mock

- **Real:** tile values aur levels dataset se aate hain.
- **Hardcoded:** 36 tiles, `L{id}` labels, 4/6 columns, sizes, schematic note.
- **Mock:** nahi.

---

## 10. Grid ke colors aur congestion classifications

### Screen par kya dikh raha hai?

Tile background/border aur chhote dot se class batayi jaati hai:

| `latest_level` | Tile background/border class | Dot | Label |
|---|---|---|---|
| `low` | `bg-emerald-50`, `border-emerald-200` | `bg-emerald-500` | Low |
| `moderate` | `bg-amber-50`, `border-amber-200` | `bg-amber-500` | Moderate |
| `high` | `bg-orange-50`, `border-orange-200` | `bg-orange-500` | High |
| `severe` | `bg-rose-50`, `border-rose-200` | `bg-rose-500` | Severe |
| level missing | `bg-elevated`, `border-line` | legend me `bg-slate-300` | No data |

Dark-mode variants bhi unhi class strings mein maujood hain.

### Ye kis file se kaam kar raha hai?

Colors `TILE_TONES` mein hain:

```js
// frontend/src/pages/TrafficMap.jsx:24-30
const TILE_TONES = {
  low: 'border-emerald-200 bg-emerald-50 hover:border-emerald-300 dark:border-emerald-500/25 dark:bg-emerald-500/10',
  moderate: 'border-amber-200 bg-amber-50 hover:border-amber-300 dark:border-amber-500/25 dark:bg-amber-500/10',
  high: 'border-orange-200 bg-orange-50 hover:border-orange-300 dark:border-orange-500/25 dark:bg-orange-500/10',
  severe: 'border-rose-200 bg-rose-50 hover:border-rose-300 dark:border-rose-500/25 dark:bg-rose-500/10',
  unknown: 'border-line bg-elevated hover:border-line-strong',
}
```

Labels/dot/pie colors `CONGESTION_META` mein hain:

```js
// frontend/src/utils/constants.js:1-13
export const CONGESTION_ORDER = ['low', 'moderate', 'high', 'severe']

export const CONGESTION_META = {
  low: {
    label: 'Low',
    hex: '#10b981',
    dot: 'bg-emerald-500',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
```

Tile par color select is line se hota hai:

```jsx
// frontend/src/pages/TrafficMap.jsx:197
TILE_TONES[level] ?? TILE_TONES.unknown
```

MATLAB `level = undefined` ho to `unknown` color milta hai.

### Classification actually kahan hoti hai?

**Frontend classification nahi karta.** Backend `level_for_volume()` karta hai (section 7 ka code). Cuts kahan se aate hain?

`ml_state.ensure_loaded()` model metadata se cuts nikalta hai:

```py
# backend/app/services/ml_state.py:205-215
def ensure_loaded() -> None:
  if CACHE["loaded"]:
    return
  df = load_dataset(dataset_path())
  df["hour_of_day"] = _hour_of_day_series(df)

  pipeline, metadata = _load_model()
  cuts = tuple(metadata["cuts"]) if metadata else (0.25, 0.60, 0.85)
  df["congestion_level"] = [level_for_volume(float(v), cuts) for v in df[TARGET]]

  CACHE.update(df=df, pipeline=pipeline, metadata=metadata, cuts=cuts, loaded=True)
```

Actual stored cuts:

```json
// backend/ml/model/metadata.json:72-77
"threshold_source": "train-partition quantiles P25/P60/P85",
"cuts": [
  0.1265763661840261,
  0.3521718822979915,
  0.5226529659037833
],
```

Rule:

```py
# backend/ml/preprocessing.py:81-94
def train_quantiles(df_train: pd.DataFrame) -> tuple[float, float, float]:
  """Quantile cut points derived ONLY from the train partition (avoids test leakage)."""
  q = df_train[TARGET].quantile(list(Thresholds.cuts)).values
  return float(q[0]), float(q[1]), float(q[2])


def level_for_volume(volume: float, cuts: tuple[float, float, float]) -> str:
  if volume < cuts[0]:
    return "low"
  if volume < cuts[1]:
    return "moderate"
  if volume < cuts[2]:
    return "high"
  return "severe"
```

Is project ke actual cut values ke saath:

- `volume < 0.126576…` → `low`
- `0.126576… <= volume < 0.352171…` → `moderate`
- `0.352171… <= volume < 0.522652…` → `high`
- `volume >= 0.522652…` → `severe`

Agar metadata missing ho to fallback `(0.25, 0.60, 0.85)` use hota hai — ye bhi actual code hai, hypothetical nahi.

### Data flow short version

`traffic_volume` (dataset target) → `level_for_volume(volume, CACHE["cuts"])` → `latest_level` string → frontend `CONGESTION_META[level]` / `TILE_TONES[level]` → color + label.

### Real / hardcoded / mock

- **Real:** cut points training dataset ke train partition se nikal kar metadata.json mein save hue hain; classification backend mein hoti hai.
- **Hardcoded:** color class strings, labels, order, fallback cuts.
- **Mock:** nahi.

---

## 11. Selected Location panel

### Screen par kya dikh raha hai?

Grid ke right side ek card hai:

- Eyebrow: `Selected location`
- Heading: `Location {locationId}` (default `Location 0`)
- Subtitle: `test partition · latest window #...` ya `No observation in the test partition`
- Right side `CongestionBadge` (Low/Moderate/High/Severe)
- Neeche `Latest index` aur `Windows` boxes
- Aur neeche `Observed sequence` graph

Is section mein hum sirf header + badge dekhte hain; mini boxes aur graph agle sections mein hain.

### Ye kis file se kaam kar raha hai?

```jsx
// frontend/src/pages/TrafficMap.jsx:241-255
<Card className="p-5">
  <div className="flex items-start justify-between gap-3">
    <div className="min-w-0">
      <p className="eyebrow">Selected location</p>
      <h2 className="mt-1 text-lg font-semibold tracking-[-0.02em] text-ink">
        Location {locationId}
      </h2>
      <p className="mt-0.5 text-[11px] text-muted">
        {selectedStatus
          ? `${splitLabel} · latest window #${selectedStatus.latest_sample_index}`
          : `No observation in the ${splitLabel}`}
      </p>
    </div>
    {selectedStatus ? <CongestionBadge level={selectedStatus.latest_level} /> : null}
  </div>
```

`splitLabel` yahan bana hai:

```jsx
// frontend/src/pages/TrafficMap.jsx:138
const splitLabel = split === 'all' ? 'all partitions' : `${split} partition`
```

Badge component:

```jsx
// frontend/src/components/common/Badge.jsx:3-19
export function CongestionBadge({ level, className = '' }) {
  const meta = CONGESTION_META[level]
  if (!meta) {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        Unknown
      </span>
    )
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${meta.badge} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      {meta.label}
    </span>
  )
}
```

### Data kahan se aa raha hai?

- `locationId` local state se.
- `splitLabel` local `split` se.
- `selectedStatus` `summary.location_status` se bana `statusMap` se:

```jsx
// frontend/src/pages/TrafficMap.jsx:120-123
const statusMap = new Map(
  (summary.location_status ?? []).map((entry) => [entry.location_id, entry])
)
const selectedStatus = statusMap.get(locationId)
```

MATLAB aap grid tile click karein ya dropdown se location chunein, `locationId` badlega aur ye panel turant naye id ke `selectedStatus` ke saath render hoga. Badge summary se aata hai, isliye location change par badge ke liye extra API nahi chalta; graph/window count ke liye analytics chalti hai.

### Output screen par kaise dikhta hai?

Agar us partition mein selected location ka latest row mila:

`Location 7` + `test partition · latest window #839` + `High` badge.

Agar nahi mila:

`Location 7` + `No observation in the test partition` + badge nahi.

### Real / hardcoded / mock

- **Real:** `latest_sample_index` aur `latest_level` dataset-derived.
- **Hardcoded:** `Selected location` text, `Location {id}` format, badge colors.
- **Mock:** nahi.

---

## 12. Latest Index aur Windows

### Screen par kya dikh raha hai?

Selected Location card ke andar do chhote boxes side-by-side:

| Box | Value source |
|---|---|
| `Latest index` | selected location ki latest `traffic_volume` (3 decimals) |
| `Windows` | selected location ke liye `analytics.rows` |

### Ye kis file se kaam kar raha hai?

```jsx
// frontend/src/pages/TrafficMap.jsx:257-267
<div className="mt-4 grid grid-cols-2 gap-3">
  <div className="rounded-control border border-line bg-elevated/50 p-3">
    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Latest index</p>
    <p className="metric-value mt-1 text-xl">
      {selectedStatus ? formatIndex(selectedStatus.latest_volume, 3) : '—'}
    </p>
  </div>
  <div className="rounded-control border border-line bg-elevated/50 p-3">
    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">Windows</p>
    <p className="metric-value mt-1 text-xl">{formatNumber(analytics.rows)}</p>
  </div>
</div>
```

### Latest index — data kahan se aa raha hai?

`selectedStatus.latest_volume` → `summary.location_status[].latest_volume` → backend:

```py
# backend/app/services/ml_state.py:310
"latest_volume": round(float(row[TARGET]), 6),
```

MATLAB value 2 decimals grid me, yahan 3 decimals:

- Grid tile: `formatIndex(status.latest_volume, 2)`
- Selected panel: `formatIndex(selectedStatus.latest_volume, 3)`

### Windows — data kahan se aa raha hai?

`analytics.rows` → `getMlAnalytics({ split, locationId })` → `/api/ml/analytics?split=test&location_id=0` → backend:

```py
# backend/app/services/ml_state.py:341-345,377
frame = df if split == "all" else df[df["split"] == split]
if location_id is not None:
    frame = frame[frame["location_id"] == location_id]
    if frame.empty:
        return {"split": split, "location_id": location_id, "rows": 0}
...
"rows": int(len(frame)),
```

`formatNumber` Indian grouping se dikhalta hai:

```js
// frontend/src/utils/analytics.js:3-8
const numberFormatter = new Intl.NumberFormat('en-IN')

export function formatNumber(value, options = {}) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  const numeric = Number(value)
  return numberFormatter.format(numeric, options)
}
```

### Dono mein difference samjho

- **Latest index** = ek hi latest observed row ka normalized target value.
- **Windows** = us selected location ke selected partition mein kitni rows/observed windows hain.

MATLAB `analytics.rows = 840` ka matlab 840 observed windows hain, 840 minute ya 840 km nahi. Dataset 15-minute cadence ka hai (metadata line 90), lekin yahan UI sirf count dikhalta hai.

### Real / hardcoded / mock

- **Real:** dono values dataset-derived.
- **Hardcoded:** labels, decimal precision, `—` fallback.
- **Mock:** nahi.

---

## 13. Observed Sequence graph

### Screen par kya dikh raha hai?

Selected Location card ke neeche:

- Chhota heading: `Observed sequence`
- Right side text: `Average index`
- Area-style line chart
- X-axis ticks: `#0`, `#120`, … (`sequence_index`)
- Y-axis: 2-decimal index values
- Tooltip: `0.3170 index` jaise 4-decimal value
- Agar data nahi: `No data to display` + `No trend rows for this location.`

### Ye kis file se kaam kar raha hai?

Frontend graph call:

```jsx
// frontend/src/pages/TrafficMap.jsx:270-289
<div className="mt-4 border-t border-line pt-3">
  <div className="flex items-center justify-between gap-2">
    <p className="text-xs font-semibold text-ink">Observed sequence</p>
    <span className="text-[10px] text-muted">Average index</span>
  </div>
  {analytics.trend?.length ? (
    <div className="mt-1">
      <AreaTrendChart
        data={analytics.trend}
        xKey="sequence_index"
        yKey="avg_volume"
        name="Location index"
        tickFormatter={(value) => `#${Number(value)}`}
        height={158}
      />
    </div>
  ) : (
    <EmptyState className="mt-3 !min-h-[120px]" description="No trend rows for this location." />
  )}
</div>
```

`AreaTrendChart` component `frontend/src/components/charts/TrafficCharts.jsx` mein hai:

```jsx
// frontend/src/components/charts/TrafficCharts.jsx:31-39,43-66
export function AreaTrendChart({
  data,
  xKey = 'label',
  yKey = 'avgVolume',
  name = 'Average index',
  height = 288,
  tickFormatter,
  color = '#2563eb',
}) {
  ...
  <AreaChart data={data} margin={chartMargin}>
    <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
    <XAxis
      dataKey={xKey}
      {...axisProps}
      minTickGap={28}
      tickFormatter={tickFormatter}
      padding={{ left: 8, right: 8 }}
    />
    <YAxis {...axisProps} width={48} tickFormatter={(value) => formatIndexCompact(value)} />
    <Tooltip
      cursor={{ stroke: 'var(--chart-axis)', strokeOpacity: 0.25, strokeWidth: 1 }}
      content={<ChartTooltip formatter={indexTooltipFormatter} />}
    />
    <Area
      type="monotone"
      dataKey={yKey}
      name={name}
      stroke={color}
      strokeWidth={2}
      fill={color}
      fillOpacity={0.08}
      dot={false}
```

Tooltip formatter:

```js
// frontend/src/components/charts/TrafficCharts.jsx:27-29
function indexTooltipFormatter(value) {
  return `${formatIndex(value)} index`
}
```

`formatIndex()` default 4 decimals hai (analytics.js:31-34), isliye tooltip me 4 decimals aate hain. Y-axis `formatIndexCompact(value)` se 2 decimals (analytics.js:36-39).

### Data kahan se aa raha hai aur backend kya karta hai?

`analytics.trend` backend `analytics()` mein banta hai:

```py
# backend/app/services/ml_state.py:353-358
trend_frame = frame.groupby("sample_index")[TARGET].mean().reset_index()
trend_frame = trend_frame.iloc[_downsample_indices(len(trend_frame), 180)]
trend = [
    {"sequence_index": int(row["sample_index"]), "avg_volume": round(float(row[TARGET]), 6)}
    for _, row in trend_frame.iterrows()
]
```

Matlab:

1. Pehle selected partition + selected location ke rows filter hote hain.
2. Phir `sample_index` ke hisaab se group karke `traffic_volume` ka mean liya jata hai.
3. Har group ka output `{ sequence_index, avg_volume }` banta hai.
4. Agar groups 180 se zyada hain to downsample hota hai:

```py
# backend/app/services/ml_state.py:331-335
def _downsample_indices(n: int, max_points: int) -> np.ndarray:
  if n <= max_points:
    return np.arange(n)
  step = int(np.ceil(n / max_points))
  return np.unique(np.concatenate([np.arange(0, n, step), [n - 1]]))
```

MATLAB 1261 slots ho to step bana kar roughly ≤180 points bheje jate hain, last point bhi include hota hai. Isse JSON chhota rehta hai aur graph readable rehta hai.

### Ye model prediction nahi hai

Is graph ke points observed `traffic_volume` target se aate hain. Na yahan `pipeline.predict()` chalao hai, na `/api/ml/predict` call hai. Series ka naam `Location index` hai, color hardcoded `#2563eb`, height hardcoded `158`.

### Output screen par kaise dikhta hai?

`analytics.trend` array → `AreaTrendChart` → X `sequence_index` (`#` prefix ke saath), Y `avg_volume` → blue line + halka blue fill. Empty array ho to `EmptyState`.

### Real / hardcoded / mock

- **Real:** trend points dataset-derived.
- **Hardcoded:** chart color, height, stroke width, series name, `#` tick format, empty-state text.
- **Mock:** nahi.

---

## 14. Network Averages chart

### Screen par kya dikh raha hai?

Right column mein doosra card:

- Title: `Network averages`
- Subtitle: `Rows by congestion class across all locations`
- Doughnut/ring chart
- Center me total number + label `windows`
- Neeche legend: Low / Moderate / High / Severe + percentages

### Ye kis file se kaam kar raha hai?

```jsx
// frontend/src/pages/TrafficMap.jsx:292-300
<Card className="p-5">
  <CardHeader
    title="Network averages"
    subtitle="Rows by congestion class across all locations"
  />
  <div className="mt-2">
    <CongestionPieChart data={congestionDistributionData(summary.distribution)} height={176} />
  </div>
</Card>
```

`congestionDistributionData` backend ke `distribution` ko chart shape mein badalta hai:

```js
// frontend/src/utils/analytics.js:66-77
export function congestionDistributionData(distribution) {
  return CONGESTION_ORDER.map((level) => {
    const match = distribution?.find((item) => item.level === level)
    return {
      level,
      label: CONGESTION_META[level].label,
      color: CONGESTION_META[level].hex,
      value: match?.count ?? 0,
      percentage: match?.share ?? 0,
    }
  })
}
```

Chart component:

```jsx
// frontend/src/components/charts/TrafficCharts.jsx:120-157
export function CongestionPieChart({ data, height = 250 }) {
  const total = data.reduce((sum, item) => sum + item.value, 0)
  ...
  <Pie
    data={data}
    dataKey="value"
    nameKey="label"
    innerRadius="62%"
    outerRadius="86%"
    paddingAngle={2}
    stroke="none"
  >
    {data.map((entry) => (
      <Cell key={entry.level} fill={entry.color} />
    ))}
  </Pie>
  ...
  <span className="metric-value text-2xl">{formatNumber(total)}</span>
  <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
    windows
  </span>
```

Legend percentages:

```jsx
// frontend/src/components/charts/TrafficCharts.jsx:160-172
<ul className="mt-3 space-y-1.5">
  {data.map((item) => (
    <li key={item.level} className="flex items-center gap-2 text-xs">
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: item.color }}
        aria-hidden="true"
      />
      <span className="text-muted">{item.label}</span>
      <span className="ml-auto font-semibold tabular-nums text-ink">
        {total ? `${((item.value / total) * 100).toFixed(1)}%` : '0%'}
      </span>
    </li>
  ))}
</ul>
```

### Data kahan se aa raha hai?

`summary.distribution` backend se aata hai:

```py
# backend/app/services/ml_state.py:248-259
def _distribution(frame: pd.DataFrame) -> list[dict]:
  counts = frame["congestion_level"].value_counts()
  total = len(frame)
  return [
    {
      "level": level,
      "label": LEVEL_LABELS[level],
      "count": int(counts.get(level, 0)),
      "share": round(counts.get(level, 0) / total * 100.0, 2) if total else 0.0,
    }
    for level in LEVELS
  ]
```

Yahan `frame` poore selected partition ka hai — location filter nahi hai. Isliye:

- Partition badlo → chart badlega.
- Location selector badlo → chart **nahi** badlega.
- Chosen location ka badge/graph badlega, pie nahi.

### Tooltip vs legend percentage

- Tooltip backend `share` field use karta hai (`entry?.payload?.percentage`), jo backend ne round 2 decimal par bheja hota hai.
- Legend frontend me `value / total` se 1 decimal par dobara nikalta hai.
- Dono aam taur par same dikhte hain, lekin code alag-alag jagah se aata hai.

### Center label “windows” vs count

Center number `data.reduce(...)` se sum kiya gaya `count` hai, matlab observations/rows. UI usse `windows` label deta hai. Ye actual screen text hai, maine change nahi kiya.

### Output screen par kaise dikhta hai?

`summary.distribution` → `congestionDistributionData()` → `{level,label,color,value,percentage}` → `CongestionPieChart` → ring slices + legend + center total. Colors static `CONGESTION_META[level].hex` se aate hain (`#10b981`, `#f59e0b`, `#f97316`, `#ef4444`).

### Real / hardcoded / mock

- **Real:** counts aur shares dataset-derived aur backend-classified.
- **Hardcoded:** colors, ring radii, height `176`, labels, subtitle, center label `windows`.
- **Mock:** nahi.

---

## 15. Data & Model status

### Screen par kya dikh raha hai?

Yahan ek important correction hai: **Network Map page ke andar koi “Data & Model status” block nahi hai.** `TrafficMap.jsx` na `getMlInfo` import karta hai, na `/api/ml/info` call karta hai.

Jo aap screen par dekhte ho wo app shell ka hissa hai:

1. Sidebar footer me `Data & model` panel:
   - `Connected` (emerald dot)
   - `Observations`
   - `Sensors`
   - `Regressor`
2. Header me chhote pills:
   - `Data connected`
   - `SADG model`

### Ye kis file se kaam kar raha hai?

Sidebar khud info fetch karta hai:

```jsx
// frontend/src/layout/Sidebar.jsx:8-16
const [info, setInfo] = useState(null)

useEffect(() => {
  let active = true
  getMlInfo().then((data) => active && setInfo(data)).catch(() => {})
  return () => {
    active = false
  }
}, [])
```

Footer rendering:

```jsx
// frontend/src/layout/Sidebar.jsx:98-129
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
```

API helper:

```js
// frontend/src/api/mlApi.js:42-46
export const getMlInfo = async (force = false) => {
  if (!force && infoCache) return infoCache
  infoCache = await request('/api/ml/info')
  return infoCache
}
```

Route:

```py
# backend/app/api/ml_router.py:29-31
@router.get("/info")
def get_info():
    return ml_state.info()
```

Backend `info()` dataset block:

```py
# backend/app/services/ml_state.py:592-601
return {
    "dataset": {
        "file_name": path.name,
        "file_path": str(path),
        "sha256": sha256_file(path)[:16],
        "size_mb": round(path.stat().st_size / 1e6, 2),
        "rows": int(len(df)),
        "columns": int(len(df.columns)),
        "feature_columns": len(FEATURES),
        "locations": int(df["location_id"].nunique()),
```

Model block me algorithm metadata se aata hai:

```py
# backend/app/services/ml_state.py:560-566
"version": (metadata or {}).get("version"),
"algorithm": (metadata or {}).get("algorithm"),
"trained_at": (metadata or {}).get("trained_at"),
"target": (metadata or {}).get("target"),
"target_unit": (metadata or {}).get("target_unit"),
"runtime": (metadata or {}).get("runtime"),
"test_metrics": (metadata or {}).get("metrics", {}).get("test"),
```

Metadata me actual value:

```json
// backend/ml/model/metadata.json:4
"algorithm": "hist_gradient_boosting",
```

Header pills pure static hain:

```jsx
// frontend/src/layout/Header.jsx:39-48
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
```

### Iska project mein kaam kya hai?

Sidebar footer user ko dataset/model identity batata hai. **Lekin `Connected` aur header ke pills real health check nahi hain** — wo hardcoded strings hain. `getMlInfo()` fail ho to Sidebar error chupke se ignore karta hai (`.catch(() => {})`) aur fields `—` dikhte hain; phir bhi `Connected` likha rahega. Regressor field ke liye fallback text `HistGradientBoosting` bhi hardcoded hai; actual metadata string `hist_gradient_boosting` hai.

`getMlInfo` result module-level `infoCache` mein store hota hai, isliye baar-baar sidebar render hone par API repeat nahi hoti (jab tak `force=true` na ho).

### Output screen par kaise dikhta hai?

`/api/ml/info` response → `info` state → `info.dataset.rows`, `info.dataset.locations`, `info.model.algorithm` → footer values. MATLAB info na aaye to `—` ya fallback regressor name dikhta hai.

### Real / hardcoded / mock

- **Real:** Observations, Sensors, Regressor values `/api/ml/info` se aate hain.
- **Hardcoded:** `Connected`, `Data connected`, `SADG model`, fallback `HistGradientBoosting`.
- **Mock:** nahi.

---

## 16. Regressor: hist_gradient_boosting ka actual use in this project

### Screen par kya dikh raha hai?

Network Map page par algorithm ka naam kahin bade card me nahi dikhta. Sirf sidebar footer me `Regressor: hist_gradient_boosting` dikhta hai (jab `/api/ml/info` response aaye). Header ka `SADG model` pill static hai.

### Actual training code kahan hai?

`backend/ml/train_model.py`. Candidate models yahan banthye hain:

```py
# backend/ml/train_model.py:56-75
def build_candidates():
  seed = 42
  return {
    "ridge": Pipeline([
      ("imputer", SimpleImputer(strategy="median")),
      ("model", Ridge(alpha=1.0, random_state=seed)),
    ]),
    "random_forest": Pipeline([
      ("imputer", SimpleImputer(strategy="median")),
      ("model", RandomForestRegressor(
        n_estimators=300, max_depth=None, min_samples_leaf=2,
        random_state=seed, n_jobs=-1)),
    ]),
    "hist_gradient_boosting": Pipeline([
      ("imputer", SimpleImputer(strategy="median")),
      ("model", HistGradientBoostingRegressor(
        max_iter=400, learning_rate=0.06, max_leaf_nodes=31, l2_regularization=1.0,
        early_stopping=False, random_state=seed)),
    ]),
  }
```

MATLAB aap interview me bolein to exact parameters yahi batayein: `max_iter=400`, `learning_rate=0.06`, `max_leaf_nodes=31`, `l2_regularization=1.0`, `early_stopping=False`, `random_state=42`, aur imputer `strategy="median"`. Ye generic defaults nahi, is project ki actual config hai.

### Candidate kaise select hua?

```py
# backend/ml/train_model.py:100-118
candidates = build_candidates()
val_metrics: dict[str, dict] = {}
for name, pipeline in candidates.items():
  t = time.time()
  pipeline.fit(X_fit, y_fit)
  metrics = evaluate(pipeline, X_val, y_val)
  val_metrics[name] = metrics
  ...

best_name = min(val_metrics, key=lambda n: val_metrics[n]["rmse"])
...
final_pipeline = build_candidates()[best_name]
final_pipeline.fit(df_train[FEATURES], df_train[TARGET])
...
test_metrics = evaluate(final_pipeline, X_test, y_test)
```

MATLAB validation RMSE minimum `hist_gradient_boosting` ka tha. Metadata mein selected candidate aur metrics:

```json
// backend/ml/model/metadata.json:95-123
"selected_val": {
  "selected": "hist_gradient_boosting",
  "candidates": {
    ...
    "hist_gradient_boosting": {
      "mae": 0.021081,
      "rmse": 0.032367,
      "r2": 0.974687,
      "n": 4572
    }
  }
},
"test": {
  "mae": 0.024485,
  "rmse": 0.036135,
  "r2": 0.96877,
  "n": 30240
},
```

Artifacts save hote hain:

```py
# backend/ml/train_model.py:149-153
MODEL_DIR.mkdir(parents=True, exist_ok=True)
model_path = MODEL_DIR / "traffic_congestion_model.pkl"
joblib.dump(final_pipeline, model_path)
metadata_path = MODEL_DIR / "metadata.json"
metadata_path.write_text(json.dumps(metadata, indent=2))
```

Yani actual files:

- `backend/ml/model/traffic_congestion_model.pkl`
- `backend/ml/model/metadata.json`
- `backend/ml/model/training_report.json`

### Network Map ko model se kya milta hai?

Do baatein:

**1. Cut points (direct impact on map colors).**

Training ke time cuts nikalte hain:

```py
# backend/ml/train_model.py:125-126
cuts = train_quantiles(df_train)
print(f"congestion cuts (train quantiles): {tuple(round(c, 4) for c in cuts)}")
```

`train_quantiles` `preprocessing.py:81-84` mein hai aur train partition se P25/P60/P85 nikalta hai. Ye cuts `metadata.json` me save hote hain. Network Map par jab bhi koi API call aati hai, `ensure_loaded()` unhe load karke `level_for_volume` ko deti hai (`ml_state.py:211-213`). Isliye tile color indirectly isi training run se aate hain.

**2. Loaded pipeline (but not used by this page).**

`ensure_loaded()` pipeline bhi load karta hai:

```py
# backend/app/services/ml_state.py:179-186
def _load_model():
  model_path = MODEL_DIR / "traffic_congestion_model.pkl"
  metadata_path = MODEL_DIR / "metadata.json"
  if not (model_path.exists() and metadata_path.exists() and joblib is not None):
    return None, None
  pipeline = joblib.load(model_path)
  metadata = json.loads(metadata_path.read_text())
  return pipeline, metadata
```

Lekin `summary()` aur `analytics()` us pipeline se `predict()` nahi karte. Pipeline actual me yahan use hoti hai:

```py
# backend/app/services/ml_state.py:491-515
def predict(location_id: int, split: str, sample_index: int, overrides: dict[str, float]) -> dict:
  ensure_loaded()
  pipeline = CACHE["pipeline"]
  metadata = CACHE["metadata"]
  if pipeline is None or metadata is None:
    return {"error": "model_artifacts_missing"}
  ...
  X = row[list(FEATURES)].to_frame().T
  volume = float(pipeline.predict(X)[0])
```

Ye `ml_state.predict()` route se chalata hai:

```py
# backend/app/api/ml_router.py:80-92
@router.post("/predict")
def post_predict(body: PredictBody):
  ...
  ml_state.ensure_loaded()
  result = ml_state.predict(body.location_id, body.split, body.sample_index, body.overrides)
```

Aur frontend me ye call `predictFromSample()` karta hai (`mlApi.js:89-93`) — **Prediction page**, Network Map nahi.

### Kya Network Map model-generated values dikhalta hai?

Nahi. Network Map ke numbers observed dataset targets aur unke aggregates hain:

- `avg_volume` → observed target mean
- `latest_volume` → observed latest target
- `trend` → observed target ka mean per sample_index
- `distribution` → observed rows ko cuts se classify karke counts

Model ka asaan indirect contribution hai: classification cut points. Prediction output network map par kahin nahi dikhta.

### Real / hardcoded / mock

- **Real:** trained estimator, hyperparameters, selected candidate, metrics, artifact files — sab actual code/artifacts se.
- **Hardcoded:** sidebar fallback string `HistGradientBoosting`.
- **Mock:** nahi.

---

## 17. Dataset se screen tak ka actual data flow

Ab poori journey ek hi jagah dekhte hain. Ye diagram actual files/functions ka hai:

```text
traffic_dataset_readable.csv
  -> backend/ml/preprocessing.py :: load_dataset()
  -> backend/app/services/ml_state.py :: ensure_loaded() -> CACHE["df"], CACHE["cuts"]
  -> ml_state.summary(split)  +  ml_state.analytics(split, location_id)
  -> backend/app/api/ml_router.py :: /api/ml/summary , /api/ml/analytics
  -> frontend/src/api/mlApi.js :: getMlSummary(), getMlAnalytics()
  -> frontend/src/hooks/useApi.js :: data state
  -> frontend/src/pages/TrafficMap.jsx :: MapBody()
  -> KPI cards, L0-L35 grid, selected panel, charts
```

### Step 1 — Dataset file

Actual dataset:

`traffic_dataset_readable.csv`

Metadata ke hisaab se (`backend/ml/model/metadata.json:78-90`):

- `rows: 75636`
- `columns: 52`
- `locations: 36`
- `train_rows: 45396`
- `test_rows: 30240`
- `missing_cells: 0`
- `duplicate_rows: 0`
- `size_mb: 23.39`
- cadence: 15-minute
- values: normalized traffic index, absolute vehicle counts nahi

Columns: `split`, `sample_index`, `location_id`, `feature_0` … `feature_47`, `traffic_volume`.

### Step 2 — Dataset load aur type casting

```py
# backend/ml/preprocessing.py:27,36,43-63
DEFAULT_DATASET = Path(__file__).resolve().parents[2] / "traffic_dataset_readable.csv"
TARGET = "traffic_volume"

def dataset_path() -> Path:
  override = os.environ.get("ML_DATASET_PATH")
  return Path(override) if override else DEFAULT_DATASET

def load_dataset(path: Path | None = None) -> pd.DataFrame:
  path = path or dataset_path()
  df = pd.read_csv(path)
  df["split"] = df["split"].astype(str)
  for col in ("location_id", "sample_index"):
    df[col] = df[col].astype(int)
  df[TARGET] = df[TARGET].astype(float)
  return df
```

MATLAB environment variable `ML_DATASET_PATH` set ho to wo alternate file use hoti hai; default yahi root CSV hai.

### Step 3 — Model training se cuts aur artifacts

```py
# backend/ml/train_model.py:80-96,109-118,125-153
df = load_dataset()
train_mask = df["split"] == "train"
test_mask = df["split"] == "test"
...
best_name = min(val_metrics, key=lambda n: val_metrics[n]["rmse"])
final_pipeline = build_candidates()[best_name]
final_pipeline.fit(df_train[FEATURES], df_train[TARGET])
test_metrics = evaluate(final_pipeline, X_test, y_test)
cuts = train_quantiles(df_train)
joblib.dump(final_pipeline, model_path)
metadata_path.write_text(json.dumps(metadata, indent=2))
```

Selected algorithm: `hist_gradient_boosting`. Network Map ko is step se cuts milte hain.

### Step 4 — Backend app router include

```py
# backend/app/main.py:35-37
app.include_router(health.router)
app.include_router(traffic.router)
app.include_router(ml_router.router)
```

Router prefix `/api/ml` hai (`ml_router.py:12`).

### Step 5 — Page mount aur React state

`App.jsx:46` se `/map` → `TrafficMap`. Page mount hote hi:

```jsx
// frontend/src/pages/TrafficMap.jsx:33-37
const [split, setSplit] = useState('test')
const [locationId, setLocationId] = useState(0)

const summaryState = useApi(() => getMlSummary(split), [split])
const analyticsState = useApi(() => getMlAnalytics({ split, locationId }), [split, locationId])
```

Default URLs:

```text
GET /api/ml/summary?split=test
GET /api/ml/analytics?split=test&location_id=0
```

### Step 6 — useApi actual request state

```js
// frontend/src/hooks/useApi.js:11-30
useEffect(() => {
  let active = true
  setLoading(true)
  setError(null)
  fetcherRef
    .current()
    .then((result) => {
      if (active) setData(result)
    })
    .catch((err) => {
      if (active) setError(err)
    })
    .finally(() => {
      if (active) setLoading(false)
    })
  return () => {
    active = false
  }
}, [...deps, nonce])
```

MATLAB `split` ya `locationId` badlega to effect dobara chalega. `active` flag purane response ko ignore karta hai agar dependency pehle hi badal chuki ho. `refetch()` nonce badalta hai (line 32), jo effect ko dobara chalata hai. Koi timer/polling nahi hai.

### Step 7 — HTTP request layer

```js
// frontend/src/api/mlApi.js:15-21,29-39
async function request(path, options = {}) {
  let response
  try {
    response = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    })
  } catch (error) {
    throw new ApiError(
      'Traffic ML backend is unreachable. Is the FastAPI server running on port 8000?',
      0,
      error.message
    )
  }
  if (!response.ok) {
    ...
    throw new ApiError(detail || `Request failed (${response.status})`, response.status, detail)
  }
  return response.json()
}
```

Dev mode me ye relative `/api` Vite proxy se `http://localhost:8000` par jaata hai (`vite.config.js:19-23`). Production me backend khud `frontend/dist` serve karta hai (`main.py:46-61`).

### Step 8 — Route validation aur service call

```py
# backend/app/api/ml_router.py:34-44
@router.get("/summary")
def get_summary(split: str = Query(default="test", pattern="^(all|train|test)$")):
    return ml_state.summary(split)


@router.get("/analytics")
def get_analytics(
    split: str = Query(default="test", pattern="^(all|train|test)$"),
    location_id: int | None = Query(default=None, ge=0, le=35),
):
    return ml_state.analytics(split, location_id)
```

MATLAB aap query me `split=foo` bhejo to route validate karke reject karega. MATLAB `location_id=36` bhejo to reject hoga, kyunki actual sensors `0..35` hain.

### Step 9 — ensure_loaded lazy cache

```py
# backend/app/services/ml_state.py:205-218
def ensure_loaded() -> None:
  if CACHE["loaded"]:
    return
  df = load_dataset(dataset_path())
  df["hour_of_day"] = _hour_of_day_series(df)

  pipeline, metadata = _load_model()
  cuts = tuple(metadata["cuts"]) if metadata else (0.25, 0.60, 0.85)
  df["congestion_level"] = [level_for_volume(float(v), cuts) for v in df[TARGET]]

  CACHE.update(df=df, pipeline=pipeline, metadata=metadata, cuts=cuts, loaded=True)
  CACHE["edges"] = _adjacency_edges(ADJACENCY_PATH)
  CACHE["feature_dictionary"] = _feature_dictionary(df)
  CACHE["period"] = _period_info(df)
```

Pehli API call par CSV + model artifacts load hote hain, `congestion_level` column banta hai, sab `CACHE` mein rakha jata hai. Agli calls par `if CACHE["loaded"]: return` ki wajah se dobara load nahi hota. Adjacency edges bhi yahan parse hote hain, lekin Network Map unhe use nahi karta.

### Step 10 — summary() aur analytics() exact outputs

`summary(split)`:

- `frame` = partition filter
- `rows` = `len(frame)`
- `locations` = `nunique()`
- `avg_volume` = `target.mean()`
- `distribution` = class-wise counts/share
- `location_status` = latest row per location + level

`analytics(split, location_id)`:

- `frame` = partition + selected location filter
- `rows` = `len(frame)`
- `trend` = `sample_index` wise mean, max ~180 points

### Step 11 — JSON se screen tak mapping

| Screen block | Frontend field | Backend source |
|---|---|---|
| Filter count | `summary.rows` | `summary()` → `len(frame)` |
| Sensors reporting | `summary.location_status.length` / `summary.locations` | `_latest_per_location()` + `nunique()` |
| Network index | `summary.avg_volume` | `target.mean()` |
| High-risk sites | `counts.high + counts.severe` | `latest_level` counts |
| Latest sequence | `max(latest_sample_index)` | `_latest_per_location()` |
| L0–L35 tiles | `location_status[].latest_volume`, `latest_level` | `summary()` |
| Selected location badge/index | `statusMap.get(locationId)` | `summary()` |
| Windows | `analytics.rows` | `analytics()` → `len(frame)` |
| Observed sequence | `analytics.trend` | `analytics()` → `groupby(sample_index).mean()` |
| Network averages | `summary.distribution` | `_distribution()` |
| Sidebar Data & model | `/api/ml/info` | `ml_state.info()` |

### Step 12 — User interaction loop

```text
Dropdown/grid click
  -> setSplit / setLocationId
  -> useApi dependency change
  -> new GET request
  -> backend filters CACHE["df"]
  -> new JSON
  -> MapBody re-render
```

Details:

- Partition change → summary + analytics dono refetch.
- Location change → sirf analytics refetch.
- Grid tile click → `setLocationId(id)`, matlab wahi location change.
- Reset → `split='test'`, `locationId=0`, dono effects re-run.
- Dono APIs fail → `Notice "Network map unavailable"` + `Retry`.
- Koi ek fail aur dusri data null ho → skeleton rehta hai, kyunki fatal branch sirf tab hai jab **dono** error ho (`TrafficMap.jsx:44`).

### Final clarity — kya nahi hai

Is actual implementation mein ye cheezein nahi hain:

- koi GPS map, map tiles, zoom/pan, road geometry ya adjacency drawing
- koi live sensor feed, polling, WebSocket ya auto-refresh
- koi `/api/ml/predict` call Network Map page par
- koi database query is page ke endpoints me (`ml_router.py` me `get_db` nahi hai; map pure CSV + cache chalata hai)
- koi active mock dataset (`mockTrafficData.js` empty/unimported hai)
- koi congestion-level filter, search, sorting, pagination, export ya sequence playback is page par

MATLAB aapko exam/interview me bas itna yaad rakhna hai:

> Ye page `traffic_dataset_readable.csv` ke historical observations ko `ml_state.summary()` aur `ml_state.analytics()` se aggregates karta hai. `hist_gradient_boosting` se aaye train-quantile cuts congestion classes banate hain, frontend un classes ko colors mein badalta hai, aur selected location ka observed sequence graph `/api/ml/analytics` ke `trend` array se banta hai. Model prediction yahan nahi dikhti.
