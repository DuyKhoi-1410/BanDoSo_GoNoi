import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  FileText,
  Image as ImageIcon,
  MapPin,
  Maximize2,
  Navigation,
  Star,
  Tag,
  X,
} from 'lucide-react'
import { CATEGORY_META } from '../../data/categories'
import type { LocationItem } from '../../types/location'
import { formatHeritageStt } from '../../utils/text'

interface LocationDetailModalProps {
  location: LocationItem | null
  onClose: () => void
  onStartRoute?: (location: LocationItem) => void
}

export function LocationDetailModal({
  location,
  onClose,
  onStartRoute,
}: LocationDetailModalProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  const isCopied = location !== null && copiedId === location.id

  // Đóng bằng phím ESC (ưu tiên đóng lightbox ảnh trước nếu đang mở)
  useEffect(() => {
    if (!location) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (lightboxIndex !== null) {
          setLightboxIndex(null)
        } else {
          onClose()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [location, lightboxIndex, onClose])

  const handleCopyCoordinates = async () => {
    if (!location) return
    const coordsText = `${location.coordinates.lat}, ${location.coordinates.lng}`
    try {
      await navigator.clipboard.writeText(coordsText)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = coordsText
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    setCopiedId(location.id)
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === location.id ? null : prev))
    }, 2000)
  }

  return (
    <AnimatePresence>
      {location && (
        <motion.div
          key="detail-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="heritage-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-6"
        >
          <motion.div
            key={location.id}
            initial={{ opacity: 0, y: 22, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/60 bg-white shadow-2xl shadow-slate-950/35 sm:rounded-3xl"
          >
            <ModalInner
              location={location}
              isCopied={isCopied}
              onCopyCoordinates={handleCopyCoordinates}
              onOpenLightbox={setLightboxIndex}
              onStartRoute={onStartRoute}
              onClose={onClose}
            />
          </motion.div>

          {/* Lightbox xem ảnh phóng to khi có thư viện ảnh */}
          <AnimatePresence>
            {lightboxIndex !== null && location.images[lightboxIndex] && (
              <motion.div
                key="gallery-lightbox"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={(event) => {
                  event.stopPropagation()
                  setLightboxIndex(null)
                }}
                className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/90 p-4 backdrop-blur-md"
              >
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  aria-label="Đóng xem ảnh phóng to"
                  className="absolute top-4 right-4 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
                >
                  <X className="h-5 w-5" />
                </button>

                {location.images.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation()
                        setLightboxIndex(
                          (lightboxIndex - 1 + location.images.length) % location.images.length
                        )
                      }}
                      aria-label="Ảnh trước"
                      className="absolute left-4 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation()
                        setLightboxIndex((lightboxIndex + 1) % location.images.length)
                      }}
                      aria-label="Ảnh tiếp theo"
                      className="absolute right-4 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}

                <img
                  src={location.images[lightboxIndex]}
                  alt={`${location.name} - ảnh ${lightboxIndex + 1}`}
                  onClick={(event) => event.stopPropagation()}
                  className="max-h-[84vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl"
                />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

interface ModalInnerProps {
  location: LocationItem
  isCopied: boolean
  onCopyCoordinates: () => void
  onOpenLightbox: (index: number) => void
  onStartRoute?: (location: LocationItem) => void
  onClose: () => void
}

function ModalInner({
  location,
  isCopied,
  onCopyCoordinates,
  onOpenLightbox,
  onStartRoute,
  onClose,
}: ModalInnerProps) {
  const meta = CATEGORY_META[location.category]
  const CategoryIcon = meta.icon
  const isNational = location.rank === 'Cấp quốc gia'
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${location.coordinates.lat},${location.coordinates.lng}`

  return (
    <>
      {/* Header chi tiết di tích */}
      <div className={`relative shrink-0 bg-gradient-to-br ${meta.heroGradient} px-4 py-4 text-white sm:px-6 sm:py-5`}>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng cửa sổ thuyết minh chi tiết"
          className="absolute top-4 right-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/25"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Hàng badge phân loại */}
        <div className="flex flex-wrap items-center gap-2 pr-10">
          <span className="rounded-full border border-white/30 bg-black/25 px-2.5 py-0.5 text-xs font-bold">
            {formatHeritageStt(location.stt)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-xs font-semibold backdrop-blur-sm">
            <CategoryIcon className="h-3.5 w-3.5" />
            {meta.label}
          </span>
          {isNational ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-bold text-amber-950 shadow-xs">
              <Star className="h-3 w-3 fill-amber-950" />
              {location.rank}
            </span>
          ) : (
            <span className="rounded-full border border-white/25 bg-white/20 px-2.5 py-0.5 text-xs font-semibold text-white">
              {location.rank}
            </span>
          )}
          <span className="rounded-full border border-white/20 bg-black/20 px-2.5 py-0.5 text-xs font-medium text-white/95">
            {location.heritageType}
          </span>
        </div>

        {/* Tên di tích */}
        <h2
          id="heritage-modal-title"
          className="mt-3 pr-8 text-2xl leading-tight font-bold tracking-tight sm:text-[26px]"
        >
          {location.name}
        </h2>

        {/* Địa chỉ & Xã */}
        <p className="mt-2 flex items-start gap-1.5 text-xs text-white/85 sm:text-sm">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-white/75" />
          <span>
            {location.address} · <strong>{location.area}</strong>
          </span>
        </p>

        {/* Thanh hồ sơ pháp lý di tích */}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/20 pt-3 text-xs text-white/90">
          {location.decisionNumber && (
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-white/75" />
              Số QĐ: <strong>{location.decisionNumber}</strong>
            </span>
          )}
          {location.decisionDate && (
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-white/75" />
              Ngày QĐ: <strong>{location.decisionDate}</strong>
            </span>
          )}
          {location.areaSize && (
            <span className="inline-flex items-center gap-1.5">
              <Maximize2 className="h-3.5 w-3.5 text-white/75" />
              Diện tích bảo vệ: <strong>{location.areaSize}</strong>
            </span>
          )}
          {location.needsCoordinateVerify && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-300/20 px-2.5 py-0.5 text-[11px] font-medium text-amber-100 ring-1 ring-amber-200/35">
              <Compass className="h-3 w-3" />
              Tọa độ đang rà soát thực địa
            </span>
          )}
        </div>
      </div>

      {/* Nội dung cuộn: Thư viện ảnh & Bài thuyết minh */}
      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 heritage-scroll sm:space-y-6 sm:px-6 sm:py-6">
        {/* Mục Thư viện ảnh */}
        <section aria-label="Thư viện ảnh tư liệu">
          <h3 className="mb-2.5 text-xs font-bold tracking-wider text-slate-500 uppercase">
            Thư viện ảnh tư liệu
          </h3>

          {location.images.length > 0 ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {location.images.map((imgUrl, index) => (
                <button
                  key={`${location.id}-img-${index}`}
                  type="button"
                  onClick={() => onOpenLightbox(index)}
                  className="group relative aspect-[4/3] cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-slate-100"
                >
                  <img
                    src={imgUrl}
                    alt={`${location.name} - ảnh ${index + 1}`}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/75 px-4 py-3.5 text-slate-500">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-slate-400 shadow-2xs ring-1 ring-slate-200/70">
                <ImageIcon className="h-4 w-4" />
              </div>
              <p className="text-xs leading-relaxed sm:text-sm">
                Thư viện ảnh tư liệu sẽ được bổ sung tại đây.
              </p>
            </div>
          )}
        </section>

        {/* Mở đầu tóm tắt phong cách tạp chí di sản */}
        <blockquote className="rounded-2xl border-l-4 border-slate-900 bg-slate-50/90 px-4 py-3.5 text-sm leading-relaxed font-medium text-slate-700 italic sm:text-[15px]">
          {location.summary}
        </blockquote>

        {/* Nội dung thuyết minh chi tiết theo từng mục */}
        <article className="space-y-5">
          {location.sections.map((section, index) => (
            <section key={`${location.id}-sec-${index}`} className="space-y-2">
              <h3 className="flex items-center gap-2.5 text-base font-bold text-slate-900 sm:text-lg">
                <span
                  className="h-5 w-1 shrink-0 rounded-full"
                  style={{ backgroundColor: meta.hex }}
                />
                <span>{section.heading}</span>
              </h3>
              <p className="whitespace-pre-line pl-3.5 text-sm leading-7 text-slate-700 sm:text-[15px]">
                {section.content}
              </p>
            </section>
          ))}
        </article>

        {/* Từ khóa liên quan */}
        {location.tags && location.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-4">
            <Tag className="mr-1 h-3.5 w-3.5 text-slate-400" />
            {location.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Footer cố định */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/90 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {onStartRoute && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onStartRoute(location)
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 sm:text-sm"
            >
              <Navigation className="h-4 w-4" />
              <span>Chỉ đường trên bản đồ</span>
            </button>
          )}

          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50 sm:text-sm"
          >
            <span>Google Maps</span>
          </a>

          <button
            type="button"
            onClick={onCopyCoordinates}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50 sm:text-sm"
          >
            {isCopied ? (
              <>
                <Check className="h-4 w-4 text-emerald-600" />
                <span className="text-emerald-700">Đã sao chép</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-slate-500" />
                <span>Sao chép GPS</span>
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-950 sm:text-sm"
        >
          Đóng
        </button>
      </div>
    </>
  )
}
