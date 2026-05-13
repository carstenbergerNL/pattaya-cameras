const TYPES = [
  { v: 'all',                          l: 'All types' },
  { v: 'General security camera',      l: 'Security'  },
  { v: 'Traffic camera',               l: 'Traffic'   },
  { v: 'Beach area camera',            l: 'Beach'     },
  { v: 'Flood monitoring camera',      l: 'Flood'     },
]

const LAYERS = [
  { v: 'streets',   l: 'Streets'   },
  { v: 'dark',      l: 'Dark'      },
  { v: 'satellite', l: 'Satellite' },
]

export default function FilterBar({ search, onSearch, status, onStatus, type, onType, online, offline, clustered, onCluster, gridOpen, onGrid, mapLayer, onLayer, heatmap, onHeatmap, cameras }) {
  const total = online + offline

  function exportCSV() {
    const header = 'id,name,location,district,type,brand,status,lat,lng'
    const rows = cameras.map(c =>
      [c.id, c.name, c.location_int, c.district_int, c.remark_int, c.brand, c.monitorState, c.lat, c.lng]
        .map(v => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',')
    )
    download([header, ...rows].join('\n'), 'pattaya-cameras.csv', 'text/csv')
  }

  function exportGeoJSON() {
    const geojson = {
      type: 'FeatureCollection',
      features: cameras.map(c => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [c.lng, c.lat] },
        properties: { id: c.id, name: c.name, location: c.location_int, district: c.district_int, type: c.remark_int, brand: c.brand, status: c.monitorState },
      })),
    }
    download(JSON.stringify(geojson, null, 2), 'pattaya-cameras.geojson', 'application/geo+json')
  }

  function download(content, filename, mime) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([content], { type: mime }))
    a.download = filename
    a.click()
    URL.revokeObjectURL(a.href)
  }
  return (
    <div className="filter-bar">
      <div className="filter-row filter-row-space">
        <input
          type="search"
          className="filter-search"
          placeholder="Search camera or location…"
          value={search}
          onChange={e => onSearch(e.target.value)}
        />
        <button
          className={`chip chip-icon ${clustered ? 'chip-active' : ''}`}
          onClick={() => onCluster(c => !c)}
          title={clustered ? 'Disable clustering' : 'Enable clustering'}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="5"  cy="12" r="3"/><circle cx="19" cy="5"  r="3"/><circle cx="19" cy="19" r="3"/>
            <line x1="8" y1="12" x2="16" y2="6.5"/><line x1="8" y1="12" x2="16" y2="17.5"/>
          </svg>
          Cluster
        </button>
        <button
          className={`chip chip-icon ${heatmap ? 'chip-active' : ''}`}
          onClick={onHeatmap}
          title={heatmap ? 'Hide heatmap' : 'Show density heatmap'}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7" strokeOpacity=".4"/><circle cx="12" cy="12" r="11" strokeOpacity=".2"/>
          </svg>
          Heat
        </button>
        <button
          className={`chip chip-icon chip-grid-btn ${gridOpen ? 'chip-active' : ''}`}
          onClick={onGrid}
          title={gridOpen ? 'Close grid view' : 'Open multi-camera grid'}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/>
            <rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>
          </svg>
          Grid
        </button>
      </div>

      <div className="filter-row">
        <button className={`chip ${status === 'all'     ? 'chip-active' : ''}`} onClick={() => onStatus('all')}>All&nbsp;{total}</button>
        <button className={`chip chip-green ${status === 'online'  ? 'chip-active' : ''}`} onClick={() => onStatus('online')}>● Online&nbsp;{online}</button>
        <button className={`chip chip-red   ${status === 'offline' ? 'chip-active' : ''}`} onClick={() => onStatus('offline')}>● Offline&nbsp;{offline}</button>
      </div>

      <div className="filter-row">
        {TYPES.map(t => (
          <button key={t.v} className={`chip ${type === t.v ? 'chip-active' : ''}`} onClick={() => onType(t.v)}>
            {t.l}
          </button>
        ))}
      </div>

      <div className="filter-row">
        {LAYERS.map(l => (
          <button key={l.v} className={`chip ${mapLayer === l.v ? 'chip-active' : ''}`} onClick={() => onLayer(l.v)}>
            {l.l}
          </button>
        ))}
      </div>

      <div className="filter-row">
        <button className="chip chip-icon" onClick={exportCSV} title="Export visible cameras as CSV">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          CSV
        </button>
        <button className="chip chip-icon" onClick={exportGeoJSON} title="Export visible cameras as GeoJSON">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          GeoJSON
        </button>
      </div>
    </div>
  )
}
