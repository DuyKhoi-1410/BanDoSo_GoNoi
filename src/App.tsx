import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { CoordinateDraftMap } from './components/Map/CoordinateEditorPanel'
import { MapControls } from './components/Map/MapControls'
import { MapView, type MapViewHandle } from './components/Map/MapView'
import { LocationDrawer } from './components/Panel/LocationDrawer'
import { RoutePanel } from './components/Panel/RoutePanel'
import { SearchFilterBar } from './components/Panel/SearchFilterBar'
import { locationsFull } from './data/locationsFull'
import type { BaseMapType, LocationCategory, LocationItem } from './types/location'
import {
  fetchOsrmRoute,
  type RoutePoint,
  type RouteResult,
  type TravelMode,
} from './utils/routing'

const CoordinateEditorPanel = lazy(() =>
  import('./components/Map/CoordinateEditorPanel').then((mod) => ({
    default: mod.CoordinateEditorPanel,
  }))
)

const LocationDetailModal = lazy(() =>
  import('./components/Modal/LocationDetailModal').then((mod) => ({
    default: mod.LocationDetailModal,
  }))
)

const COORDS_DRAFT_STORAGE_KEY = 'gonoi-heritage-coords-draft-v1'
const FAVORITES_STORAGE_KEY = 'gonoi-heritage-favorites-v1'

function roundCoordinate(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000
}

function detectEditMode(): boolean {
  if (typeof window === 'undefined') return false
  return new URLSearchParams(window.location.search).get('edit') === '1'
}

function loadCoordinateDrafts(): CoordinateDraftMap {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(COORDS_DRAFT_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as CoordinateDraftMap
    }
  } catch {
    // Bỏ qua nếu localStorage bị khóa hoặc dữ liệu hỏng
  }
  return {}
}

function loadFavoriteIds(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === 'string')
    }
  } catch {
    // Bỏ qua nếu localStorage bị khóa
  }
  return []
}

function filterLocationItems(
  items: LocationItem[],
  category: LocationCategory | 'all',
  nationalOnly: boolean,
  favoritesOnly: boolean,
  favoriteIdSet: Set<string>
): LocationItem[] {
  return items.filter((item) => {
    if (category !== 'all' && item.category !== category) return false
    if (nationalOnly && item.rank !== 'Cấp quốc gia') return false
    if (favoritesOnly && !favoriteIdSet.has(item.id)) return false
    return true
  })
}

function locationToRoutePoint(location: LocationItem): RoutePoint {
  return {
    label: location.name,
    lat: location.coordinates.lat,
    lng: location.coordinates.lng,
    kind: 'heritage',
    locationId: location.id,
  }
}

export default function App() {
  const mapViewRef = useRef<MapViewHandle | null>(null)
  const toastTimerRef = useRef<number | null>(null)
  const isEditMode = useMemo(() => detectEditMode(), [])

  const [baseMap, setBaseMap] = useState<BaseMapType>('street')
  const [isTilted, setIsTilted] = useState(true)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null)
  const [isLocatingUser, setIsLocatingUser] = useState(false)

  // Trạng thái nháp tọa độ (chỉ dùng khi ?edit=1)
  const [coordDrafts, setCoordDrafts] = useState<CoordinateDraftMap>(() =>
    isEditMode ? loadCoordinateDrafts() : {}
  )

  // Danh sách ID di tích yêu thích lưu trong localStorage
  const [favoriteIdsList, setFavoriteIdsList] = useState<string[]>(() => loadFavoriteIds())
  const favoriteIdSet = useMemo(() => new Set(favoriteIdsList), [favoriteIdsList])

  // Trạng thái bộ lọc nhóm / xếp hạng / yêu thích
  const [selectedCategory, setSelectedCategory] = useState<LocationCategory | 'all'>('all')
  const [nationalOnly, setNationalOnly] = useState(false)
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [isListOpen, setIsListOpen] = useState(false)

  // Trạng thái di tích đang chọn
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null)
  const [detailLocation, setDetailLocation] = useState<LocationItem | null>(null)

  // Trạng thái chỉ đường trực tiếp trên bản đồ (có xe ô tô 3D chạy theo tuyến)
  const [isRouteOpen, setIsRouteOpen] = useState(false)
  const [routeOrigin, setRouteOrigin] = useState<RoutePoint | null>(null)
  const [routeDestination, setRouteDestination] = useState<RoutePoint | null>(null)
  const [travelMode, setTravelMode] = useState<TravelMode>('driving')
  const [pickOriginMode, setPickOriginMode] = useState(false)
  const [routeFollowCar, setRouteFollowCar] = useState(false)
  const [isLocatingOrigin, setIsLocatingOrigin] = useState(false)
  const [routeRetryNonce, setRouteRetryNonce] = useState(0)
  const [routeReplayNonce, setRouteReplayNonce] = useState(0)
  const [routeFetchState, setRouteFetchState] = useState<{
    key: string
    route: RouteResult | null
    error: string | null
  } | null>(null)

  const currentRouteKey =
    isRouteOpen && routeOrigin && routeDestination
      ? `${routeOrigin.lat},${routeOrigin.lng};${routeDestination.lat},${routeDestination.lng};${travelMode};${routeRetryNonce}`
      : null

  const activeRoute =
    currentRouteKey && routeFetchState?.key === currentRouteKey ? routeFetchState.route : null
  const routeError =
    currentRouteKey && routeFetchState?.key === currentRouteKey ? routeFetchState.error : null
  const isRouting = currentRouteKey !== null && routeFetchState?.key !== currentRouteKey

  const showToast = useCallback((message: string) => {
    setToastMessage(message)
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null)
      toastTimerRef.current = null
    }, 3200)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  // Lưu danh sách yêu thích vào localStorage
  useEffect(() => {
    try {
      if (favoriteIdsList.length === 0) {
        window.localStorage.removeItem(FAVORITES_STORAGE_KEY)
      } else {
        window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favoriteIdsList))
      }
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }, [favoriteIdsList])

  // Tự động lưu nháp tọa độ vào localStorage khi ở chế độ ?edit=1
  useEffect(() => {
    if (!isEditMode) return
    try {
      if (Object.keys(coordDrafts).length === 0) {
        window.localStorage.removeItem(COORDS_DRAFT_STORAGE_KEY)
      } else {
        window.localStorage.setItem(COORDS_DRAFT_STORAGE_KEY, JSON.stringify(coordDrafts))
      }
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage
    }
  }, [isEditMode, coordDrafts])

  // Tự động tính tuyến đường thực tế qua OSRM khi đủ điểm A & B
  useEffect(() => {
    if (!currentRouteKey || !routeOrigin || !routeDestination) return

    const controller = new AbortController()
    const requestKey = currentRouteKey

    fetchOsrmRoute(
      { lat: routeOrigin.lat, lng: routeOrigin.lng },
      { lat: routeDestination.lat, lng: routeDestination.lng },
      travelMode,
      controller.signal
    )
      .then((result) => {
        if (controller.signal.aborted) return
        setRouteFetchState({ key: requestKey, route: result, error: null })
        mapViewRef.current?.fitRouteCoordinates(result.coordinates)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const message =
          error instanceof Error ? error.message : 'Không thể tính đường đi lúc này.'
        setRouteFetchState({ key: requestKey, route: null, error: message })
      })

    return () => controller.abort()
  }, [currentRouteKey, routeOrigin, routeDestination, travelMode])

  // Trong chế độ thường dùng nguyên locationsFull; trong ?edit=1 phủ tọa độ nháp lên
  const effectiveLocations = useMemo(() => {
    if (!isEditMode) return locationsFull
    return locationsFull.map((loc) => {
      const draft = coordDrafts[loc.id]
      if (!draft) return loc
      return {
        ...loc,
        coordinates: {
          lat: draft.lat,
          lng: draft.lng,
        },
        needsCoordinateVerify: !draft.verified,
      }
    })
  }, [isEditMode, coordDrafts])

  const filteredLocations = useMemo(
    () =>
      isEditMode
        ? effectiveLocations
        : filterLocationItems(
            effectiveLocations,
            selectedCategory,
            nationalOnly,
            favoritesOnly,
            favoriteIdSet
          ),
    [isEditMode, effectiveLocations, selectedCategory, nationalOnly, favoritesOnly, favoriteIdSet]
  )

  const selectedLocation = useMemo(
    () => effectiveLocations.find((item) => item.id === selectedLocationId) ?? null,
    [effectiveLocations, selectedLocationId]
  )

  const currentFilteredIndex = useMemo(() => {
    if (!selectedLocationId) return -1
    return filteredLocations.findIndex((item) => item.id === selectedLocationId)
  }, [filteredLocations, selectedLocationId])

  const handleToggleBaseMap = useCallback(() => {
    setBaseMap((prev) => (prev === 'street' ? 'satellite' : 'street'))
  }, [])

  const handleZoomIn = useCallback(() => {
    mapViewRef.current?.zoomIn()
  }, [])

  const handleZoomOut = useCallback(() => {
    mapViewRef.current?.zoomOut()
  }, [])

  const handleToggleTilt = useCallback(() => {
    mapViewRef.current?.toggleTilt()
  }, [])

  const handleResetNorth = useCallback(() => {
    mapViewRef.current?.resetNorth()
  }, [])

  const handleResetOverview = useCallback(() => {
    setSelectedLocationId(null)
    mapViewRef.current?.resetOverview()
  }, [])

  const handleToggleFavorite = useCallback((locationId: string) => {
    setFavoriteIdsList((prev) =>
      prev.includes(locationId) ? prev.filter((id) => id !== locationId) : [...prev, locationId]
    )
  }, [])

  const handleToggleFavoritesOnly = useCallback(() => {
    setFavoritesOnly((prev) => {
      const next = !prev
      if (next && favoriteIdsList.length === 0) {
        showToast('Chưa có di tích đã lưu — bấm hình trái tim trong thẻ di tích để lưu.')
      }
      return next
    })
  }, [favoriteIdsList.length, showToast])

  // Mở chế độ chỉ đường tới 1 di tích cụ thể -> tự động đóng bảng thông tin trượt
  const handleStartRouteToLocation = useCallback((location: LocationItem) => {
    setIsListOpen(false)
    setPickOriginMode(false)
    setRouteFollowCar(false)
    setRouteDestination(locationToRoutePoint(location))
    setSelectedLocationId(null)
    setIsRouteOpen(true)
  }, [])

  const handleCloseRoute = useCallback(() => {
    setIsRouteOpen(false)
    setPickOriginMode(false)
    setRouteFollowCar(false)
    setRouteOrigin(null)
    setRouteFetchState(null)
  }, [])

  const handleToggleRoutePanel = useCallback(() => {
    setIsRouteOpen((prev) => {
      if (prev) {
        setPickOriginMode(false)
        setRouteFollowCar(false)
        setRouteOrigin(null)
        setRouteFetchState(null)
        return false
      }
      setIsListOpen(false)
      if (!routeDestination && selectedLocation) {
        setRouteDestination(locationToRoutePoint(selectedLocation))
      }
      setSelectedLocationId(null)
      return true
    })
  }, [routeDestination, selectedLocation])

  const requestUserLocation = useCallback(
    (onSuccess?: (coords: { lat: number; lng: number }) => void, onError?: () => void) => {
      if (!navigator.geolocation) {
        showToast('Trình duyệt không hỗ trợ lấy vị trí GPS.')
        onError?.()
        return
      }
      setIsLocatingUser(true)
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = {
            lat: roundCoordinate(position.coords.latitude),
            lng: roundCoordinate(position.coords.longitude),
          }
          setIsLocatingUser(false)
          setUserLocation(coords)
          onSuccess?.(coords)
        },
        (error) => {
          setIsLocatingUser(false)
          if (error.code === error.PERMISSION_DENIED) {
            showToast('Bạn đã từ chối quyền truy cập vị trí GPS.')
          } else {
            showToast('Không thể xác định vị trí GPS lúc này. Vui lòng thử lại.')
          }
          onError?.()
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      )
    },
    [showToast]
  )

  const handleUseCurrentLocationAsOrigin = useCallback(() => {
    if (!navigator.geolocation) {
      showToast('Trình duyệt không hỗ trợ lấy vị trí GPS.')
      return
    }
    setPickOriginMode(false)
    setIsLocatingOrigin(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = roundCoordinate(position.coords.latitude)
        const lng = roundCoordinate(position.coords.longitude)
        setIsLocatingOrigin(false)
        setUserLocation({ lat, lng })
        setRouteOrigin({
          label: 'Vị trí của bạn',
          lat,
          lng,
          kind: 'gps',
        })
      },
      (error) => {
        setIsLocatingOrigin(false)
        if (error.code === error.PERMISSION_DENIED) {
          showToast('Bạn đã từ chối quyền vị trí. Hãy chọn "Chấm trên bản đồ" hoặc chọn 1 di tích.')
        } else {
          showToast('Không lấy được vị trí GPS lúc này. Bạn có thể chấm trực tiếp trên bản đồ.')
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    )
  }, [showToast])

  const handlePickRouteOrigin = useCallback((coords: { lat: number; lng: number }) => {
    const lat = roundCoordinate(coords.lat)
    const lng = roundCoordinate(coords.lng)
    setRouteOrigin({
      label: `Điểm đã chấm (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
      lat,
      lng,
      kind: 'custom',
    })
    setPickOriginMode(false)
  }, [])

  const handleSwapRoutePoints = useCallback(() => {
    if (!routeOrigin || !routeDestination) return
    setRouteOrigin(routeDestination)
    setRouteDestination(routeOrigin)
  }, [routeOrigin, routeDestination])

  // Chọn từ Marker trên bản đồ (MapView đã gọi flyTo / flyToForEdit)
  const handleSelectFromMap = useCallback((location: LocationItem) => {
    setSelectedLocationId(location.id)
    if (window.innerWidth < 768) {
      setIsListOpen(false)
    }
  }, [])

  // Chọn từ kết quả tìm kiếm địa điểm -> tự mở lại ghim nếu đang bị bộ lọc ẩn và bay thẳng tới
  const handleSelectSearchResult = useCallback(
    (location: LocationItem) => {
      if (selectedCategory !== 'all' && location.category !== selectedCategory) {
        setSelectedCategory('all')
      }
      if (nationalOnly && location.rank !== 'Cấp quốc gia') {
        setNationalOnly(false)
      }
      if (favoritesOnly && !favoriteIdSet.has(location.id)) {
        setFavoritesOnly(false)
      }
      setSelectedLocationId(location.id)
      setIsListOpen(false)
      mapViewRef.current?.flyToLocation(location)
    },
    [selectedCategory, nationalOnly, favoritesOnly, favoriteIdSet]
  )

  // Chọn từ Danh sách thẻ ở chế độ xem thường
  const handleSelectFromList = useCallback((location: LocationItem) => {
    setSelectedLocationId(location.id)
    mapViewRef.current?.flyToLocation(location)
    if (window.innerWidth < 768) {
      setIsListOpen(false)
    }
  }, [])

  // Chọn từ CoordinateEditorPanel ở chế độ ?edit=1 (zoom 17, pitch 0 nhìn thẳng từ trên xuống)
  const handleSelectForEdit = useCallback((location: LocationItem) => {
    setSelectedLocationId(location.id)
    mapViewRef.current?.flyToForEdit(location)
  }, [])

  // Cập nhật tọa độ khi kéo thả marker hoặc click trực tiếp lên bản đồ trong ?edit=1
  const handleUpdateCoordinate = useCallback(
    (locationId: string, coords: { lat: number; lng: number }) => {
      setCoordDrafts((prev) => ({
        ...prev,
        [locationId]: {
          lat: roundCoordinate(coords.lat),
          lng: roundCoordinate(coords.lng),
          verified: true,
        },
      }))
    },
    []
  )

  const handleMarkVerified = useCallback((location: LocationItem) => {
    setCoordDrafts((prev) => ({
      ...prev,
      [location.id]: {
        lat: roundCoordinate(location.coordinates.lat),
        lng: roundCoordinate(location.coordinates.lng),
        verified: true,
      },
    }))
  }, [])

  const handleUndoLocation = useCallback((locationId: string) => {
    setCoordDrafts((prev) => {
      if (!(locationId in prev)) return prev
      const next = { ...prev }
      delete next[locationId]
      return next
    })
  }, [])

  const handleClearAllDrafts = useCallback(() => {
    setCoordDrafts({})
  }, [])

  const handleResetFilters = useCallback(() => {
    setSelectedCategory('all')
    setNationalOnly(false)
    setFavoritesOnly(false)
    mapViewRef.current?.resetOverview()
  }, [])

  const handlePrevLocation = useCallback(() => {
    if (filteredLocations.length <= 1) return
    const nextIndex =
      currentFilteredIndex <= 0 ? filteredLocations.length - 1 : currentFilteredIndex - 1
    const target = filteredLocations[nextIndex]
    setSelectedLocationId(target.id)
    mapViewRef.current?.flyToLocation(target)
  }, [filteredLocations, currentFilteredIndex])

  const handleNextLocation = useCallback(() => {
    if (filteredLocations.length <= 1) return
    const nextIndex =
      currentFilteredIndex < 0 || currentFilteredIndex >= filteredLocations.length - 1
        ? 0
        : currentFilteredIndex + 1
    const target = filteredLocations[nextIndex]
    setSelectedLocationId(target.id)
    mapViewRef.current?.flyToLocation(target)
  }, [filteredLocations, currentFilteredIndex])

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#F1ECE4]">
      {/* Bản đồ nền tương tác tràn màn hình */}
      <MapView
        ref={mapViewRef}
        locations={filteredLocations}
        baseMap={baseMap}
        selectedLocationId={selectedLocationId}
        editMode={isEditMode}
        activeRoute={isEditMode ? null : activeRoute}
        routeOrigin={isEditMode ? null : routeOrigin}
        pickOriginMode={!isEditMode && pickOriginMode}
        routeFollowCar={!isEditMode && routeFollowCar}
        routeReplayNonce={routeReplayNonce}
        onSelectLocation={handleSelectFromMap}
        onUpdateCoordinate={isEditMode ? handleUpdateCoordinate : undefined}
        onPickRouteOrigin={handlePickRouteOrigin}
        onTiltedChange={setIsTilted}
      />

      {isEditMode ? (
        /* Chế độ hiệu chỉnh tọa độ ẩn (?edit=1) — chỉ tải bundle khi truy cập ?edit=1 */
        <Suspense fallback={null}>
          <CoordinateEditorPanel
            locations={effectiveLocations}
            drafts={coordDrafts}
            selectedLocationId={selectedLocationId}
            baseMap={baseMap}
            onSelectLocation={handleSelectForEdit}
            onSwitchToSatellite={() => setBaseMap('satellite')}
            onUndoLocation={handleUndoLocation}
            onClearAllDrafts={handleClearAllDrafts}
            onMarkVerified={handleMarkVerified}
          />
        </Suspense>
      ) : (
        /* Giao diện cổng bản đồ số nổi hiện đại */
        <>
          <SearchFilterBar
            allLocations={effectiveLocations}
            selectedCategory={selectedCategory}
            nationalOnly={nationalOnly}
            favoritesOnly={favoritesOnly}
            favoriteIds={favoriteIdSet}
            filteredLocations={filteredLocations}
            totalCount={locationsFull.length}
            selectedLocationId={selectedLocationId}
            isListOpen={isListOpen}
            userLocation={userLocation}
            isLocatingUser={isLocatingUser}
            onRequestUserLocation={requestUserLocation}
            onCategoryChange={setSelectedCategory}
            onNationalOnlyChange={setNationalOnly}
            onResetOverview={handleResetOverview}
            onResetFilters={handleResetFilters}
            onToggleList={() => {
              setIsRouteOpen(false)
              setPickOriginMode(false)
              setIsListOpen((prev) => !prev)
            }}
            onCloseList={() => setIsListOpen(false)}
            onSelectLocation={handleSelectFromList}
            onSelectSearchResult={handleSelectSearchResult}
          />

          {/* Bảng hướng dẫn chỉ đường trực tiếp trên bản đồ */}
          <RoutePanel
            isOpen={isRouteOpen}
            locations={effectiveLocations}
            origin={routeOrigin}
            destination={routeDestination}
            travelMode={travelMode}
            pickOriginMode={pickOriginMode}
            isLocatingOrigin={isLocatingOrigin}
            isRouting={isRouting}
            routeError={routeError}
            activeRoute={activeRoute}
            followCar={routeFollowCar}
            onClose={handleCloseRoute}
            onSelectOriginLocation={(loc) => {
              setPickOriginMode(false)
              setRouteOrigin(locationToRoutePoint(loc))
            }}
            onSelectDestinationLocation={(loc) => {
              setRouteDestination(locationToRoutePoint(loc))
            }}
            onUseCurrentLocation={handleUseCurrentLocationAsOrigin}
            onTogglePickOriginMode={() => setPickOriginMode((prev) => !prev)}
            onToggleFollowCar={() => setRouteFollowCar((prev) => !prev)}
            onReplayRoute={() => {
              mapViewRef.current?.replayRouteVehicle()
              setRouteReplayNonce((n) => n + 1)
            }}
            onSwapPoints={handleSwapRoutePoints}
            onTravelModeChange={(mode) => {
              setTravelMode(mode)
              if (mode === 'foot') setRouteFollowCar(false)
            }}
            onFitRoute={() => {
              setRouteFollowCar(false)
              if (activeRoute) {
                mapViewRef.current?.fitRouteCoordinates(activeRoute.coordinates)
              }
            }}
            onRetryRoute={() => setRouteRetryNonce((n) => n + 1)}
          />

          <LocationDrawer
            location={selectedLocation}
            totalFiltered={filteredLocations.length}
            isFavorite={selectedLocation ? favoriteIdSet.has(selectedLocation.id) : false}
            userLocation={userLocation}
            onToggleFavorite={handleToggleFavorite}
            onStartRoute={handleStartRouteToLocation}
            onClose={() => setSelectedLocationId(null)}
            onOpenDetail={setDetailLocation}
            onPrev={handlePrevLocation}
            onNext={handleNextLocation}
          />

          {detailLocation && (
            <Suspense fallback={null}>
              <LocationDetailModal
                location={detailLocation}
                onClose={() => setDetailLocation(null)}
                onStartRoute={handleStartRouteToLocation}
              />
            </Suspense>
          )}
        </>
      )}

      {/* Cột nút nổi bên phải & thanh thông tin góc dưới (Scale, Lat/Lng, Bộ đếm, La bàn) */}
      <MapControls
        baseMap={baseMap}
        isTilted={isTilted}
        filteredCount={filteredLocations.length}
        totalCount={locationsFull.length}
        isRouteOpen={isRouteOpen}
        favoritesOnly={favoritesOnly}
        favoritesCount={favoriteIdsList.length}
        isDrawerOpen={!isEditMode && selectedLocation !== null}
        editMode={isEditMode}
        onToggleBaseMap={handleToggleBaseMap}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onToggleTilt={handleToggleTilt}
        onResetNorth={handleResetNorth}
        onToggleRoute={handleToggleRoutePanel}
        onToggleFavoritesOnly={handleToggleFavoritesOnly}
      />

      {/* Thông báo nhanh gọn */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            key="portal-toast"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.2 }}
            role="status"
            className="pointer-events-none fixed bottom-16 left-1/2 z-40 -translate-x-1/2 rounded-md border border-[#44403C] bg-[#1C1917] px-4 py-2 text-xs font-medium text-[#FAF8F5] shadow-[0_4px_16px_rgba(28,25,23,0.22)]"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}
