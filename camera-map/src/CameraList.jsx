export default function CameraList({ cameras, onSelect, favorites, onToggleFavorite }) {
  return (
    <div className="cam-list">
      <div className="cam-list-header">
        <span>{cameras.length} cameras</span>
      </div>
      <div className="cam-list-scroll">
        {cameras.map(cam => {
          const isFav = favorites?.has(cam.id)
          return (
            <div key={cam.id} className="cam-list-item">
              <button className="cam-list-item-main" onClick={() => onSelect(cam)}>
                <span className={`cam-list-dot ${cam.monitorState === 'online' ? 'on' : 'off'}`} />
                <span className="cam-list-name">{cam.name}</span>
                <span className="cam-list-loc">{cam.location_int}</span>
              </button>
              {onToggleFavorite && (
                <button
                  className={`star-btn ${isFav ? 'star-btn-active' : ''}`}
                  onClick={e => { e.stopPropagation(); onToggleFavorite(cam.id) }}
                  title={isFav ? 'Remove from favorites' : 'Add to favorites'}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill={isFav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                  </svg>
                </button>
              )}
            </div>
          )
        })}
        {cameras.length === 0 && (
          <p className="cam-list-empty">No cameras match the current filters.</p>
        )}
      </div>
    </div>
  )
}
