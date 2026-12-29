import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Crosshair,
  Download,
  ExternalLink,
  Layers,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import type { BaseMapType, LocationItem } from '../../types/location'
import { formatHeritageStt, matchesVietnameseQuery } from '../../utils/text'

export interface CoordinateDraftEntry {
  lat: number
  lng: number
  verified: boolean
}

export type CoordinateDraftMap = Record<string, CoordinateDraftEntry>

interface CoordinateEditorPanelProps {
  locations: LocationItem[]
  drafts: CoordinateDraftMap
  selectedLocationId: string | null
  baseMap: BaseMapType
  onSelectLocation: (location: LocationItem) => void
  onSwitchToSatellite: () => void
  onUndoLocation: (locationId: string) => void
  onClearAllDrafts: () => void
  onMarkVerified: (location: LocationItem) => void
}

function roundTo6(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000
}

export function CoordinateEditorPanel({
  locations,
  drafts,
  selectedLocationId,
  baseMap,
  onSelectLocation,
  onSwitchToSatellite,
  onUndoLocation,
  onClearAllDrafts,
  onMarkVerified,
}: CoordinateEditorPanelProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [unverifiedOnly, setUnverifiedOnly] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [copiedJson, setCopiedJson] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  const selectedLocation = useMemo(
    () => locations.find((loc) => loc.id === selectedLocationId) ?? null,
    [locations, selectedLocationId]
  )

  const verifiedCount = useMemo(
    () => locations.filter((loc) => !loc.needsCoordinateVerify).length,
    [locations]
  )
  const unverifiedCount = locations.length - verifiedCount
  const draftCount = Object.keys(drafts).length

  const filteredLocations = useMemo(() => {
    return locations.filter((loc) => {
      if (unverifiedOnly && !loc.needsCoordinateVerify) return false
      if (searchQuery.trim()) {
        const hay = `${loc.stt} ${loc.name} ${loc.area} ${loc.address}`
        if (!matchesVietnameseQuery(hay, searchQuery)) return false
      }
      return true
    })
  }, [locations, unverifiedOnly, searchQuery])

  const buildExportPayload = () =>
    locations.map((loc) => ({
      id: loc.id,
      stt: loc.stt,
      name: loc.name,
      lat: roundTo6(loc.coordinates.lat),
      lng: roundTo6(loc.coordinates.lng),
      verified: !loc.needsCoordinateVerify,
    }))

  const handleCopyJson = async () => {
    const jsonText = JSON.stringify(buildExportPayload(), null, 2)
    try {
      await navigator.clipboard.writeText(jsonText)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = jsonText
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    setCopiedJson(true)
    window.setTimeout(() => setCopiedJson(false), 2500)
  }

  const handleDownloadJson = () => {
    const jsonText = JSON.stringify(buildExportPayload(), null, 2)
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'coordinates-updated.json'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true)
      window.setTimeout(() => setConfirmClear(false), 4000)
      return
    }
    setConfirmClear(false)
    onClearAllDrafts()
  }

  const hasSelectedDraft = selectedLocation ? Boolean(drafts[selectedLocation.id]) : false
  const googleMapsSearchUrl = selectedLocation
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${selectedLocation.name} ${selectedLocation.address}`
      )}`
    : ''

  return (
    <aside
      aria-label="Bảng hiệu chỉnh tọa độ GPS"
      className={[
        'pointer-events-auto fixed top-3 left-3 z-30 flex w-[calc(100vw-1.5rem)] max-w-[408px] flex-col overflow-hidden rounded-3xl border border-white/75 bg-white/95 shadow-2xl shadow-slate-900/20 backdrop-blur-xl transition-all sm:top-4 sm:left-4',
        isCollapsed ? 'max-h-[124px]' : 'bottom-3 sm:bottom-4',
      ].join(' ')}
    >
      {/* Header chế độ hiệu chỉnh */}
      <div className="shrink-0 border-b border-slate-200/80 bg-slate-900 px-4 py-3 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-amber-400 text-slate-950">
              <Crosshair className="h-4 w-4" />
            </span>
            <div>
              <h1 className="text-sm font-bold tracking-tight">Hiệu chỉnh tọa độ GPS</h1>
              <p className="text-[11px] text-slate-300">
                Đã rà soát <strong className="text-emerald-400">{verifiedCount}</strong> /{' '}
                {locations.length} di tích
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            title={isCollapsed ? 'Mở rộng bảng hiệu chỉnh' : 'Thu gọn bảng để chấm trên bản đồ'}
            aria-label={isCollapsed ? 'Mở rộng bảng' : 'Thu gọn bảng'}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            {isCollapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        </div>

        {/* Thanh tiến độ rà soát */}
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all duration-300"
            style={{ width: `${(verifiedCount / Math.max(locations.length, 1)) * 100}%` }}
          />
        </div>
      </div>

      {/* Nội dung chính khi không thu gọn */}
      <AnimatePresence initial={false}>
        {!isCollapsed && (
          <motion.div
            key="editor-body"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex min-h-0 flex-1 flex-col"
          >
            {/* Gợi ý chuyển sang ảnh vệ tinh ESRI khi đang ở bản đồ thường */}
            {baseMap !== 'satellite' && (
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-sky-200/80 bg-sky-50/90 px-4 py-2 text-xs text-sky-900">
                <span className="leading-snug">
                  Gợi ý: Bật <strong>ảnh vệ tinh ESRI</strong> để chấm mái đình/mộ chính xác hơn.
                </span>
                <button
                  type="button"
                  onClick={onSwitchToSatellite}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-sky-600 px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-xs transition-colors hover:bg-sky-700"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>Bật vệ tinh</span>
                </button>
              </div>
            )}

            {/* Thẻ di tích đang chọn để chấm tọa độ */}
            {selectedLocation ? (
              <div className="shrink-0 border-b border-slate-200/80 bg-amber-50/55 px-4 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {formatHeritageStt(selectedLocation.stt)}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-600">
                        {selectedLocation.area}
                      </span>
                      {!selectedLocation.needsCoordinateVerify ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" />
                          Đã rà soát
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          <Clock className="h-3 w-3" />
                          Chưa rà soát
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 truncate text-sm font-bold text-slate-900">
                      {selectedLocation.name}
                    </h2>
                  </div>
                </div>

                {/* Hiển thị tọa độ hiện tại (6 chữ số thập phân) */}
                <div className="mt-2 flex items-center justify-between rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 font-mono text-xs text-slate-800">
                  <span>
                    lat: <strong>{roundTo6(selectedLocation.coordinates.lat).toFixed(6)}</strong>
                  </span>
                  <span className="text-slate-300">|</span>
                  <span>
                    lng: <strong>{roundTo6(selectedLocation.coordinates.lng).toFixed(6)}</strong>
                  </span>
                </div>

                <p className="mt-1.5 text-[11px] text-slate-600">
                  Kéo thả ghim đang chọn hoặc <strong>click trực tiếp lên bản đồ</strong> để đặt tọa
                  độ mới.
                </p>

                {/* Hành động cho điểm đang chọn */}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <a
                    href={googleMapsSearchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-sky-600" />
                    <span>Tìm tên trên Google Maps</span>
                  </a>

                  {selectedLocation.needsCoordinateVerify && (
                    <button
                      type="button"
                      onClick={() => onMarkVerified(selectedLocation)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Xác nhận điểm này</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!hasSelectedDraft}
                    onClick={() => onUndoLocation(selectedLocation.id)}
                    title="Hoàn tác tọa độ điểm đang chọn về số gốc"
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Hoàn tác</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="shrink-0 border-b border-slate-200/80 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
                Chọn 1 di tích trong danh sách bên dưới để phóng tới góc nhìn thẳng đứng (zoom 17) và
                hiệu chỉnh tọa độ.
              </div>
            )}

            {/* Thanh tìm kiếm không dấu + lọc Chưa rà soát */}
            <div className="shrink-0 space-y-2 border-b border-slate-200/70 px-3.5 py-2.5">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-2.5 py-1.5 focus-within:border-slate-400 focus-within:bg-white">
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm nhanh di tích (không cần dấu)..."
                  aria-label="Tìm di tích để hiệu chỉnh tọa độ"
                  className="min-w-0 flex-1 bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Xóa từ khóa"
                    className="cursor-pointer text-slate-400 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setUnverifiedOnly(false)}
                    className={[
                      'cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                      !unverifiedOnly
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                    ].join(' ')}
                  >
                    Tất cả ({locations.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnverifiedOnly(true)}
                    className={[
                      'cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                      unverifiedOnly
                        ? 'border-amber-600 bg-amber-600 text-white'
                        : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100',
                    ].join(' ')}
                  >
                    Chưa rà soát ({unverifiedCount})
                  </button>
                </div>

                {draftCount > 0 && (
                  <span className="text-[11px] font-medium text-emerald-700">
                    Đã lưu nháp ({draftCount})
                  </span>
                )}
              </div>
            </div>

            {/* Danh sách cuộn gọn 21 di tích */}
            <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-2 heritage-scroll">
              {filteredLocations.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  {unverifiedOnly && unverifiedCount === 0
                    ? 'Tuyệt vời! Toàn bộ 21 di tích đã được rà soát.'
                    : 'Không tìm thấy di tích nào khớp từ khóa.'}
                </div>
              ) : (
                <div className="space-y-1">
                  {filteredLocations.map((loc) => {
                    const isSelected = loc.id === selectedLocationId
                    const isVerified = !loc.needsCoordinateVerify

                    return (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() => onSelectLocation(loc)}
                        className={[
                          'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition-all',
                          isSelected
                            ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                            : 'border-transparent bg-white/70 text-slate-800 hover:border-slate-200 hover:bg-slate-50',
                        ].join(' ')}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={[
                                'text-[11px] font-bold',
                                isSelected ? 'text-amber-300' : 'text-slate-400',
                              ].join(' ')}
                            >
                              {formatHeritageStt(loc.stt)}
                            </span>
                            <span className="truncate text-xs font-semibold">{loc.name}</span>
                          </div>
                          <div
                            className={[
                              'mt-0.5 flex items-center gap-2 text-[10px]',
                              isSelected ? 'text-slate-300' : 'text-slate-500',
                            ].join(' ')}
                          >
                            <span>{loc.area}</span>
                            <span className="font-mono opacity-80">
                              {roundTo6(loc.coordinates.lat).toFixed(5)},{' '}
                              {roundTo6(loc.coordinates.lng).toFixed(5)}
                            </span>
                          </div>
                        </div>

                        {isVerified ? (
                          <span
                            className={[
                              'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold',
                              isSelected
                                ? 'bg-emerald-500/25 text-emerald-200'
                                : 'bg-emerald-100 text-emerald-800',
                            ].join(' ')}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Đã rà soát
                          </span>
                        ) : (
                          <span
                            className={[
                              'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                              isSelected
                                ? 'bg-amber-400/20 text-amber-200'
                                : 'bg-amber-100/80 text-amber-800',
                            ].join(' ')}
                          >
                            <Clock className="h-3 w-3" />
                            Chưa rà soát
                          </span>
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Footer xuất JSON & quản lý nháp localStorage */}
            <div className="shrink-0 space-y-2 border-t border-slate-200/80 bg-slate-50/90 px-3.5 py-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-slate-800"
                >
                  {copiedJson ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Đã copy JSON</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy JSON tọa độ</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition-colors hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Tải file JSON</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <a
                  href="/"
                  className="text-[11px] font-medium text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline"
                >
                  Thoát chế độ chỉnh
                </a>

                <button
                  type="button"
                  disabled={draftCount === 0}
                  onClick={handleClearClick}
                  className={[
                    'inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                    confirmClear
                      ? 'bg-rose-600 text-white hover:bg-rose-700'
                      : 'text-rose-600 hover:bg-rose-50',
                  ].join(' ')}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{confirmClear ? 'Bấm lại để xác nhận xóa nháp' : 'Xóa nháp localStorage'}</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </aside>
  )
}
