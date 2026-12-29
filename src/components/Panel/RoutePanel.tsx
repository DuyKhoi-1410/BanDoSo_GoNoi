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
import { formatHeritageStt } from '../../utils/text'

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
    return <Flag className="h-4 w-4 text-rose-600" />
  }
  if (step.maneuverType === 'depart') {
    return <Navigation className="h-4 w-4 text-[#2563EB]" />
  }
  if (step.modifier === 'uturn') {
    return <RotateCcw className="h-4 w-4 text-amber-600" />
  }
  if (step.modifier?.includes('left')) {
    return <CornerUpLeft className="h-4 w-4 text-slate-700" />
  }
  if (step.modifier?.includes('right')) {
    return <CornerUpRight className="h-4 w-4 text-slate-700" />
  }
  return <ArrowUp className="h-4 w-4 text-slate-600" />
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

  // Trên điện thoại: tự thu gọn khi đang chờ chấm điểm trên bản đồ hoặc khi đã có tuyến đường để nhìn rõ bản đồ & xe 3D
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
          initial={isDesktop ? { x: -390, opacity: 0.6 } : { y: '100%', opacity: 0.85 }}
          animate={isDesktop ? { x: 0, opacity: 1 } : { y: 0, opacity: 1 }}
          exit={isDesktop ? { x: -390, opacity: 0 } : { y: '100%', opacity: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          aria-label="Hướng dẫn chỉ đường trên bản đồ"
          className={[
            'pointer-events-auto fixed z-30 flex flex-col overflow-hidden border border-slate-200/80 bg-white/95 shadow-2xl shadow-slate-900/20 backdrop-blur-xl',
            isDesktop
              ? 'top-[64px] left-3 max-h-[calc(100dvh-118px)] w-[380px] rounded-2xl'
              : 'inset-x-0 bottom-0 max-h-[78dvh] rounded-t-3xl border-b-0 pb-[env(safe-area-inset-bottom,0px)]',
          ].join(' ')}
        >
          {/* Chế độ Mobile: đang chờ chạm chấm điểm A trực tiếp lên bản đồ */}
          {isMobileCompactPick ? (
            <div className="flex items-center justify-between gap-2.5 bg-amber-50 px-4 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                  <MousePointerClick className="h-4 w-4" />
                </span>
                <p className="text-xs leading-snug font-semibold text-amber-950">
                  Chạm vào bất kỳ vị trí nào trên bản đồ để đặt làm điểm xuất phát (A)
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileOverride('expanded')
                  onTogglePickOriginMode()
                }}
                className="shrink-0 cursor-pointer rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900"
              >
                Hủy
              </button>
            </div>
          ) : isMobileCompactRoute && activeRoute ? (
            /* Chế độ Mobile thu gọn khi đã có tuyến đường -> chừa ~80% màn hình xem xe 3D & đường xanh */
            <div className="px-4 pt-2 pb-3.5">
              <div className="mb-2 flex justify-center">
                <span className="h-1 w-10 rounded-full bg-slate-300" />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-extrabold text-slate-900">
                      {formatDuration(activeRoute.durationSeconds)}
                    </span>
                    <span className="text-sm font-bold text-[#1029C7]">
                      ({formatDistance(activeRoute.distanceMeters)})
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-slate-500">
                    {origin?.label} → {destination?.label}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Đóng chỉ đường"
                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-100 text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-2.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onReplayRoute}
                  className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#1029C7] px-3 text-xs font-bold text-white shadow-xs"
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
                      'inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border px-3 text-xs font-semibold',
                      followCar
                        ? 'border-[#F97316] bg-[#F97316] text-white'
                        : 'border-orange-200 bg-orange-50 text-[#C2410C]',
                    ].join(' ')}
                  >
                    <Video className="h-3.5 w-3.5" />
                    <span>Bám xe</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setMobileOverride('expanded')}
                  className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
                >
                  <span>Chi tiết</span>
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            /* Chế độ đầy đủ (Desktop hoặc Mobile khi đang chọn điểm / xem các bước rẽ) */
            <>
              {/* Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-slate-200/80 bg-slate-900 px-4 py-3 text-white">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#2563EB] text-white">
                    <Route className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold tracking-tight">Chỉ đường trên bản đồ</h2>
                    <p className="text-[11px] text-slate-300">
                      Dẫn đường theo đường giao thông thực tế
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {!isDesktop && activeRoute && (
                    <button
                      type="button"
                      onClick={() => setMobileOverride('collapsed')}
                      aria-label="Thu gọn để xem bản đồ"
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-white/15 px-2.5 text-[11px] font-semibold text-white"
                    >
                      <span>Bản đồ</span>
                      <ChevronDown className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Đóng bảng chỉ đường và xóa tuyến đường"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Chọn phương tiện di chuyển */}
              <div className="grid shrink-0 grid-cols-2 gap-1.5 border-b border-slate-200/70 bg-slate-50/90 p-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOverride('auto')
                    onTravelModeChange('driving')
                  }}
                  className={[
                    'flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all sm:py-1.5',
                    travelMode === 'driving'
                      ? 'bg-[#2563EB] text-white shadow-xs'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900',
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
                    'flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all sm:py-1.5',
                    travelMode === 'foot'
                      ? 'bg-[#16A34A] text-white shadow-xs'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-slate-900',
                  ].join(' ')}
                >
                  <Footprints className="h-3.5 w-3.5" />
                  <span>Đi bộ</span>
                </button>
              </div>

              {/* Chọn Điểm xuất phát (A) & Điểm đến (B) */}
              <div className="shrink-0 space-y-2.5 border-b border-slate-200/80 px-3.5 py-3">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1 space-y-2">
                    {/* Điểm A: Xuất phát */}
                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 focus-within:border-[#2563EB] focus-within:bg-white">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-[10px] font-extrabold text-white">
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
                        className="min-w-0 flex-1 cursor-pointer truncate bg-transparent text-[15px] font-semibold text-slate-800 focus:outline-none sm:text-xs"
                      >
                        <option value="">
                          {origin && origin.kind !== 'heritage'
                            ? origin.label
                            : 'Chọn điểm xuất phát...'}
                        </option>
                        {locations.map((loc) => (
                          <option key={loc.id} value={loc.id}>
                            {formatHeritageStt(loc.stt)} {loc.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Điểm B: Đích đến */}
                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 focus-within:border-rose-500 focus-within:bg-white">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-600 text-[10px] font-extrabold text-white">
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
                        className="min-w-0 flex-1 cursor-pointer truncate bg-transparent text-[15px] font-semibold text-slate-800 focus:outline-none sm:text-xs"
                      >
                        <option value="">
                          {destination && destination.kind !== 'heritage'
                            ? destination.label
                            : 'Chọn điểm đến...'}
                        </option>
                        {locations.map((loc) => (
                          <option key={loc.id} value={loc.id}>
                            {formatHeritageStt(loc.stt)} {loc.name}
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
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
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
                      'flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-semibold transition-colors sm:py-1.5',
                      origin?.kind === 'gps'
                        ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                    ].join(' ')}
                  >
                    {isLocatingOrigin ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
                    ) : (
                      <LocateFixed className="h-3.5 w-3.5 text-[#2563EB]" />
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
                      'flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-[11px] font-semibold transition-colors sm:py-1.5',
                      pickOriginMode
                        ? 'border-amber-500 bg-amber-500 text-white shadow-xs'
                        : origin?.kind === 'custom'
                          ? 'border-amber-300 bg-amber-50 text-amber-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                    ].join(' ')}
                  >
                    <MousePointerClick className="h-3.5 w-3.5" />
                    <span>{pickOriginMode ? 'Đang chờ chấm...' : 'Chấm trên bản đồ'}</span>
                  </button>
                </div>

                {pickOriginMode && isDesktop && (
                  <p className="rounded-xl bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900 ring-1 ring-amber-200/80">
                    Hãy bấm vào bất kỳ vị trí nào trên bản đồ để đặt làm điểm xuất phát (A).
                  </p>
                )}
              </div>

              {/* Kết quả tuyến đường & hướng dẫn chi tiết từng bước */}
              <div className="min-h-0 flex-1 overflow-y-auto heritage-scroll">
                {isRouting ? (
                  <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center text-xs text-slate-500">
                    <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
                    <span>Đang tính tuyến đường ngắn nhất...</span>
                  </div>
                ) : routeError ? (
                  <div className="m-3.5 rounded-2xl border border-rose-200 bg-rose-50/90 p-3.5 text-center">
                    <AlertCircle className="mx-auto h-5 w-5 text-rose-600" />
                    <p className="mt-1.5 text-xs font-medium text-rose-800">{routeError}</p>
                    <div className="mt-3 flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={onRetryRoute}
                        className="cursor-pointer rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        Thử lại
                      </button>
                      {googleMapsUrl && (
                        <a
                          href={googleMapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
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
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-blue-50/70 px-4 py-3">
                      <div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-lg font-extrabold text-slate-900">
                            {formatDuration(activeRoute.durationSeconds)}
                          </span>
                          <span className="text-sm font-semibold text-[#2563EB]">
                            ({formatDistance(activeRoute.distanceMeters)})
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-600">
                          {travelMode === 'foot' ? 'Tuyến đường đi bộ' : 'Tuyến đường xe máy / ô tô'}{' '}
                          · {activeRoute.steps.length} chặng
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
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl bg-[#1029C7] px-2.5 text-[11px] font-bold text-white shadow-2xs transition-colors hover:bg-blue-800"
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
                              'flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border shadow-2xs transition-colors',
                              followCar
                                ? 'border-[#F97316] bg-[#F97316] text-white'
                                : 'border-orange-200 bg-white text-[#F97316] hover:bg-orange-50',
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
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-blue-200 bg-white text-[#2563EB] shadow-2xs transition-colors hover:bg-blue-50"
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
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Danh sách từng bước rẽ */}
                    <ol className="divide-y divide-slate-100 px-3.5 py-2">
                      {activeRoute.steps.map((step, index) => (
                        <li key={`step-${index}`} className="flex items-start gap-3 py-2.5">
                          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-slate-100">
                            <StepIcon step={step} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs leading-relaxed font-medium text-slate-800">
                              {step.instruction}
                            </p>
                            {step.distanceMeters > 0 && (
                              <span className="mt-0.5 inline-block text-[11px] font-semibold text-slate-400">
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
                    <p className="text-xs leading-relaxed font-medium text-slate-600">
                      Chọn <strong>Từ vị trí của tôi</strong>, bấm <strong>Chấm trên bản đồ</strong>{' '}
                      hoặc chọn một di tích làm điểm xuất phát (A) để xem đường đi trực tiếp trên
                      bản đồ.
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
