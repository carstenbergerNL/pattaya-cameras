import { useState, useEffect, useRef } from 'react'
import CameraStream from './CameraStream'
import CameraList from './CameraList'
import camerasData from './cameras.json'

const NOTES_KEY = 'pattaya-cam-notes'
const FAV_KEY   = 'pattaya-cam-favorites'

function loadNotes()     { try { return JSON.parse(localStorage.getItem(NOTES_KEY)) || {}         } catch { return {}       } }
function loadFavorites() { try { return new Set(JSON.parse(localStorage.getItem(FAV_KEY)) || [])  } catch { return new Set() } }

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.asin(Math.sqrt(a))
}

export default function CameraPanel({ camera, cameras, onSelect, onClose }) {
  const [tab,       setTab]       = useState('list')
  const [copied,    setCopied]    = useState(false)
  const [notes,     setNotes]     = useState(loadNotes)
  const [draft,     setDraft]     = useState('')
  const [favorites, setFavorites] = useState(loadFavorites)

  const activeTab = camera ? tab : (tab === 'live') ? 'list' : tab

  useEffect(() => {
    if (camera) {
      setTab('live')
      setDraft(notes[camera.id] ?? '')
    }
  }, [camera?.id])

  function toggleFavorite(id) {
    setFavorites(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      localStorage.setItem(FAV_KEY, JSON.stringify([...next]))
      return next
    })
  }

  function saveNote() {
    const updated = { ...notes, [camera.id]: draft }
    setNotes(updated)
    localStorage.setItem(NOTES_KEY, JSON.stringify(updated))
  }

  function copyLink() {
    const url = `${window.location.origin}${window.location.pathname}?cam=${camera.id}`
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  const favCameras   = camerasData.cameras.filter(c => favorites.has(c.id))
  const isFav        = camera && favorites.has(camera.id)
  const cameFromRef  = useRef(null)

  function goNearest() {
    if (!camera) return
    let nearest = null, minDist = Infinity
    for (const cam of camerasData.cameras) {
      if (cam.id === camera.id)        continue  // skip current
      if (cam.id === cameFromRef.current) continue  // skip where we just came from
      const d = haversineKm(camera.lat, camera.lng, cam.lat, cam.lng)
      if (d < minDist) { minDist = d; nearest = cam }
    }
    if (nearest) {
      cameFromRef.current = camera.id
      onSelect(nearest)
    }
  }

  function handleSelect(cam) {
    cameFromRef.current = null  // reset trail when manually picking a camera
    setTab('live')
    onSelect(cam)
  }

  return (
    <div className="panel">
      {/* Live view: minimal header, no tabs */}
      {activeTab === 'live' && camera ? (
        <div className="panel-live-bar">
          <button className="panel-btn" onClick={() => setTab('list')} title="Back to list">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </button>
          <span className="panel-name panel-live-title">{camera.name}</span>
          <div className="panel-tab-actions">
            <button
              className={`panel-btn star-btn ${isFav ? 'star-btn-active' : ''}`}
              onClick={() => toggleFavorite(camera.id)}
              title={isFav ? 'Remove from favorites' : 'Add to favorites'}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill={isFav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
              </svg>
            </button>
            <button className="panel-btn" onClick={goNearest} title="Go to nearest camera">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>
            </svg>
          </button>
          <button className="panel-btn" onClick={copyLink} title="Copy shareable link">
              {copied
                ? <span className="copied-text">✓</span>
                : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
              }
            </button>
            <button className="panel-close" onClick={onClose} aria-label="Close">✕</button>
          </div>
        </div>
      ) : (
        /* List/Favorites: just those two tabs */
        <div className="panel-tabs">
          <button className={`panel-tab ${activeTab === 'list' ? 'active' : ''}`} onClick={() => setTab('list')}>
            Cameras
          </button>
          <button className={`panel-tab ${activeTab === 'favorites' ? 'active' : ''}`} onClick={() => setTab('favorites')}>
            Favorites{favCameras.length > 0 && <span className="tab-badge">{favCameras.length}</span>}
          </button>
        </div>
      )}

      {/* Cameras list */}
      {activeTab === 'list' && (
        <CameraList cameras={cameras} onSelect={handleSelect} favorites={favorites} onToggleFavorite={toggleFavorite} />
      )}

      {/* Favorites list */}
      {activeTab === 'favorites' && (
        favCameras.length > 0
          ? <CameraList cameras={favCameras} onSelect={handleSelect} favorites={favorites} onToggleFavorite={toggleFavorite} />
          : <div className="fav-empty">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#334155" strokeWidth="1.5">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
              </svg>
              <span>No favorites yet</span>
              <span className="fav-empty-hint">Click the ★ next to any camera to save it here</span>
            </div>
      )}

      {/* Live view */}
      {activeTab === 'live' && camera && (
        <>
          <div className="panel-header">
            <div className="panel-title">
              <span className="panel-name">{camera.name}</span>
            </div>
            <a
              className="panel-btn"
              href={`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${camera.lat},${camera.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              title="Open Street View"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="10" r="3"/>
                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
              </svg>
              Street View
            </a>
          </div>
          <div className="panel-meta">
            <div className="meta-row"><span className="meta-label">Location</span><span>{camera.location_int}</span></div>
            <div className="meta-row"><span className="meta-label">Type</span><span>{camera.remark_int}</span></div>
            <div className="meta-row"><span className="meta-label">Brand</span><span>{camera.brand}</span></div>
          </div>
          <CameraStream camera={camera} />
        </>
      )}

      {/* Notes view */}
      {activeTab === 'edit' && camera && (
        <div className="edit-panel">
          <div className="edit-section">
            <div className="panel-name">{camera.name}</div>
            <div className="meta-row" style={{ marginTop: 6 }}>
              <span className="meta-label">ID</span>
              <span style={{ fontFamily: 'monospace', fontSize: '0.75rem', color: '#94a3b8' }}>{camera.id}</span>
            </div>
          </div>
          <div className="edit-section">
            <label className="edit-label">Notes</label>
            <textarea className="edit-textarea" value={draft} onChange={e => setDraft(e.target.value)} placeholder="Add notes about this camera…" rows={6} />
            <button className="edit-save-btn" onClick={saveNote}>Save notes</button>
          </div>
        </div>
      )}
    </div>
  )
}
