import { useState, useEffect, useMemo, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import MarkerClusterGroup from 'react-leaflet-cluster'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import cameras from './cameras.json'
import CameraPanel from './CameraPanel'
import CameraGrid from './CameraGrid'
import HeatmapLayer from './HeatmapLayer'
import FilterBar from './FilterBar'
import './App.css'

const PATTAYA_CENTER = [12.9236, 100.8825]

const TILE_LAYERS = {
  streets: {
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    crossOrigin: 'anonymous',
  },
  dark: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    crossOrigin: 'anonymous',
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, USGS, NOAA',
    crossOrigin: 'anonymous',
  },
}

// Pre-build the 4 icon variants once — shared across all markers
function buildIcon(selected) {
  return L.divIcon({
    className: 'cam-icon',
    html: `<span class="cam-dot on${selected ? ' sel' : ''}"></span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  })
}
const ICONS = {
  N: buildIcon(false),
  S: buildIcon(true),
}


// Child component — calls useMap() inside MapContainer
function FlyToCamera({ camera }) {
  const map = useMap()
  const prevId = useRef(null)
  useEffect(() => {
    if (camera && camera.id !== prevId.current) {
      prevId.current = camera.id
      map.flyTo([camera.lat, camera.lng], Math.max(map.getZoom(), 16), { duration: 0.8 })
    }
    if (!camera) prevId.current = null
  }, [camera?.id, map])
  return null
}

export default function App() {
  const [selected,     setSelected]     = useState(null)
  const [filterStatus, setFilterStatus] = useState('all')
  const [filterType,   setFilterType]   = useState('all')
  const [search,       setSearch]       = useState('')
  const [clustered,    setClustered]    = useState(false)
  const [mapLayer,     setMapLayer]     = useState('streets')
  const [heatmap,      setHeatmap]      = useState(false)
  const [filterVisible,  setFilterVisible]  = useState(false)
  const [panelVisible,   setPanelVisible]   = useState(true)
  const [gridOpen,       setGridOpen]       = useState(false)
  const [streetView,     setStreetView]     = useState(null)
  const [gridCols,       setGridCols]       = useState(2)
  const [gridSlots,      setGridSlots]      = useState(Array(9).fill(null))
  const [selectedCell,   setSelectedCell]   = useState(null)   // index of cell awaiting a camera

  // Restore from URL param first, then localStorage
  useEffect(() => {
    const camId =
      new URLSearchParams(window.location.search).get('cam') ||
      localStorage.getItem('pattaya-last-cam')
    if (camId) {
      const cam = cameras.cameras.find(c => c.id === camId)
      if (cam) setSelected(cam)
    }
  }, [])

  // ESC closes the panel
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') handleClose() }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [])

  function handleGridAdd(cam) {
    setGridSlots(prev => {
      const slots = [...prev]
      const target = selectedCell !== null
        ? selectedCell
        : slots.findIndex((s, i) => i < gridCols * gridCols && s === null)
      if (target < 0 || target >= gridCols * gridCols) return prev
      slots[target] = cam
      // advance selectedCell to next empty slot after target
      let next = null
      for (let i = target + 1; i < gridCols * gridCols; i++) {
        if (!slots[i]) { next = i; break }
      }
      setSelectedCell(next)
      return slots
    })
  }

  function handleSelect(cam) {
    if (gridOpen) { handleGridAdd(cam); return }
    setSelected(cam)
    setPanelVisible(true)
    const p = new URLSearchParams(window.location.search)
    p.set('cam', cam.id)
    window.history.replaceState({}, '', `?${p}`)
    localStorage.setItem('pattaya-last-cam', cam.id)
  }

  function handleClose() {
    setSelected(null)
    const p = new URLSearchParams(window.location.search)
    p.delete('cam')
    window.history.replaceState({}, '', window.location.pathname)
  }

  const filtered = useMemo(() => cameras.cameras.filter(cam => {
    if (filterStatus !== 'all' && cam.monitorState !== filterStatus) return false
    if (filterType   !== 'all' && cam.remark_int   !== filterType)   return false
    if (search) {
      const q = search.toLowerCase()
      return cam.name.toLowerCase().includes(q) || cam.location_int.toLowerCase().includes(q)
    }
    return true
  }), [filterStatus, filterType, search])

  const onlineCount  = useMemo(() => cameras.cameras.filter(c => c.monitorState === 'online').length, [])
  const offlineCount = cameras.cameras.length - onlineCount

  const markers = filtered.map(cam => {
    const sel = selected?.id === cam.id
    return (
      <Marker
        key={cam.id}
        position={[cam.lat, cam.lng]}
        icon={sel ? ICONS.S : ICONS.N}
        eventHandlers={{
          mouseover: (e) => e.target.openPopup(),
          click:     ()  => handleSelect(cam),
        }}
      >
        <Popup closeButton={false} autoPan={false} className="cam-popup">
          <div className="tt">
            <div className="tt-name">{cam.name}</div>
            <div className="tt-loc">{cam.location_int}</div>
            <div className="tt-meta">{cam.district_int}</div>
            <div className="tt-meta">{cam.remark_int} · {cam.brand}</div>
            <button
              className="tt-sv-btn"
              onClick={e => { e.stopPropagation(); setStreetView(cam) }}
              title="Open Street View"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="8" r="4"/><path d="M6 20v-2a6 6 0 0 1 12 0v2"/>
              </svg>
              Street View
            </button>
          </div>
        </Popup>
      </Marker>
    )
  })

  return (
    <div className="app">
      <MapContainer center={PATTAYA_CENTER} zoom={13} className="map">
        <TileLayer key={mapLayer} {...TILE_LAYERS[mapLayer]} />
        <FlyToCamera camera={selected} />
        {heatmap && <HeatmapLayer cameras={filtered} />}
        {clustered ? (
          <MarkerClusterGroup chunkedLoading>
            {markers}
          </MarkerClusterGroup>
        ) : markers}
      </MapContainer>

      <div className="map-controls">
        {!gridOpen && (
          <button
            className={`map-ctrl-btn ${panelVisible ? 'map-ctrl-active' : ''}`}
            onClick={() => setPanelVisible(v => !v)}
            title={panelVisible ? 'Hide camera list' : 'Show camera list'}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="7" height="18" rx="1"/>
              <path d="M14 7h7M14 12h7M14 17h7"/>
            </svg>
          </button>
        )}
        <button
          className={`map-ctrl-btn ${filterVisible ? 'map-ctrl-active' : ''}`}
          onClick={() => setFilterVisible(v => !v)}
          title={filterVisible ? 'Hide filters' : 'Show filters'}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="4" y1="6"  x2="20" y2="6"/>
            <line x1="8" y1="12" x2="20" y2="12"/>
            <line x1="12" y1="18" x2="20" y2="18"/>
            <circle cx="4"  cy="6"  r="2" fill="currentColor" stroke="none"/>
            <circle cx="8"  cy="12" r="2" fill="currentColor" stroke="none"/>
            <circle cx="12" cy="18" r="2" fill="currentColor" stroke="none"/>
          </svg>
        </button>
      </div>

      {filterVisible && (
        <FilterBar
          search={search}       onSearch={setSearch}
          status={filterStatus} onStatus={setFilterStatus}
          type={filterType}     onType={setFilterType}
          online={onlineCount}  offline={offlineCount}
          clustered={clustered} onCluster={setClustered}
          gridOpen={gridOpen}   onGrid={() => setGridOpen(o => !o)}
          mapLayer={mapLayer}   onLayer={setMapLayer}
          heatmap={heatmap}     onHeatmap={() => setHeatmap(h => !h)}
          cameras={filtered}
        />
      )}

      {!gridOpen && panelVisible && (
        <CameraPanel
          camera={selected}
          cameras={filtered}
          onSelect={handleSelect}
          onClose={handleClose}
        />
      )}


      {gridOpen && (
        <CameraGrid
          slots={gridSlots}
          cols={gridCols}
          selectedCell={selectedCell}
          onCellSelect={setSelectedCell}
          onCols={n => { setGridCols(n); setGridSlots(Array(9).fill(null)); setSelectedCell(null) }}
          onRemove={i => {
            setGridSlots(prev => { const s = [...prev]; s[i] = null; return s })
            setSelectedCell(i)
          }}
          onLoadLayout={(cols, slots) => { setGridCols(cols); setGridSlots(slots); setSelectedCell(null) }}
          onClose={() => { setGridOpen(false); setSelectedCell(null) }}
        />
      )}
      {streetView && (
        <div className="sv-overlay" onClick={() => setStreetView(null)}>
          <div className="sv-modal" onClick={e => e.stopPropagation()}>
            <div className="sv-modal-header">
              <span>{streetView.name} — Street View</span>
              <button className="sv-close" onClick={() => setStreetView(null)}>✕</button>
            </div>
            <iframe
              className="sv-frame"
              src={`https://maps.google.com/maps?q=&layer=c&cbll=${streetView.lat},${streetView.lng}&cbp=11,0,0,0,0&output=svembed`}
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      )}
    </div>
  )
}
