import { useState, useEffect, useMemo, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Tooltip, useMap } from 'react-leaflet'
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
    url: 'https://tiles.stadiamaps.com/tiles/osm_bright/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://stadiamaps.com/">Stadia Maps</a> &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    crossOrigin: 'anonymous',
  },
  dark: {
    url: 'https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://stadiamaps.com/">Stadia Maps</a> &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    crossOrigin: 'anonymous',
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, USGS, NOAA',
    crossOrigin: 'anonymous',
  },
}

// Pre-build the 4 icon variants once — shared across all markers
function buildIcon(online, selected) {
  return L.divIcon({
    className: 'cam-icon',
    html: `<span class="cam-dot ${online ? 'on' : 'off'}${selected ? ' sel' : ''}"></span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  })
}
const ICONS = {
  onN:  buildIcon(true,  false),
  onS:  buildIcon(true,  true),
  offN: buildIcon(false, false),
  offS: buildIcon(false, true),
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
  const [clustered,    setClustered]    = useState(true)
  const [mapLayer,     setMapLayer]     = useState('streets')
  const [heatmap,      setHeatmap]      = useState(false)
  const [filterVisible,  setFilterVisible]  = useState(true)
  const [gridOpen,       setGridOpen]       = useState(false)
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
    const online = cam.monitorState === 'online'
    const sel    = selected?.id === cam.id
    return (
      <Marker
        key={cam.id}
        position={[cam.lat, cam.lng]}
        icon={online ? (sel ? ICONS.onS : ICONS.onN) : (sel ? ICONS.offS : ICONS.offN)}
        eventHandlers={{ click: () => handleSelect(cam) }}
      >
        <Tooltip>{cam.name} — {cam.location_int}</Tooltip>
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

      <button
        className="filter-toggle"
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

      {!gridOpen && (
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
          onClose={() => { setGridOpen(false); setSelectedCell(null) }}
        />
      )}
    </div>
  )
}
