import { useState } from 'react'
import CameraStream from './CameraStream'

const LAYOUTS_KEY = 'pattaya-grid-layouts'
const SIZES = [
  { label: '2×2', cols: 2 },
  { label: '3×3', cols: 3 },
]

function loadLayouts() {
  try { return JSON.parse(localStorage.getItem(LAYOUTS_KEY)) || [] }
  catch { return [] }
}

export default function CameraGrid({ slots, cols, selectedCell, onCellSelect, onCols, onRemove, onClose, onLoadLayout }) {
  const total = cols * cols
  const [layouts,      setLayouts]      = useState(loadLayouts)
  const [showLayouts,  setShowLayouts]  = useState(false)
  const [showSave,     setShowSave]     = useState(false)
  const [saveName,     setSaveName]     = useState('')

  const filledCount = slots.filter(Boolean).length

  function handleCellClick(i) {
    onCellSelect(selectedCell === i ? null : i)
  }

  function saveLayout() {
    if (!saveName.trim()) return
    const layout = {
      id:    Date.now().toString(),
      name:  saveName.trim(),
      cols,
      slots,
    }
    const updated = [...layouts, layout]
    setLayouts(updated)
    localStorage.setItem(LAYOUTS_KEY, JSON.stringify(updated))
    setSaveName('')
    setShowSave(false)
  }

  function deleteLayout(id) {
    const updated = layouts.filter(l => l.id !== id)
    setLayouts(updated)
    localStorage.setItem(LAYOUTS_KEY, JSON.stringify(updated))
  }

  function restoreLayout(layout) {
    onLoadLayout(layout.cols, layout.slots)
    setShowLayouts(false)
  }

  return (
    <div className="grid-overlay">
      <div className="grid-toolbar">
        <span className="grid-title">Grid view</span>

        <div className="grid-size-btns">
          {SIZES.map(s => (
            <button
              key={s.cols}
              className={`chip ${cols === s.cols ? 'chip-active' : ''}`}
              onClick={() => onCols(s.cols)}
            >
              {s.label}
            </button>
          ))}
        </div>

        {showSave ? (
          <div className="grid-save-row">
            <input
              className="grid-save-input"
              value={saveName}
              onChange={e => setSaveName(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter')  saveLayout()
                if (e.key === 'Escape') { setShowSave(false); setSaveName('') }
              }}
              placeholder="Layout name…"
              autoFocus
            />
            <button className="chip chip-active" onClick={saveLayout} disabled={!saveName.trim()}>Save</button>
            <button className="chip" onClick={() => { setShowSave(false); setSaveName('') }}>Cancel</button>
          </div>
        ) : (
          <button
            className="chip"
            onClick={() => { setShowSave(true); setShowLayouts(false) }}
            disabled={filledCount === 0}
            title={filledCount === 0 ? 'Add cameras first' : 'Save current layout'}
          >
            Save layout
          </button>
        )}

        {layouts.length > 0 && (
          <button
            className={`chip ${showLayouts ? 'chip-active' : ''}`}
            onClick={() => { setShowLayouts(v => !v); setShowSave(false); setSaveName('') }}
          >
            Layouts <span className="tab-badge">{layouts.length}</span>
          </button>
        )}

        {!showSave && (
          selectedCell !== null ? (
            <span className="grid-pick-hint">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>
              </svg>
              Cell {selectedCell + 1} selected — click a marker on the map
            </span>
          ) : (
            <span className="grid-pick-hint grid-pick-hint-muted">Click a cell to select it</span>
          )
        )}

        <button className="grid-close-btn" onClick={onClose}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
          Close grid
        </button>
      </div>

      {showLayouts && (
        <div className="grid-layouts-panel">
          {layouts.map(layout => (
            <div key={layout.id} className="grid-layout-row">
              <div className="grid-layout-info">
                <span className="grid-layout-name">{layout.name}</span>
                <span className="grid-layout-meta">
                  {layout.cols}×{layout.cols} · {layout.slots.filter(Boolean).length} cameras
                </span>
              </div>
              <button className="chip chip-sm" onClick={() => restoreLayout(layout)}>Restore</button>
              <button className="grid-layout-del" onClick={() => deleteLayout(layout.id)} title="Delete layout">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          ))}
        </div>
      )}

      <div
        className="grid-cells"
        style={{
          gridTemplateColumns: `repeat(${cols}, 1fr)`,
          gridTemplateRows:    `repeat(${cols}, 1fr)`,
        }}
      >
        {Array.from({ length: total }).map((_, i) => {
          const cam = slots[i]
          const isSelected = selectedCell === i
          return (
            <div
              key={i}
              className={`grid-cell ${isSelected ? 'grid-cell-selected' : ''}`}
              onClick={() => !cam && handleCellClick(i)}
            >
              {cam ? (
                <>
                  <div className="grid-cell-label">
                    <span>{cam.name} — {cam.location_int}</span>
                    <button
                      className="grid-remove"
                      onClick={e => { e.stopPropagation(); onRemove(i) }}
                      title="Remove"
                    >✕</button>
                  </div>
                  <CameraStream camera={cam} />
                </>
              ) : (
                <div className={`grid-empty ${isSelected ? 'grid-empty-selected' : ''}`}>
                  {isSelected ? (
                    <>
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="1.5">
                        <circle cx="12" cy="10" r="3"/>
                        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
                      </svg>
                      <span style={{ color: '#60a5fa' }}>Now click a camera on the map</span>
                    </>
                  ) : (
                    <>
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <rect x="2" y="2" width="20" height="20" rx="3"/>
                        <line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>
                      </svg>
                      <span>Click to select</span>
                    </>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
