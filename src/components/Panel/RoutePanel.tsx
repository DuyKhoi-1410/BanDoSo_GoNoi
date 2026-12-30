import { memo, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  ArrowUp,
  ArrowUpDown,
  Car,
  ChevronDown,
  ChevronUp,
  CornerUpLeft,
  CornerUpRight,
  ExternalLink,
  Flag,
  Focus,
  Footprints,
  Loader2,
  LocateFixed,
  MousePointerClick,
  Navigation,
  RotateCcw,
  Route,
  Video,
  X,
} from 'lucide-react'
import type { LocationItem } from '../../types/location'
import {
  formatDistance,
  formatDuration,
  type RoutePoint,
  type RouteResult,
  type RouteStep,
  type TravelMode,
} from '../../utils/routing'

interface RoutePanelProps {
  isOpen: boolean
  locations: LocationItem[]
  origin: RoutePoint | null
  destination: RoutePoint | null
  travelMode: TravelMode
  pickOriginMode: boolean
  isLocatingOrigin: boolean
  isRouting: boolean
  routeError: string | null
  activeRoute: RouteResult | null
  followCar: boolean
  onClose: () => void
  onSelectOriginLocation: (location: LocationItem) => void
  onSelectDestinationLocation: (location: LocationItem) => void
  onUseCurrentLocation: () => void
  onTogglePickOriginMode: () => void
  onToggleFollowCar: () => void
  onReplayRoute: () => void
  onSwapPoints: () => void
  onTravelModeChange: (mode: TravelMode) => void
  onFitRoute: () => void
  onRetryRoute: () => void
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  )

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  return isDesktop
}

function StepIcon({ step }: { step: RouteStep }) {
  if (step.maneuverType === 'arrive') {
    return <Flag className="h-4 w-4 text-[#8B1E24]" />
  }
  if (step.maneuverType === 'depart') {
    return <Navigation className="h-4 w-4 text-[#264673]" />
  }
  if (step.modifier === 'uturn') {
    return <RotateCcw className="h-4 w-4 text-[#9A6B2F]" />
  }
  if (step.modifier?.includes('left')) {
    return <CornerUpLeft className="h-4 w-4 text-[#57534E]" />
  }
  if (step.modifier?.includes('right')) {
    return <CornerUpRight className="h-4 w-4 text-[#57534E]" />
  }
  return <ArrowUp className="h-4 w-4 text-[#57534E]" />
}

export const RoutePanel = memo(function RoutePanel({
  isOpen,
  locations,
  origin,
  destination,
  travelMode,
  pickOriginMode,
  isLocatingOrigin,
  isRouting,
  routeError,
  activeRoute,
  followCar,
  onClose,
  onSelectOriginLocation,
  onSelectDestinationLocation,
  onUseCurrentLocation,
  onTogglePickOriginMode,
  onToggleFollowCar,
  onReplayRoute,
  onSwapPoints,
  onTravelModeChange,
  onFitRoute,
  onRetryRoute,
}: RoutePanelProps) {
  const isDesktop = useIsDesktop()
  const [mobileOverride, setMobileOverride] = useState<'auto' | 'expanded' | 'collapsed'>('auto')

  const googleMapsUrl =
    origin && destination
      ? `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${destination.lat},${destination.lng}&travelmode=${travelMode === 'foot' ? 'walking' : 'driving'}`
      : destination
        ? `https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}`
        : null

  // Trên điện thoại: tự thu gọn khi đang chờ chấm điểm trên bản đồ hoặc khi đã có tuyến đường
  const isMobileCompactPick = !isDesktop && pickOriginMode
  const isMobileCompactRoute =
    !isDesktop &&
    !pickOriginMode &&
    activeRoute !== null &&
    (mobileOverride === 'collapsed' || mobileOverride === 'auto')

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          key="in-map-route-panel"
          initial={isDesktop ? { x: -390, opacity: 0.7 } : { y: '100%', opacity: 0.85 }}
          animate={isDesktop ? { x: 0, opacity: 1 } : { y: 0, opacity: 1 }}
          exit={isDesktop ? { x: -390, opacity: 0 } : { y: '100%', opacity: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          aria-label="Hướng dẫn chỉ đường trên bản đồ"
          className={[
            'pointer-events-auto fixed z-30 flex flex-col overflow-hidden border border-[#E2DDD5] bg-[#FAF8F5] shadow-[0_6px_26px_rgba(28,25,23,0.14)]',
            isDesktop
              ? 'top-[122px] left-3 max-h-[calc(100dvh-176px)] w-[372px] rounded-lg'
              : 'inset-x-0 bottom-0 max-h-[78dvh] rounded-t-lg border-b-0 pb-[env(safe-area-inset-bottom,0px)]',
          ].join(' ')}
        >
          {/* Chế độ Mobile: đang chờ chạm chấm điểm A trực tiếp lên bản đồ */}
          {isMobileCompactPick ? (
            <div className="flex items-center justify-between gap-2.5 bg-[#F4EFE7] px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#9A6B2F] text-[#FAF8F5]">
                  <MousePointerClick className="h-4 w-4" />
                </span>
                <p className="text-xs leading-snug font-medium text-[#1C1917]">
                  Chạm vào bất kỳ vị trí nào trên bản đồ để đặt làm điểm xuất phát (A)
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileOverride('expanded')
                  onTogglePickOriginMode()
                }}
                className="shrink-0 cursor-pointer rounded-md border border-[#E2DDD5] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1917]"
              >
                Hủy
              </button>
            </div>
          ) : isMobileCompactRoute && activeRoute ? (
            /* Chế độ Mobile thu gọn khi đã có tuyến đường */
            <div className="px-4 pt-2 pb-3.5">
              <div className="mb-2 flex justify-center">
                <span className="h-1 w-10 rounded-sm bg-[#C7BEB2]" />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="font-serif text-lg font-bold text-[#1C1917]">
                      {formatDuration(activeRoute.durationSeconds)}
                    </span>
                    <span className="text-sm font-semibold text-[#8B1E24]">
                      ({formatDistance(activeRoute.distanceMeters)})
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-[#57534E]">
                    {origin?.label} → {destination?.label}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Đóng chỉ đường"
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#E2DDD5] bg-white text-[#57534E]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-2.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onReplayRoute}
                  className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[#8B1E24] px-3 text-xs font-medium text-[#FAF8F5]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Chạy lại</span>
                </button>

                {travelMode === 'driving' && (
                  <button
                    type="button"
                    onClick={onToggleFollowCar}
                    aria-pressed={followCar}
                    className={[
                      'inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-md border px-3 text-xs font-medium',
                      followCar
                        ? 'border-[#9A6B2F] bg-[#9A6B2F] text-[#FAF8F5]'
                        : 'border-[#E2DDD5] bg-white text-[#1C1917]',
                    ].join(' ')}
                  >
                    <Video className="h-3.5 w-3.5" />
                    <span>Bám xe</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setMobileOverride('expanded')}
                  className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-md border border-[#E2DDD5] bg-white px-3 text-xs font-medium text-[#57534E]"
                >
                  <span>Chi tiết</span>
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            /* Chế độ đầy đủ (Desktop hoặc Mobile mở rộng) */
            <>
              {/* Header biên tập di sản */}
              <div className="flex shrink-0 items-center justify-between border-t-4 border-t-[#8B1E24] border-b border-[#E2DDD5] bg-[#F4EFE7] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#8B1E24] text-[#FAF8F5]">
                    <Route className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-serif text-sm font-bold text-[#1C1917]">
                      Chỉ đường trên bản đồ
                    </h2>
                    <p className="text-[11px] text-[#57534E]">
                      Dẫn đường theo tuyến giao thông thực tế
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {!isDesktop && activeRoute && (
                    <button
                      type="button"
                      onClick={() => setMobileOverride('collapsed')}
                      aria-label="Thu gọn để xem bản đồ"
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md border border-[#E2DDD5] bg-white px-2.5 text-[11px] font-medium text-[#1C1917]"
                    >
                      <span>Bản đồ</span>
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Đóng bảng chỉ đường và xóa tuyến đường"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[#E2DDD5] bg-[#FAF8F5] text-[#57534E] transition-colors hover:bg-[#E2DDD5]/60 hover:text-[#1C1917]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Chọn phương tiện di chuyển */}
              <div className="grid shrink-0 grid-cols-2 gap-1.5 border-b border-[#E2DDD5] bg-[#FAF8F5] p-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOverride('auto')
                    onTravelModeChange('driving')
                  }}
                  className={[
                    'flex cursor-pointer items-center justify-center gap-1.5 rounded-md border py-2 text-xs font-medium transition-colors sm:py-1.5',
                    travelMode === 'driving'
                      ? 'border-[#1C1917] bg-[#1C1917] text-[#FAF8F5]'
                      : 'border-[#E2DDD5] bg-white text-[#57534E] hover:bg-[#F1ECE4] hover:text-[#1C1917]',
                  ].join(' ')}
                >
                  <Car className="h-3.5 w-3.5" />
                  <span>Xe máy / Ô tô</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOverride('auto')
                    onTravelModeChange('foot')
                  }}
                  className={[
                    'flex cursor-pointer items-center justify-center gap-1.5 rounded-md border py-2 text-xs font-medium transition-colors sm:py-1.5',
                    travelMode === 'foot'
                      ? 'border-[#2D5F3F] bg-[#2D5F3F] text-[#FAF8F5]'
                      : 'border-[#E2DDD5] bg-white text-[#57534E] hover:bg-[#F1ECE4] hover:text-[#1C1917]',
                  ].join(' ')}
                >
                  <Footprints className="h-3.5 w-3.5" />
                  <span>Đi bộ</span>
                </button>
              </div>

              {/* Chọn Điểm xuất phát (A) & Điểm đến (B) */}
              <div className="shrink-0 space-y-2.5 border-b border-[#E2DDD5] px-3.5 py-3">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1 space-y-2">
                    {/* Điểm A: Xuất phát */}
                    <div className="flex items-center gap-2 rounded-md border border-[#E2DDD5] bg-white px-2.5 py-1.5 focus-within:border-[#264673]">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] bg-[#264673] text-[10px] font-bold text-[#FAF8F5]">
                        A
                      </span>
                      <select
                        value={
                          origin?.kind === 'heritage' && origin.locationId ? origin.locationId : ''
                        }
                        onChange={(e) => {
                          const found = locations.find((l) => l.id === e.target.value)
                          if (found) {
                            setMobileOverride('auto')
                            onSelectOriginLocation(found)
                          }
                        }}
                        aria-label="Chọn điểm xuất phát"
                        className="min-w-0 flex-1 cursor-pointer truncate bg-transparent text-[15px] font-medium text-[#1C1917] focus:outline-none sm:text-xs"
                      >
                        <option value="">
                          {origin && origin.kind !== 'heritage'
                            ? origin.label
                            : 'Chọn điểm xuất phát...'}
                        </option>
                        {locations.map((loc) => (
                          <option key={loc.id} value={loc.id}>
                            {loc.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Điểm B: Đích đến */}
                    <div className="flex items-center gap-2 rounded-md border border-[#E2DDD5] bg-white px-2.5 py-1.5 focus-within:border-[#8B1E24]">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] bg-[#8B1E24] text-[10px] font-bold text-[#FAF8F5]">
                        B
                      </span>
                      <select
                        value={
                          destination?.kind === 'heritage' && destination.locationId
                            ? destination.locationId
                            : ''
                        }
                        onChange={(e) => {
                          const found = locations.find((l) => l.id === e.target.value)
                          if (found) {
                            setMobileOverride('auto')
                            onSelectDestinationLocation(found)
                          }
                        }}
                        aria-label="Chọn điểm đến"
                        className="min-w-0 flex-1 cursor-pointer truncate bg-transparent text-[15px] font-medium text-[#1C1917] focus:outline-none sm:text-xs"
                      >
                        <option value="">
                          {destination && destination.kind !== 'heritage'
                            ? destination.label
                            : 'Chọn điểm đến...'}
                        </option>
                        {locations.map((loc) => (
                          <option key={loc.id} value={loc.id}>
                            {loc.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Nút đảo chiều A ↔ B */}
                  <button
                    type="button"
                    disabled={!origin || !destination}
                    onClick={onSwapPoints}
                    title="Đảo chiều điểm đi và điểm đến"
                    aria-label="Đảo chiều điểm đi và điểm đến"
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-[#E2DDD5] bg-white text-[#57534E] transition-colors hover:bg-[#F1ECE4] hover:text-[#1C1917] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ArrowUpDown className="h-4 w-4" />
                  </button>
                </div>

                {/* 2 nút chọn nhanh điểm xuất phát */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={isLocatingOrigin}
                    onClick={() => {
                      setMobileOverride('auto')
                      onUseCurrentLocation()
                    }}
                    className={[
                      'flex cursor-pointer items-center justify-center gap-1.5 rounded-md border px-2.5 py-2 text-[11px] font-medium transition-colors sm:py-1.5',
                      origin?.kind === 'gps'
                        ? 'border-[#264673] bg-[#EDF1F7] text-[#264673]'
                        : 'border-[#E2DDD5] bg-white text-[#57534E] hover:bg-[#F1ECE4] hover:text-[#1C1917]',
                    ].join(' ')}
                  >
                    {isLocatingOrigin ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#264673]" />
                    ) : (
                      <LocateFixed className="h-3.5 w-3.5 text-[#264673]" />
                    )}
                    <span>Từ vị trí của tôi</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileOverride('auto')
                      onTogglePickOriginMode()
                    }}
                    aria-pressed={pickOriginMode}
                    className={[
                      'flex cursor-pointer items-center justify-center gap-1.5 rounded-md border px-2.5 py-2 text-[11px] font-medium transition-colors sm:py-1.5',
                      pickOriginMode
                        ? 'border-[#9A6B2F] bg-[#9A6B2F] text-[#FAF8F5]'
                        : origin?.kind === 'custom'
                          ? 'border-[#9A6B2F]/50 bg-[#F7F1E6] text-[#9A6B2F]'
                          : 'border-[#E2DDD5] bg-white text-[#57534E] hover:bg-[#F1ECE4] hover:text-[#1C1917]',
                    ].join(' ')}
                  >
                    <MousePointerClick className="h-3.5 w-3.5" />
                    <span>{pickOriginMode ? 'Đang chờ chấm...' : 'Chấm trên bản đồ'}</span>
                  </button>
                </div>

                {pickOriginMode && isDesktop && (
                  <p className="rounded-md border border-[#9A6B2F]/35 bg-[#F7F1E6] px-2.5 py-1.5 text-[11px] font-medium text-[#7C531E]">
                    Bấm vào bất kỳ vị trí nào trên bản đồ để đặt làm điểm xuất phát (A).
                  </p>
                )}
              </div>

              {/* Kết quả tuyến đường & hướng dẫn chi tiết từng bước */}
              <div className="min-h-0 flex-1 overflow-y-auto heritage-scroll">
                {isRouting ? (
                  <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center text-xs text-[#57534E]">
                    <Loader2 className="h-5 w-5 animate-spin text-[#8B1E24]" />
                    <span>Đang tính tuyến đường ngắn nhất...</span>
                  </div>
                ) : routeError ? (
                  <div className="m-3.5 rounded-md border border-[#E4C6C8] bg-[#F8ECEC] p-3.5 text-center">
                    <AlertCircle className="mx-auto h-5 w-5 text-[#8B1E24]" />
                    <p className="mt-1.5 text-xs font-medium text-[#8B1E24]">{routeError}</p>
                    <div className="mt-3 flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={onRetryRoute}
                        className="cursor-pointer rounded-md bg-[#8B1E24] px-3 py-1.5 text-xs font-medium text-[#FAF8F5] hover:bg-[#6E161B]"
                      >
                        Thử lại
                      </button>
                      {googleMapsUrl && (
                        <a
                          href={googleMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-[#E2DDD5] bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] hover:bg-[#FAF8F5]"
                        >
                          <span>Mở Google Maps</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ) : activeRoute ? (
                  <div>
                    {/* Thanh tóm tắt khoảng cách & thời gian */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2DDD5] bg-[#F4EFE7] px-4 py-3">
                      <div>
                        <div className="flex items-baseline gap-2">
                          <span className="font-serif text-lg font-bold text-[#1C1917]">
                            {formatDuration(activeRoute.durationSeconds)}
                          </span>
                          <span className="text-sm font-semibold text-[#8B1E24]">
                            ({formatDistance(activeRoute.distanceMeters)})
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#57534E]">
                          {travelMode === 'foot' ? 'Tuyến đi bộ' : 'Tuyến xe máy / ô tô'} ·{' '}
                          {activeRoute.steps.length} chặng
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (!isDesktop) setMobileOverride('collapsed')
                            onReplayRoute()
                          }}
                          title="Cho xe chạy lại từ điểm A đến điểm B"
                          aria-label="Chạy lại lộ trình"
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-md bg-[#8B1E24] px-2.5 text-[11px] font-medium text-[#FAF8F5] transition-colors hover:bg-[#6E161B]"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Chạy lại</span>
                        </button>
                        {travelMode === 'driving' && (
                          <button
                            type="button"
                            onClick={() => {
                              if (!isDesktop) setMobileOverride('collapsed')
                              onToggleFollowCar()
                            }}
                            aria-pressed={followCar}
                            title={
                              followCar
                                ? 'Tắt chế độ camera bám theo xe 3D'
                                : 'Bật camera 3D bám theo xe'
                            }
                            aria-label="Camera bám theo xe 3D"
                            className={[
                              'flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border transition-colors',
                              followCar
                                ? 'border-[#9A6B2F] bg-[#9A6B2F] text-[#FAF8F5]'
                                : 'border-[#E2DDD5] bg-white text-[#9A6B2F] hover:bg-[#F1ECE4]',
                            ].join(' ')}
                          >
                            <Video className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onFitRoute}
                          title="Căn khung nhìn toàn tuyến đường"
                          aria-label="Căn khung nhìn toàn tuyến đường"
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[#E2DDD5] bg-white text-[#264673] transition-colors hover:bg-[#F1ECE4]"
                        >
                          <Focus className="h-4 w-4" />
                        </button>
                        {googleMapsUrl && (
                          <a
                            href={googleMapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Mở dẫn đường bằng Google Maps"
                            aria-label="Mở dẫn đường bằng Google Maps"
                            className="flex h-8 w-8 items-center justify-center rounded-md border border-[#E2DDD5] bg-white text-[#57534E] transition-colors hover:bg-[#F1ECE4] hover:text-[#1C1917]"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Danh sách từng bước rẽ */}
                    <ol className="divide-y divide-[#E2DDD5]/70 px-3.5 py-1">
                      {activeRoute.steps.map((step, index) => (
                        <li key={`step-${index}`} className="flex items-start gap-3 py-2.5">
                          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E2DDD5] bg-[#F4EFE7]">
                            <StepIcon step={step} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs leading-relaxed font-medium text-[#1C1917]">
                              {step.instruction}
                            </p>
                            {step.distanceMeters > 0 && (
                              <span className="mt-0.5 inline-block font-mono text-[11px] font-medium text-[#78716C] tabular-nums">
                                {formatDistance(step.distanceMeters)}
                              </span>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : (
                  <div className="px-5 py-7 text-center">
                    <p className="text-xs leading-relaxed text-[#57534E]">
                      Chọn <strong className="font-semibold text-[#1C1917]">Từ vị trí của tôi</strong>,
                      bấm <strong className="font-semibold text-[#1C1917]">Chấm trên bản đồ</strong>{' '}
                      hoặc chọn một di tích làm điểm xuất phát (A) để xem lộ trình trực tiếp.
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </motion.aside>
      )}
    </AnimatePresence>
  )
})
