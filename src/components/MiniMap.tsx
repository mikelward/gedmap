import { useRef, useEffect, useCallback, useState, type RefObject } from 'react'
import type { MapRef } from 'react-map-gl/mapbox'
import { useTheme } from '../ThemeContext'
import type { GeocodedAncestor } from '../types'

const DESKTOP_W = 160
const DESKTOP_H = 100
const MOBILE_COLLAPSED_W = 64
const MOBILE_COLLAPSED_H = 40
const MOBILE_EXPANDED_W = 200
const MOBILE_EXPANDED_H = 125
const DOT_R = 2.5
const DOT_R_SMALL = 1.5

const COLORS = {
  dark: { bg: '#1a1a2e', dot: '#f59e0b', viewport: 'rgba(255,255,255,0.5)', border: 'rgba(255,255,255,0.2)' },
  light: { bg: '#e5e7eb', dot: '#d97706', viewport: 'rgba(0,0,0,0.4)', border: 'rgba(0,0,0,0.15)' },
}

interface ViewportBounds {
  west: number
  north: number
  east: number
  south: number
}

// Mercator projection helpers (parameterized by canvas size)
function lngToX(lng: number, w: number): number {
  return ((lng + 180) / 360) * w
}
export function latToY(lat: number, w: number, h: number): number {
  const clamped = Math.max(-85, Math.min(85, lat))
  const latRad = (clamped * Math.PI) / 180
  const mercN = Math.log(Math.tan(Math.PI / 4 + latRad / 2))
  return h / 2 - (w * mercN) / (2 * Math.PI)
}
function xToLng(x: number, w: number): number {
  return (x / w) * 360 - 180
}
function yToLat(y: number, w: number, h: number): number {
  const mercN = ((h / 2 - y) * 2 * Math.PI) / w
  return (Math.atan(Math.sinh(mercN)) * 180) / Math.PI
}

interface MiniMapProps {
  ancestors: GeocodedAncestor[]
  mapRef: RefObject<MapRef | null>
  isMobile: boolean
  mapLoaded?: boolean
}

export default function MiniMap({ ancestors, mapRef, isMobile, mapLoaded = false }: MiniMapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [viewport, setViewport] = useState<ViewportBounds | null>(null)
  const [expanded, setExpanded] = useState(false)
  const { theme } = useTheme()
  const colors = COLORS[theme] || COLORS.dark

  const w = isMobile ? (expanded ? MOBILE_EXPANDED_W : MOBILE_COLLAPSED_W) : DESKTOP_W
  const h = isMobile ? (expanded ? MOBILE_EXPANDED_H : MOBILE_COLLAPSED_H) : DESKTOP_H
  const dotR = isMobile && !expanded ? DOT_R_SMALL : DOT_R

  // Update viewport rectangle when main map moves
  useEffect(() => {
    const wrapper = mapRef.current
    if (!wrapper) return
    const map = wrapper.getMap ? wrapper.getMap() : wrapper

    const update = () => {
      const bounds = map.getBounds()
      if (!bounds) return
      setViewport({
        west: bounds.getWest(),
        north: bounds.getNorth(),
        east: bounds.getEast(),
        south: bounds.getSouth(),
      })
    }

    map.on('moveend', update)
    map.on('load', update)
    if (map.loaded()) update()

    return () => {
      map.off('moveend', update)
      map.off('load', update)
    }
  }, [mapRef, mapLoaded])

  // Draw on canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const dpr = window.devicePixelRatio || 1
    canvas.width = w * dpr
    canvas.height = h * dpr
    ctx.scale(dpr, dpr)

    // Background
    ctx.fillStyle = colors.bg
    ctx.fillRect(0, 0, w, h)

    // Dots
    ctx.fillStyle = colors.dot
    for (const a of ancestors) {
      const x = lngToX(a.lng, w)
      const y = latToY(a.lat, w, h)
      ctx.beginPath()
      ctx.arc(x, y, dotR, 0, Math.PI * 2)
      ctx.fill()
    }

    // Viewport rectangle
    if (viewport) {
      ctx.strokeStyle = colors.viewport
      ctx.lineWidth = isMobile && !expanded ? 1 : 1.5
      const x1 = lngToX(viewport.west, w)
      const y1 = latToY(viewport.north, w, h)
      const x2 = lngToX(viewport.east, w)
      const y2 = latToY(viewport.south, w, h)
      const rx = Math.min(x1, x2)
      const ry = Math.min(y1, y2)
      ctx.strokeRect(rx, ry, Math.abs(x2 - x1), Math.abs(y2 - y1))
    }
  }, [ancestors, viewport, w, h, dotR, isMobile, expanded, colors])

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      // On mobile collapsed, just expand
      if (isMobile && !expanded) {
        setExpanded(true)
        return
      }

      const wrapper = mapRef.current
      if (!wrapper) return
      const map = wrapper.getMap ? wrapper.getMap() : wrapper
      const rect = e.currentTarget.getBoundingClientRect()
      const x = e.clientX - rect.left
      const y = e.clientY - rect.top
      const lng = xToLng(x, w)
      const lat = yToLat(y, w, h)
      map.flyTo({ center: [lng, lat], zoom: 5, duration: 1200 })

      // Collapse after navigating on mobile
      if (isMobile) setExpanded(false)
    },
    [mapRef, isMobile, expanded, w, h]
  )

  // Collapse when tapping outside (mobile expanded)
  useEffect(() => {
    if (!isMobile || !expanded) return
    const handleOutside = (e: PointerEvent) => {
      if (canvasRef.current && !canvasRef.current.contains(e.target as Node)) {
        setExpanded(false)
      }
    }
    document.addEventListener('pointerdown', handleOutside)
    return () => document.removeEventListener('pointerdown', handleOutside)
  }, [isMobile, expanded])

  if (ancestors.length === 0) return null

  return (
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      style={{
        position: 'absolute',
        bottom: isMobile ? 16 : 24,
        right: 12,
        width: w,
        height: h,
        borderRadius: isMobile && !expanded ? 6 : 8,
        border: `1px solid ${colors.border}`,
        cursor: isMobile && !expanded ? 'pointer' : 'crosshair',
        zIndex: 10,
        transition: 'width 0.2s ease, height 0.2s ease',
      }}
    />
  )
}
