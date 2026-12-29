import { forwardRef, memo, useEffect, useImperativeHandle, useRef } from 'react'
import {
  AttributionControl,
  LngLatBounds,
  Map as MapLibreMap,
  type MapMouseEvent,
  Marker,
  ScaleControl,
  type StyleSpecification,
} from 'maplibre-gl'
import { CATEGORY_META } from '../../data/categories'
import type { BaseMapType, LocationItem } from '../../types/location'
import {
  formatDistance,
  formatDuration,
  type RoutePoint,
  type RouteResult,
} from '../../utils/routing'
import type { Car3DLayer } from './Car3DLayer'

const DEFAULT_MAP_VIEW = {
  center: [108.202, 15.84] as [number, number],
  zoom: 13.5,
  pitch: 25,
  bearing: 0,
}

const STREET_LAYER_ID = 'osm-street-layer'
const SATELLITE_LAYER_ID = 'esri-satellite-layer'

const BASE_MAP_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    'osm-tiles': {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© OpenStreetMap contributors',
    },
    'esri-satellite': {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© Esri, Maxar, Earthstar Geographics',
    },
  },
  layers: [
    {
      id: STREET_LAYER_ID,
      type: 'raster',
      source: 'osm-tiles',
      layout: {
        visibility: 'visible',
      },
    },
    {
      id: SATELLITE_LAYER_ID,
      type: 'raster',
      source: 'esri-satellite',
      layout: {
        visibility: 'none',
      },
    },
  ],
}

export interface MapViewHandle {
  zoomIn: () => void
  zoomOut: () => void
  toggleTilt: () => void
  resetNorth: () => void
  resetOverview: () => void
  flyToLocation: (location: LocationItem) => void
  flyToForEdit: (location: LocationItem) => void
  fitLocations: (locations: LocationItem[]) => void
  fitRouteCoordinates: (coordinates: [number, number][]) => void
  replayRouteVehicle: () => void
}

interface MapViewProps {
  locations: LocationItem[]
  baseMap: BaseMapType
  selectedLocationId: string | null
  editMode?: boolean
  activeRoute?: RouteResult | null
  routeOrigin?: RoutePoint | null
  pickOriginMode?: boolean
  routeFollowCar?: boolean
  routeReplayNonce?: number
  onSelectLocation: (location: LocationItem) => void
  onUpdateCoordinate?: (locationId: string, coords: { lat: number; lng: number }) => void
  onPickRouteOrigin?: (coords: { lat: number; lng: number }) => void
  /** Chỉ báo đổi trạng thái boolean khi nghiêng vượt ngưỡng 8 độ (tránh re-render 60Hz) */
  onTiltedChange?: (isTilted: boolean) => void
}

interface MarkerEntry {
  marker: Marker
  location: LocationItem
  pinWrapEl: HTMLDivElement
  pulseEl: HTMLSpanElement
  tooltipEl: HTMLDivElement
  verifiedDotEl: HTMLSpanElement
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

function createWalkingMarkerElement(): {
  rootEl: HTMLDivElement
  rotateEl: HTMLDivElement
} {
  const rootEl = document.createElement('div')
  rootEl.className =
    'heritage-marker-root pointer-events-none relative flex h-12 w-12 items-center justify-center select-none'
  rootEl.style.zIndex = '40'

  const rotateEl = document.createElement('div')
  rotateEl.className = 'relative flex h-12 w-12 items-center justify-center will-change-transform'
  rotateEl.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 48 48">
      <defs>
        <radialGradient id="walk3dGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#4ADE80" />
          <stop offset="55%" stop-color="#16A34A" />
          <stop offset="100%" stop-color="#14532D" />
        </radialGradient>
      </defs>
      <ellipse cx="24" cy="28" rx="15" ry="15" fill="rgba(15, 23, 42, 0.22)" />
      <circle cx="24" cy="24" r="17" fill="url(#walk3dGrad)" stroke="#FFFFFF" stroke-width="2.8" />
      <ellipse cx="19" cy="15" rx="6" ry="3" transform="rotate(-25 19 15)" fill="rgba(255,255,255,0.35)" />
      <polygon points="24,6 28.5,14 19.5,14" fill="#FFFFFF" />
      <circle cx="24" cy="20.5" r="3" fill="#FFFFFF" />
      <path d="M19 31 L22.5 25.5 L26 28.5 L29 31.5" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  `

  rootEl.appendChild(rotateEl)
  return { rootEl, rotateEl }
}

interface RouteSegmentMetric {
  start: [number, number]
  end: [number, number]
  cumStart: number
  length: number
  bearingDeg: number
}

function buildRouteMetrics(coordinates: [number, number][]): {
  segments: RouteSegmentMetric[]
  totalLength: number
} {
  const segments: RouteSegmentMetric[] = []
  let totalLength = 0

  for (let i = 0; i < coordinates.length - 1; i++) {
    const start = coordinates[i]
    const end = coordinates[i + 1]
    const avgLatRad = (((start[1] + end[1]) * 0.5) * Math.PI) / 180
    const dx = (end[0] - start[0]) * Math.cos(avgLatRad)
    const dy = end[1] - start[1]
    const length = Math.hypot(dx, dy)
    if (length <= 1e-10) continue

    // Góc phương vị theo chiều kim đồng hồ tính từ hướng Bắc (0° = Bắc, 90° = Đông)
    const bearingDeg = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360
    segments.push({
      start,
      end,
      cumStart: totalLength,
      length,
      bearingDeg,
    })
    totalLength += length
  }

  return { segments, totalLength }
}

function lerpAngleDeg(from: number, to: number, alpha: number): number {
  const diff = ((to - from + 540) % 360) - 180
  return (from + diff * alpha + 360) % 360
}

function createRouteBadgeElement(route: RouteResult): HTMLDivElement {
  const isWalking = route.mode === 'foot'
  const rootEl = document.createElement('div')
  rootEl.className = 'heritage-marker-root pointer-events-none select-none'
  rootEl.style.zIndex = '38'

  const bgColor = isWalking ? '#15803D' : '#1029C7'
  const iconSvg = isWalking
    ? `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="4" r="2"/><path d="m14 9-3 3 2 3-1 5"/><path d="m10 12-3 2"/><path d="m14 9 3 2"/></svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/></svg>`

  rootEl.innerHTML = `
    <div style="background:${bgColor};" class="flex flex-col items-center rounded-xl border border-white/30 px-2.5 py-1 text-white shadow-lg">
      <div class="flex items-center gap-1.5 text-xs leading-tight font-extrabold whitespace-nowrap">
        ${iconSvg}
        <span>${formatDuration(route.durationSeconds)}</span>
      </div>
      <div class="text-[11px] leading-tight font-semibold text-white/90 whitespace-nowrap">
        ${formatDistance(route.distanceMeters)}
      </div>
    </div>
  `
  return rootEl
}

function createOriginMarkerElement(label: string): HTMLDivElement {
  const rootEl = document.createElement('div')
  rootEl.className = 'heritage-marker-root relative flex flex-col items-center select-none'
  rootEl.style.zIndex = '35'

  const tagEl = document.createElement('div')
  tagEl.textContent = label
  tagEl.className =
    'mb-1 max-w-[180px] truncate rounded-full border border-slate-900/15 bg-white/95 px-2.5 py-0.5 text-[11px] font-bold text-slate-900 shadow-md'

  const dotWrap = document.createElement('div')
  dotWrap.className = 'relative flex h-6 w-6 items-center justify-center'

  const pulseEl = document.createElement('span')
  pulseEl.className =
    'marker-pulse-ring pointer-events-none absolute inset-0 rounded-full bg-[#3D1EFF]/45'

  // Chấm tròn trắng viền đen đậm giống ảnh mẫu Google Maps
  const badgeEl = document.createElement('span')
  badgeEl.className =
    'relative z-10 h-5 w-5 rounded-full border-[3px] border-slate-900 bg-white shadow-md'

  dotWrap.appendChild(pulseEl)
  dotWrap.appendChild(badgeEl)
  rootEl.appendChild(tagEl)
  rootEl.appendChild(dotWrap)
  return rootEl
}

function createMarkerEntry(
  location: LocationItem,
  onClick: () => void
): { rootEl: HTMLDivElement; entry: Omit<MarkerEntry, 'marker'> } {
  const meta = CATEGORY_META[location.category]
  const isNational = location.rank === 'Cấp quốc gia'

  // Wrapper ngoài dành riêng cho MapLibre định vị transform (không gắn scale hay filter nặng)
  const rootEl = document.createElement('div')
  rootEl.className =
    'heritage-marker-root group relative flex cursor-pointer flex-col items-center select-none'

  // Tooltip nền đặc gọn nhẹ (không dùng backdrop-blur trên 21 marker để giữ mượt 60fps)
  const tooltipEl = document.createElement('div')
  tooltipEl.className =
    'pointer-events-none absolute bottom-full mb-2 flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/75 bg-slate-900/95 px-2.5 py-1 text-xs font-medium text-white shadow-md transition-all duration-150'

  const tooltipName = document.createElement('span')
  tooltipName.textContent = location.name
  tooltipEl.appendChild(tooltipName)

  if (isNational) {
    const starBadge = document.createElement('span')
    starBadge.textContent = '★'
    starBadge.className = 'text-[11px] text-amber-300'
    tooltipEl.appendChild(starBadge)
  }

  // Khối ghim giọt nước (34px x 42px)
  const pinWrapEl = document.createElement('div')
  pinWrapEl.className =
    'relative h-[42px] w-[34px] origin-bottom transition-transform duration-150 ease-out group-hover:scale-[1.12]'

  // Vòng sáng pulse quanh tâm đầu ghim (chỉ hiện trên 1 marker đang chọn)
  const pulseEl = document.createElement('span')
  pulseEl.className =
    'marker-pulse-ring pointer-events-none absolute top-[2px] left-[2px] hidden h-[30px] w-[30px] rounded-full'
  pulseEl.style.backgroundColor = meta.hex

  // SVG ghim giọt nước có bóng tiếp xúc vẽ trực tiếp (0 chi phí CSS filter blur cho GPU)
  const pinBtn = document.createElement('button')
  pinBtn.type = 'button'
  pinBtn.setAttribute('aria-label', `Xem di tích ${location.name}`)
  pinBtn.className =
    'relative z-10 block h-[42px] w-[34px] cursor-pointer bg-transparent p-0 focus:outline-none'
  pinBtn.innerHTML = `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="34"
      height="42"
      viewBox="0 0 34 42"
      class="h-[42px] w-[34px]"
    >
      <ellipse cx="17" cy="40.2" rx="6.5" ry="1.8" fill="rgba(15, 23, 42, 0.24)" />
      <path
        d="M17 2 C8.716 2 2 8.716 2 17 C2 26.8 14.2 37.8 16.35 39.7 C16.72 40.03 17.28 40.03 17.65 39.7 C19.8 37.8 32 26.8 32 17 C32 8.716 25.284 2 17 2 Z"
        fill="${meta.hex}"
        stroke="#FFFFFF"
        stroke-width="2.1"
        stroke-linejoin="round"
      />
      <g
        transform="translate(9.5, 9) scale(0.625)"
        fill="none"
        stroke="#FFFFFF"
        stroke-width="2.3"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        ${meta.svgIcon}
      </g>
    </svg>
  `

  pinWrapEl.appendChild(pulseEl)
  pinWrapEl.appendChild(pinBtn)

  // Ngôi sao vàng nhỏ tinh tế góc trên phải dành riêng cho di tích Cấp quốc gia
  if (isNational) {
    const nationalDot = document.createElement('span')
    nationalDot.className =
      'pointer-events-none absolute -top-1 -right-1 z-20 flex h-[16px] w-[16px] items-center justify-center rounded-full border-[1.5px] border-white bg-amber-400 text-[9px] leading-none font-bold text-amber-950 shadow-xs'
    nationalDot.textContent = '★'
    pinWrapEl.appendChild(nationalDot)
  }

  // Dấu tích xanh nhỏ ở góc dưới phải đầu ghim (chỉ hiển thị trong chế độ ?edit=1)
  const verifiedDotEl = document.createElement('span')
  verifiedDotEl.className =
    'pointer-events-none absolute top-[21px] -right-1 z-20 hidden h-[15px] w-[15px] items-center justify-center rounded-full border-[1.5px] border-white bg-emerald-500 text-[9px] leading-none font-bold text-white shadow-xs'
  verifiedDotEl.textContent = '✓'
  pinWrapEl.appendChild(verifiedDotEl)

  rootEl.appendChild(tooltipEl)
  rootEl.appendChild(pinWrapEl)

  rootEl.addEventListener('click', (event) => {
    event.stopPropagation()
    onClick()
  })

  return {
    rootEl,
    entry: {
      location,
      pinWrapEl,
      pulseEl,
      tooltipEl,
      verifiedDotEl,
    },
  }
}

function updateMarkerState(entry: MarkerEntry, isSelected: boolean, editMode: boolean) {
  const isNational = entry.location.rank === 'Cấp quốc gia'
  const isVerified = !entry.location.needsCoordinateVerify
  const rootEl = entry.marker.getElement()

  rootEl.style.zIndex = isSelected ? '30' : isNational ? '15' : '10'
  entry.marker.setDraggable(editMode && isSelected)
  rootEl.style.cursor = editMode && isSelected ? 'grab' : 'pointer'

  if (editMode && isVerified) {
    entry.verifiedDotEl.classList.remove('hidden')
    entry.verifiedDotEl.classList.add('flex')
  } else {
    entry.verifiedDotEl.classList.add('hidden')
    entry.verifiedDotEl.classList.remove('flex')
  }

  if (isSelected) {
    entry.pinWrapEl.className =
      'relative h-[42px] w-[34px] origin-bottom scale-[1.22] transition-transform duration-150 ease-out'
    entry.pulseEl.classList.remove('hidden')
    entry.tooltipEl.className =
      'pointer-events-none absolute bottom-full mb-3 flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/80 bg-slate-900/95 px-2.5 py-1 text-xs font-semibold text-white shadow-lg opacity-100 translate-y-0 transition-all duration-150'
  } else {
    entry.pinWrapEl.className =
      'relative h-[42px] w-[34px] origin-bottom transition-transform duration-150 ease-out group-hover:scale-[1.12]'
    entry.pulseEl.classList.add('hidden')
    entry.tooltipEl.className =
      'pointer-events-none absolute bottom-full mb-2 flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/75 bg-slate-900/95 px-2.5 py-1 text-xs font-medium text-white shadow-md opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-150'
  }
}

export const MapView = memo(
  forwardRef<MapViewHandle, MapViewProps>(function MapView(
    {
      locations,
      baseMap,
      selectedLocationId,
      editMode = false,
      activeRoute = null,
      routeOrigin = null,
      pickOriginMode = false,
      routeFollowCar = false,
      routeReplayNonce = 0,
      onSelectLocation,
      onUpdateCoordinate,
      onPickRouteOrigin,
      onTiltedChange,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null)
    const mapRef = useRef<MapLibreMap | null>(null)
    const originMarkerRef = useRef<Marker | null>(null)
    const vehicleMarkerRef = useRef<Marker | null>(null)
    const routeBadgeMarkerRef = useRef<Marker | null>(null)
    const car3dLayerRef = useRef<Car3DLayer | null>(null)
    const targetZoomRef = useRef<number | null>(null)
    const lastTiltedRef = useRef<boolean>(DEFAULT_MAP_VIEW.pitch > 8)
    const isStyleReadyRef = useRef(false)
    const baseMapRef = useRef<BaseMapType>(baseMap)
    const activeRouteRef = useRef<RouteResult | null>(activeRoute)
    const routeFollowCarRef = useRef<boolean>(routeFollowCar)
    const selectedIdRef = useRef<string | null>(selectedLocationId)
    const editModeRef = useRef<boolean>(editMode)
    const pickOriginModeRef = useRef<boolean>(pickOriginMode)
    const markersRef = useRef<Map<string, MarkerEntry>>(new Map())
    const onSelectRef = useRef(onSelectLocation)
    const onUpdateCoordRef = useRef(onUpdateCoordinate)
    const onPickRouteOriginRef = useRef(onPickRouteOrigin)
    const onTiltedChangeRef = useRef(onTiltedChange)

    useEffect(() => {
      onSelectRef.current = onSelectLocation
    }, [onSelectLocation])

    useEffect(() => {
      onUpdateCoordRef.current = onUpdateCoordinate
    }, [onUpdateCoordinate])

    useEffect(() => {
      onPickRouteOriginRef.current = onPickRouteOrigin
    }, [onPickRouteOrigin])

    useEffect(() => {
      onTiltedChangeRef.current = onTiltedChange
    }, [onTiltedChange])

    useEffect(() => {
      baseMapRef.current = baseMap
    }, [baseMap])

    useEffect(() => {
      activeRouteRef.current = activeRoute
    }, [activeRoute])

    useEffect(() => {
      routeFollowCarRef.current = routeFollowCar
    }, [routeFollowCar])

    useEffect(() => {
      selectedIdRef.current = selectedLocationId
    }, [selectedLocationId])

    useEffect(() => {
      editModeRef.current = editMode
    }, [editMode])

    useEffect(() => {
      pickOriginModeRef.current = pickOriginMode
    }, [pickOriginMode])

    const applyLayerVisibility = (map: MapLibreMap, mode: BaseMapType) => {
      if (!map.getLayer(STREET_LAYER_ID) || !map.getLayer(SATELLITE_LAYER_ID)) return
      const showSatellite = mode === 'satellite'
      map.setLayoutProperty(STREET_LAYER_ID, 'visibility', showSatellite ? 'none' : 'visible')
      map.setLayoutProperty(SATELLITE_LAYER_ID, 'visibility', showSatellite ? 'visible' : 'none')
      map.triggerRepaint()
    }

    const smoothZoomBy = (delta: number) => {
      const map = mapRef.current
      if (!map) return
      const currentBase = targetZoomRef.current ?? map.getZoom()
      const nextZoom = Math.min(19, Math.max(5, currentBase + delta))
      targetZoomRef.current = nextZoom

      map.easeTo({
        center: map.getCenter(),
        zoom: nextZoom,
        duration: 520,
        easing: easeOutCubic,
        essential: true,
      })
    }

    useImperativeHandle(ref, () => ({
      zoomIn: () => {
        smoothZoomBy(1)
      },
      zoomOut: () => {
        smoothZoomBy(-1)
      },
      toggleTilt: () => {
        const map = mapRef.current
        if (!map) return
        const isTilted = map.getPitch() > 8
        map.easeTo({
          center: map.getCenter(),
          pitch: isTilted ? 0 : 52,
          duration: 680,
          easing: easeOutCubic,
          essential: true,
        })
      },
      resetNorth: () => {
        mapRef.current?.easeTo({
          bearing: 0,
          pitch: 0,
          duration: 620,
          easing: easeOutCubic,
        })
      },
      resetOverview: () => {
        mapRef.current?.flyTo({
          center: DEFAULT_MAP_VIEW.center,
          zoom: DEFAULT_MAP_VIEW.zoom,
          pitch: DEFAULT_MAP_VIEW.pitch,
          bearing: DEFAULT_MAP_VIEW.bearing,
          duration: 1100,
          essential: true,
        })
      },
      flyToLocation: (location: LocationItem) => {
        mapRef.current?.flyTo({
          center: [location.coordinates.lng, location.coordinates.lat],
          zoom: 16,
          pitch: 45,
          duration: 1200,
          essential: true,
        })
      },
      flyToForEdit: (location: LocationItem) => {
        mapRef.current?.flyTo({
          center: [location.coordinates.lng, location.coordinates.lat],
          zoom: 17,
          pitch: 0,
          bearing: 0,
          duration: 950,
          essential: true,
        })
      },
      fitLocations: (targetLocations: LocationItem[]) => {
        const map = mapRef.current
        if (!map || targetLocations.length === 0) return

        if (targetLocations.length === 1) {
          const single = targetLocations[0]
          map.flyTo({
            center: [single.coordinates.lng, single.coordinates.lat],
            zoom: 15.2,
            pitch: 35,
            duration: 1000,
            essential: true,
          })
          return
        }

        const bounds = new LngLatBounds()
        targetLocations.forEach((loc) => {
          bounds.extend([loc.coordinates.lng, loc.coordinates.lat])
        })

        const isCompactScreen = window.innerWidth < 768
        map.fitBounds(bounds, {
          padding: isCompactScreen
            ? { top: 130, bottom: 90, left: 48, right: 64 }
            : { top: 96, bottom: 96, left: 100, right: 100 },
          maxZoom: 15.2,
          pitch: 25,
          duration: 950,
          essential: true,
        })
      },
      fitRouteCoordinates: (coordinates: [number, number][]) => {
        const map = mapRef.current
        if (!map || coordinates.length < 2) return

        const bounds = new LngLatBounds()
        coordinates.forEach((coord) => bounds.extend(coord))

        const isCompactScreen = window.innerWidth < 768
        map.fitBounds(bounds, {
          padding: isCompactScreen
            ? { top: 120, bottom: 165, left: 36, right: 56 }
            : { top: 96, bottom: 96, left: 420, right: 110 },
          maxZoom: 16.2,
          pitch: 25,
          duration: 950,
          essential: true,
        })
      },
      replayRouteVehicle: () => {
        car3dLayerRef.current?.replay()
      },
    }))

    // Khởi tạo MapLibre GL JS 1 lần duy nhất + cập nhật HUD trực tiếp qua rAF (0 React re-render)
    useEffect(() => {
      const container = containerRef.current
      if (!container) return

      const markersMap = markersRef.current
      const scaleSlot = document.getElementById('heritage-scale-slot')

      const map = new MapLibreMap({
        container,
        style: BASE_MAP_STYLE,
        center: DEFAULT_MAP_VIEW.center,
        zoom: DEFAULT_MAP_VIEW.zoom,
        pitch: DEFAULT_MAP_VIEW.pitch,
        bearing: DEFAULT_MAP_VIEW.bearing,
        maxPitch: 65,
        fadeDuration: 140,
        maxTileCacheSize: 120,
        attributionControl: false,
      })

      map.addControl(new AttributionControl({ compact: true }), 'bottom-right')

      const scaleControl = new ScaleControl({ maxWidth: 100, unit: 'metric' })
      let mountedScaleEl: HTMLElement | null = null
      if (scaleSlot) {
        mountedScaleEl = scaleControl.onAdd(map)
        scaleSlot.replaceChildren(mountedScaleEl)
      } else {
        map.addControl(scaleControl, 'bottom-left')
      }

      mapRef.current = map
      isStyleReadyRef.current = false

      // Cập nhật trực tiếp zoom, la bàn và tọa độ chuột qua rAF -> 0 re-render React
      let zoomRafId: number | null = null
      let rotateRafId: number | null = null
      let mouseRafId: number | null = null
      let latestMouseLat = DEFAULT_MAP_VIEW.center[1]
      let latestMouseLng = DEFAULT_MAP_VIEW.center[0]

      const updateZoomHud = () => {
        zoomRafId = null
        const zoomEl = document.getElementById('heritage-zoom-readout')
        if (zoomEl) {
          zoomEl.textContent = map.getZoom().toFixed(1)
        }
      }

      const updateCompassHud = () => {
        rotateRafId = null
        const compassEl = document.getElementById('heritage-compass-needle')
        if (compassEl) {
          compassEl.style.transform = `rotate(${-map.getBearing()}deg)`
        }
      }

      const updateMouseHud = () => {
        mouseRafId = null
        const coordsEl = document.getElementById('heritage-mouse-coords')
        if (coordsEl) {
          coordsEl.textContent = `${latestMouseLat.toFixed(5)}, ${latestMouseLng.toFixed(5)}`
        }
      }

      const handleStyleLoad = () => {
        isStyleReadyRef.current = true
        applyLayerVisibility(map, baseMapRef.current)
      }

      const handleLoad = () => {
        isStyleReadyRef.current = true
        applyLayerVisibility(map, baseMapRef.current)
        updateZoomHud()
        updateCompassHud()
        const tilted = map.getPitch() > 8
        lastTiltedRef.current = tilted
        onTiltedChangeRef.current?.(tilted)
      }

      const handleZoom = () => {
        if (zoomRafId === null) {
          zoomRafId = window.requestAnimationFrame(updateZoomHud)
        }
      }

      const handleZoomEnd = () => {
        targetZoomRef.current = null
        updateZoomHud()
      }

      const handleRotate = () => {
        if (rotateRafId === null) {
          rotateRafId = window.requestAnimationFrame(updateCompassHud)
        }
      }

      const handlePitch = () => {
        const isTilted = map.getPitch() > 8
        if (isTilted !== lastTiltedRef.current) {
          lastTiltedRef.current = isTilted
          onTiltedChangeRef.current?.(isTilted)
        }
      }

      const handleMouseMove = (event: MapMouseEvent) => {
        latestMouseLat = event.lngLat.lat
        latestMouseLng = event.lngLat.lng
        if (mouseRafId === null) {
          mouseRafId = window.requestAnimationFrame(updateMouseHud)
        }
      }

      map.on('style.load', handleStyleLoad)
      map.on('load', handleLoad)
      map.on('rotate', handleRotate)
      map.on('zoom', handleZoom)
      map.on('zoomend', handleZoomEnd)
      map.on('pitch', handlePitch)
      map.on('mousemove', handleMouseMove)

      return () => {
        if (zoomRafId !== null) window.cancelAnimationFrame(zoomRafId)
        if (rotateRafId !== null) window.cancelAnimationFrame(rotateRafId)
        if (mouseRafId !== null) window.cancelAnimationFrame(mouseRafId)
        map.off('style.load', handleStyleLoad)
        map.off('load', handleLoad)
        map.off('rotate', handleRotate)
        map.off('zoom', handleZoom)
        map.off('zoomend', handleZoomEnd)
        map.off('pitch', handlePitch)
        map.off('mousemove', handleMouseMove)
        if (mountedScaleEl) {
          scaleControl.onRemove()
          if (mountedScaleEl.parentNode) {
            mountedScaleEl.parentNode.removeChild(mountedScaleEl)
          }
        }
        originMarkerRef.current?.remove()
        originMarkerRef.current = null
        vehicleMarkerRef.current?.remove()
        vehicleMarkerRef.current = null
        routeBadgeMarkerRef.current?.remove()
        routeBadgeMarkerRef.current = null
        car3dLayerRef.current = null
        markersMap.forEach(({ marker }) => marker.remove())
        markersMap.clear()
        map.remove()
        mapRef.current = null
        isStyleReadyRef.current = false
      }
    }, [])

    // Chuyển đổi lớp bản đồ nền bằng setLayoutProperty (không chờ sự kiện load chậm)
    useEffect(() => {
      const map = mapRef.current
      if (!map) return
      if (map.getLayer(STREET_LAYER_ID) && map.getLayer(SATELLITE_LAYER_ID)) {
        applyLayerVisibility(map, baseMap)
      } else {
        map.once('style.load', () => {
          applyLayerVisibility(map, baseMapRef.current)
        })
      }
    }, [baseMap])

    // Vẽ tuyến đường xanh đậm + chạy xe ô tô 3D trực tiếp trong WebGL (Car3DLayer)
    useEffect(() => {
      const map = mapRef.current
      if (!map) return

      const hasValidRoute =
        !editMode && activeRoute !== null && activeRoute.coordinates.length >= 2

      if (!hasValidRoute) {
        if (car3dLayerRef.current) {
          car3dLayerRef.current.setFollowCamera(false)
          car3dLayerRef.current.setPlaying(false)
          car3dLayerRef.current.setVisible(false)
        }
        return
      }

      const isDriving = activeRoute.mode === 'driving'
      let cancelled = false

      const syncLayer = (layer: Car3DLayer) => {
        if (!map.getLayer(layer.id)) {
          map.addLayer(layer)
        }
        layer.setVisible(true)
        layer.setShowCar(isDriving)
        layer.setPath(activeRoute.coordinates, {
          loop: false,
          mode: activeRoute.mode,
        })
        layer.setPlaying(isDriving)
        layer.setFollowCamera(isDriving && routeFollowCarRef.current)
      }

      const mountOrSync = () => {
        if (cancelled) return
        if (car3dLayerRef.current) {
          syncLayer(car3dLayerRef.current)
          return
        }
        void import('./Car3DLayer').then(({ Car3DLayer: Car3DLayerClass }) => {
          if (cancelled || !mapRef.current) return
          const layer = new Car3DLayerClass()
          car3dLayerRef.current = layer
          syncLayer(layer)
        })
      }

      if (map.isStyleLoaded() || isStyleReadyRef.current) {
        mountOrSync()
      } else {
        map.once('style.load', mountOrSync)
      }

      return () => {
        cancelled = true
      }
    }, [activeRoute, editMode])

    // Bật/tắt camera bám theo xe 3D không làm reset vị trí xe
    useEffect(() => {
      const layer = car3dLayerRef.current
      if (!layer || !activeRoute || activeRoute.mode !== 'driving' || editMode) return
      layer.setFollowCamera(routeFollowCar)
    }, [routeFollowCar, activeRoute, editMode])

    // Thẻ thời gian/km ngay giữa tuyến + biểu tượng đi bộ (chế độ lái xe dùng mô hình xe 3D Three.js)
    useEffect(() => {
      const map = mapRef.current
      vehicleMarkerRef.current?.remove()
      vehicleMarkerRef.current = null
      routeBadgeMarkerRef.current?.remove()
      routeBadgeMarkerRef.current = null

      if (!map || !activeRoute || activeRoute.coordinates.length < 2) return

      const { segments, totalLength } = buildRouteMetrics(activeRoute.coordinates)
      if (segments.length === 0 || totalLength <= 0) return

      // Tính tọa độ chính giữa tuyến đường (50% chiều dài) để gắn thẻ xanh đậm thời gian + km
      const halfDist = totalLength * 0.5
      let midSeg = segments[Math.floor(segments.length / 2)]
      for (const seg of segments) {
        if (seg.cumStart + seg.length >= halfDist) {
          midSeg = seg
          break
        }
      }
      const midT =
        midSeg.length > 0
          ? Math.min(1, Math.max(0, (halfDist - midSeg.cumStart) / midSeg.length))
          : 0.5
      const midLng = midSeg.start[0] + (midSeg.end[0] - midSeg.start[0]) * midT
      const midLat = midSeg.start[1] + (midSeg.end[1] - midSeg.start[1]) * midT

      const badgeMarker = new Marker({
        element: createRouteBadgeElement(activeRoute),
        anchor: 'bottom',
        offset: [0, -10],
      })
        .setLngLat([midLng, midLat])
        .addTo(map)
      routeBadgeMarkerRef.current = badgeMarker

      // Chế độ lái xe đã có mô hình xe ô tô 3D Three.js chạy trực tiếp trên tuyến đường
      if (activeRoute.mode === 'driving') {
        return () => {
          badgeMarker.remove()
          if (routeBadgeMarkerRef.current === badgeMarker) {
            routeBadgeMarkerRef.current = null
          }
        }
      }

      // Chế độ đi bộ giữ biểu tượng người đi bộ nhún nhảy
      const { rootEl, rotateEl } = createWalkingMarkerElement()
      const marker = new Marker({
        element: rootEl,
        anchor: 'center',
      })
        .setLngLat(segments[0].start)
        .addTo(map)
      vehicleMarkerRef.current = marker

      const travelDurationMs = Math.min(10000, Math.max(4500, activeRoute.distanceMeters * 2.2))

      let rafId: number | null = null
      let startTime: number | null = null
      let smoothBearing = segments[0].bearingDeg

      const step = (timestamp: number) => {
        if (startTime === null) startTime = timestamp
        const elapsed = timestamp - startTime
        const linearProgress = Math.min(1, elapsed / travelDurationMs)

        const eased =
          linearProgress < 0.08
            ? (linearProgress / 0.08) * (linearProgress / 0.08) * 0.08
            : linearProgress > 0.92
              ? 1 - ((1 - linearProgress) / 0.08) * ((1 - linearProgress) / 0.08) * 0.08
              : linearProgress

        const targetDist = eased * totalLength

        let lo = 0
        let hi = segments.length - 1
        while (lo < hi) {
          const mid = (lo + hi + 1) >> 1
          if (segments[mid].cumStart <= targetDist) {
            lo = mid
          } else {
            hi = mid - 1
          }
        }

        const seg = segments[lo]
        const segT =
          seg.length > 0 ? Math.min(1, Math.max(0, (targetDist - seg.cumStart) / seg.length)) : 0
        const lng = seg.start[0] + (seg.end[0] - seg.start[0]) * segT
        const lat = seg.start[1] + (seg.end[1] - seg.start[1]) * segT

        marker.setLngLat([lng, lat])

        smoothBearing =
          elapsed < 60 ? seg.bearingDeg : lerpAngleDeg(smoothBearing, seg.bearingDeg, 0.22)
        const displayRotation = smoothBearing - map.getBearing()
        const bobScale = linearProgress < 1 ? 1 + Math.sin(timestamp * 0.012) * 0.06 : 1
        rotateEl.style.transform = `rotate(${displayRotation.toFixed(1)}deg) scale(${bobScale.toFixed(3)})`

        if (linearProgress < 1) {
          rafId = window.requestAnimationFrame(step)
        } else {
          rafId = null
        }
      }

      rafId = window.requestAnimationFrame(step)

      return () => {
        if (rafId !== null) window.cancelAnimationFrame(rafId)
        marker.remove()
        badgeMarker.remove()
        if (vehicleMarkerRef.current === marker) {
          vehicleMarkerRef.current = null
        }
        if (routeBadgeMarkerRef.current === badgeMarker) {
          routeBadgeMarkerRef.current = null
        }
      }
    }, [activeRoute, routeReplayNonce])

    // Hiển thị ghim điểm xuất phát (A) khi chỉ đường
    useEffect(() => {
      const map = mapRef.current
      if (!map) return

      originMarkerRef.current?.remove()
      originMarkerRef.current = null

      if (!routeOrigin) return

      const el = createOriginMarkerElement(routeOrigin.label)
      originMarkerRef.current = new Marker({
        element: el,
        anchor: 'bottom',
      })
        .setLngLat([routeOrigin.lng, routeOrigin.lat])
        .addTo(map)
    }, [routeOrigin])

    // Bắt sự kiện click lên bản đồ cho chế độ ?edit=1 HOẶC chọn điểm xuất phát chỉ đường
    useEffect(() => {
      const map = mapRef.current
      if (!map || (!editMode && !pickOriginMode)) return

      const handleMapClick = (event: MapMouseEvent) => {
        if (pickOriginModeRef.current) {
          onPickRouteOriginRef.current?.({
            lat: event.lngLat.lat,
            lng: event.lngLat.lng,
          })
          return
        }

        const activeId = selectedIdRef.current
        if (editModeRef.current && activeId) {
          onUpdateCoordRef.current?.(activeId, {
            lat: event.lngLat.lat,
            lng: event.lngLat.lng,
          })
        }
      }

      map.on('click', handleMapClick)
      return () => {
        map.off('click', handleMapClick)
      }
    }, [editMode, pickOriginMode])

    // Đổi con trỏ thành crosshair khi đang chấm tọa độ hoặc chấm điểm xuất phát
    useEffect(() => {
      const map = mapRef.current
      if (!map) return
      const canvas = map.getCanvas()
      canvas.style.cursor =
        pickOriginMode || (editMode && selectedLocationId) ? 'crosshair' : ''
      return () => {
        canvas.style.cursor = ''
      }
    }, [editMode, selectedLocationId, pickOriginMode])

    // Đồng bộ mượt các marker theo danh sách & cập nhật vị trí nếu tọa độ thay đổi
    useEffect(() => {
      const map = mapRef.current
      if (!map) return

      const markersMap = markersRef.current
      const nextIds = new Set(locations.map((loc) => loc.id))

      markersMap.forEach((entry, id) => {
        if (!nextIds.has(id)) {
          entry.marker.remove()
          markersMap.delete(id)
        }
      })

      locations.forEach((location) => {
        const existing = markersMap.get(location.id)
        if (existing) {
          existing.location = location
          existing.marker.setLngLat([location.coordinates.lng, location.coordinates.lat])
          updateMarkerState(existing, location.id === selectedIdRef.current, editModeRef.current)
          return
        }

        const locationId = location.id
        const { rootEl, entry } = createMarkerEntry(location, () => {
          const latest = markersMap.get(locationId)?.location ?? location
          if (pickOriginModeRef.current) {
            onPickRouteOriginRef.current?.({
              lat: latest.coordinates.lat,
              lng: latest.coordinates.lng,
            })
            return
          }
          if (editModeRef.current) {
            map.flyTo({
              center: [latest.coordinates.lng, latest.coordinates.lat],
              zoom: 17,
              pitch: 0,
              bearing: 0,
              duration: 950,
              essential: true,
            })
          } else {
            map.flyTo({
              center: [latest.coordinates.lng, latest.coordinates.lat],
              zoom: 16,
              pitch: 45,
              duration: 1200,
              essential: true,
            })
          }
          onSelectRef.current(latest)
        })

        const marker = new Marker({
          element: rootEl,
          anchor: 'bottom',
        })
          .setLngLat([location.coordinates.lng, location.coordinates.lat])
          .addTo(map)

        marker.on('dragend', () => {
          if (!editModeRef.current) return
          const lngLat = marker.getLngLat()
          onUpdateCoordRef.current?.(locationId, {
            lat: lngLat.lat,
            lng: lngLat.lng,
          })
        })

        const fullEntry: MarkerEntry = { ...entry, marker }
        updateMarkerState(fullEntry, location.id === selectedIdRef.current, editModeRef.current)
        markersMap.set(location.id, fullEntry)
      })
    }, [locations])

    // Cập nhật trạng thái active / draggable cho marker mà không recreate
    useEffect(() => {
      const markersMap = markersRef.current
      markersMap.forEach((entry, id) => {
        updateMarkerState(entry, id === selectedLocationId, editMode)
      })
    }, [selectedLocationId, locations, editMode])

    return (
      <div
        ref={containerRef}
        className="h-full w-full touch-none"
        role="region"
        aria-label="Bản đồ tương tác di sản văn hóa vùng Gò Nổi, Điện Bàn"
      />
    )
  })
)
