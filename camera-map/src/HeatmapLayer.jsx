import { useEffect } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet.heat'

export default function HeatmapLayer({ cameras }) {
  const map = useMap()

  useEffect(() => {
    const points = cameras.map(c => [c.lat, c.lng, 1])
    const layer = L.heatLayer(points, {
      radius: 25,
      blur: 20,
      maxZoom: 17,
      gradient: { 0.2: '#3b82f6', 0.5: '#a855f7', 0.8: '#ef4444', 1.0: '#fbbf24' },
    })
    layer.addTo(map)
    return () => map.removeLayer(layer)
  }, [cameras, map])

  return null
}
