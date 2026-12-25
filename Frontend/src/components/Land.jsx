import { useEffect, useRef } from 'react'
import { MapCanvas } from '../map/MapCanvas.js'

export const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** The canvas map. `data` is handed to the drawing engine whenever it changes. */
export default function Land({ data, onPick, centre, label, className = '' }) {
  const canvas = useRef(null)
  const map = useRef(null)
  const latest = useRef(data)
  const pick = useRef(onPick)
  const place = useRef(centre)

  useEffect(() => {
    latest.current = data
    pick.current = onPick
    map.current?.set(data)
  }, [data, onPick])

  useEffect(() => {
    const element = canvas.current
    if (!element.getContext('2d')) return undefined
    const live = new MapCanvas(element, {
      reduced: reducedMotion(),
      onPick: pick.current && ((slug) => pick.current?.(slug)),
      centre: place.current,
    })
    map.current = live
    const observer = new ResizeObserver(() => live.resize())
    observer.observe(element)
    live.set(latest.current)
    // labels are measured with the page font, so draw again once it has loaded
    document.fonts?.ready.then(() => live.wake())
    return () => {
      observer.disconnect()
      live.dispose()
      map.current = null
    }
  }, [])

  return (
    <div className={`land ${className}`}>
      <canvas ref={canvas} role="img" aria-label={label} />
      <div className="turns">
        <button type="button" onClick={() => map.current?.rotate(-0.6)} aria-label="Turn the map left">
          ⟲
        </button>
        <button type="button" onClick={() => map.current?.rotate(0.6)} aria-label="Turn the map right">
          ⟳
        </button>
      </div>
    </div>
  )
}
