import { forwardRef, memo, useEffect, useImperativeHandle, useRef } from 'react'
import {
  AttributionControl,
  type GeoJSONSource,
  LngLatBounds,
  Map as MapLibreMap,
  type MapMouseEvent,
  Marker,
  ScaleControl,
  type StyleSpecification,
} from 'maplibre-gl'
import { CATEGORY_META } from '../../data/categories'
import type { BaseMapType, LocationItem } from '../../types/location'
import type { RoutePoint, RouteResult } from '../../utils/routing'

const DEFAULT_MAP_VIEW = {
  center: [108.202, 15.84] as [number, number],
  zoom: 13.5,
  pitch: 25,
  bearing: 0,
}

const STREET_LAYER_ID = 'osm-street-layer'
const SATELLITE_LAYER_ID = 'esri-satellite-layer'
const ROUTE_SOURCE_ID = 'active-route-source'
const ROUTE_CASING_LAYER_ID = 'active-route-casing'
const ROUTE_LINE_LAYER_ID = 'active-route-line'

const EMPTY_ROUTE_GEOJSON = {
  type: 'FeatureCollection' as const,
  features: [],
}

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
    [ROUTE_SOURCE_ID]: {
      type: 'geojson',
      data: EMPTY_ROUTE_GEOJSON,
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
    {
      id: ROUTE_CASING_LAYER_ID,
      type: 'line',
      source: ROUTE_SOURCE_ID,
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#FFFFFF',
        'line-width': 9,
        'line-opacity': 0.92,
      },
    },
    {
      id: ROUTE_LINE_LAYER_ID,
      type: 'line',
      source: ROUTE_SOURCE_ID,
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#2563EB',
        'line-width': 5,
        'line-opacity': 0.95,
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
}

interface MapViewProps {
  locations: LocationItem[]
  baseMap: BaseMapType
  selectedLocationId: string | null
  editMode?: boolean
  activeRoute?: RouteResult | null
  routeOrigin?: RoutePoint | null
  pickOriginMode?: boolean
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

function createOriginMarkerElement(label: string): HTMLDivElement {
  const rootEl = document.createElement('div')
  rootEl.className = 'heritage-marker-root relative flex flex-col items-center select-none'
  rootEl.style.zIndex = '35'

  const tagEl = document.createElement('div')
  tagEl.textContent = label
  tagEl.className =
    'mb-1 max-w-[180px] truncate rounded-full border border-white/80 bg-[#2563EB] px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-md'

  const dotWrap = document.createElement('div')
  dotWrap.className = 'relative flex h-7 w-7 items-center justify-center'

  const pulseEl = document.createElement('span')
  pulseEl.className =
    'marker-pulse-ring pointer-events-none absolute inset-0 rounded-full bg-[#2563EB]/55'

  const badgeEl = document.createElement('span')
  badgeEl.className =
    'relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#2563EB] text-[11px] font-extrabold text-white shadow-md'
  badgeEl.textContent = 'A'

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
    const targetZoomRef = useRef<number | null>(null)
    const lastTiltedRef = useRef<boolean>(DEFAULT_MAP_VIEW.pitch > 8)
    const isStyleReadyRef = useRef(false)
    const baseMapRef = useRef<BaseMapType>(baseMap)
    const activeRouteRef = useRef<RouteResult | null>(activeRoute)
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

    const applyRouteData = (map: MapLibreMap, route: RouteResult | null) => {
      const source = map.getSource(ROUTE_SOURCE_ID) as GeoJSONSource | undefined
      if (!source) return

      if (!route || route.coordinates.length < 2) {
        source.setData(EMPTY_ROUTE_GEOJSON)
        return
      }

      source.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'LineString',
              coordinates: route.coordinates,
            },
          },
        ],
      })

      if (map.getLayer(ROUTE_LINE_LAYER_ID)) {
        const isWalking = route.mode === 'foot'
        map.setPaintProperty(ROUTE_LINE_LAYER_ID, 'line-color', isWalking ? '#16A34A' : '#2563EB')
        map.setPaintProperty(
          ROUTE_LINE_LAYER_ID,
          'line-dasharray',
          isWalking ? [1.6, 1.4] : [1, 0]
        )
      }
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
            ? { top: 140, bottom: 260, left: 44, right: 56 }
            : { top: 96, bottom: 96, left: 420, right: 110 },
          maxZoom: 16.2,
          pitch: 25,
          duration: 950,
          essential: true,
        })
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
        applyRouteData(map, activeRouteRef.current)
      }

      const handleLoad = () => {
        isStyleReadyRef.current = true
        applyLayerVisibility(map, baseMapRef.current)
        applyRouteData(map, activeRouteRef.current)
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

    // Cập nhật tuyến đường vẽ trên bản đồ
    useEffect(() => {
      const map = mapRef.current
      if (!map || !isStyleReadyRef.current) return
      applyRouteData(map, activeRoute)
    }, [activeRoute])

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
        className="h-full w-full"
        role="region"
        aria-label="Bản đồ tương tác di sản văn hóa vùng Gò Nổi, Điện Bàn"
      />
    )
  })
)
