import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  MapPin,
  Navigation,
  Star,
  Tag,
  X,
} from 'lucide-react'
import { CATEGORY_META } from '../../data/categories'
import type { LocationItem } from '../../types/location'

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
          transition={{ duration: 0.18 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="heritage-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/60 p-3 sm:p-6"
        >
          <motion.div
            key={location.id}
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-[#E2DDD5] bg-[#FAF8F5] shadow-[0_14px_42px_rgba(28,25,23,0.28)]"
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
                className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1C1917]/92 p-4"
              >
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  aria-label="Đóng xem ảnh phóng to"
                  className="absolute top-4 right-4 flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20"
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
                      className="absolute left-4 flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20"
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
                      className="absolute right-4 flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}

                <img
                  src={location.images[lightboxIndex]}
                  alt={`${location.name} - ảnh ${lightboxIndex + 1}`}
                  onClick={(event) => event.stopPropagation()}
                  className="max-h-[84vh] max-w-[90vw] rounded-md object-contain shadow-2xl"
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
  const isNational = location.rank === 'Cấp quốc gia'
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${location.coordinates.lat},${location.coordinates.lng}`

  const metaColumns = [
    ...(location.decisionNumber ? [{ label: 'Số quyết định', value: location.decisionNumber }] : []),
    ...(location.decisionDate ? [{ label: 'Ngày xếp hạng', value: location.decisionDate }] : []),
    ...(location.areaSize ? [{ label: 'Diện tích bảo vệ', value: location.areaSize }] : []),
    { label: 'Địa bàn', value: location.area },
  ]

  return (
    <>
      {/* Header phong cách sách chuyên khảo lịch sử */}
      <div className="relative shrink-0 border-t-4 border-t-[#8B1E24] border-b border-[#E2DDD5] bg-[#F4EFE7] px-5 py-5 sm:px-8 sm:py-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng cửa sổ thuyết minh chi tiết"
          className="absolute top-4 right-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-[#E2DDD5] bg-[#FAF8F5] text-[#57534E] transition-colors hover:bg-[#F1ECE4] hover:text-[#1C1917]"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Dòng nhãn biên tập in hoa giãn chữ */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pr-10 text-[11px] font-semibold tracking-wider uppercase">
          <span style={{ color: meta.hex }}>{meta.label}</span>
          <span className="text-[#C7BEB2]" aria-hidden="true">
            ·
          </span>
          {isNational ? (
            <span className="inline-flex items-center gap-1 text-[#9A6B2F]">
              <Star className="h-3 w-3 fill-[#9A6B2F]" />
              {location.rank}
            </span>
          ) : (
            <span className="text-[#57534E]">{location.rank}</span>
          )}
          <span className="text-[#C7BEB2]" aria-hidden="true">
            ·
          </span>
          <span className="text-[#78716C]">{location.heritageType}</span>
        </div>

        {/* Tên di tích cỡ lớn dùng font Lora */}
        <h2
          id="heritage-modal-title"
          className="mt-2.5 pr-8 font-serif text-2xl leading-tight font-bold tracking-tight text-[#1C1917] sm:text-[30px]"
        >
          {location.name}
        </h2>

        {/* Địa chỉ */}
        <p className="mt-2 flex items-start gap-1.5 text-xs text-[#57534E] sm:text-[13px]">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#78716C]" />
          <span>{location.address}</span>
        </p>

        {/* Dải thông tin hồ sơ pháp lý kẻ đường mảnh */}
        <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2.5 border-t border-[#E2DDD5] pt-3.5">
          {metaColumns.map((item) => (
            <div key={item.label}>
              <dt className="text-[10px] font-semibold tracking-[0.08em] text-[#78716C] uppercase">
                {item.label}
              </dt>
              <dd className="mt-0.5 text-xs font-semibold text-[#1C1917]">{item.value}</dd>
            </div>
          ))}
          {location.needsCoordinateVerify && (
            <div className="flex items-end">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9A6B2F]">
                <Compass className="h-3.5 w-3.5" />
                Tọa độ đang rà soát thực địa
              </span>
            </div>
          )}
        </dl>
      </div>

      {/* Nội dung cuộn: Thư viện ảnh & Bài thuyết minh chuẩn đọc tạp chí */}
      <div className="flex-1 overflow-y-auto px-5 py-6 heritage-scroll sm:px-8 sm:py-7">
        <div className="mx-auto max-w-[68ch] space-y-6">
          {/* Mục Thư viện ảnh tư liệu */}
          <section aria-label="Thư viện ảnh tư liệu">
            <h3 className="mb-3 border-b border-[#E2DDD5] pb-1.5 text-[11px] font-semibold tracking-[0.1em] text-[#78716C] uppercase">
              Thư viện ảnh tư liệu
            </h3>

            {location.images.length > 0 ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {location.images.map((imgUrl, index) => (
                  <button
                    key={`${location.id}-img-${index}`}
                    type="button"
                    onClick={() => onOpenLightbox(index)}
                    className="group relative aspect-[4/3] cursor-pointer overflow-hidden rounded-md border border-[#E2DDD5] bg-[#F1ECE4]"
                  >
                    <img
                      src={imgUrl}
                      alt={`${location.name} - ảnh ${index + 1}`}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </button>
                ))}
              </div>
            ) : (
              <div className="heritage-placeholder-pattern rounded-md border border-[#D4CCC0] p-1.5">
                <div className="flex items-center gap-3.5 rounded-[3px] border border-[#D4CCC0]/75 px-4 py-4">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#D4CCC0] bg-[#FAF8F5] text-[#78716C]">
                    <ImageIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[#57534E] sm:text-[13px]">
                      Đang cập nhật ảnh tư liệu
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#78716C]">
                      Hình ảnh thực địa của di tích sẽ được bổ sung vào hồ sơ này.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Mở đầu tóm tắt phong cách biên tập */}
          <blockquote className="border-l-2 border-[#8B1E24] bg-[#F4EFE7]/75 py-3 pr-4 pl-4 text-[15px] leading-relaxed text-[#57534E] italic">
            {location.summary}
          </blockquote>

          {/* Nội dung bài thuyết minh chi tiết (15px, leading-relaxed, max-w-[68ch]) */}
          <article className="space-y-6">
            {location.sections.map((section, index) => (
              <section key={`${location.id}-sec-${index}`} className="space-y-2.5">
                <h3 className="border-b border-[#E2DDD5] pb-1.5 font-serif text-lg leading-snug font-semibold text-[#1C1917] sm:text-[19px]">
                  {section.heading}
                </h3>
                <p className="whitespace-pre-line text-[15px] leading-relaxed text-[#1C1917]/90">
                  {section.content}
                </p>
              </section>
            ))}
          </article>

          {/* Từ khóa liên quan */}
          {location.tags && location.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-[#E2DDD5] pt-4">
              <Tag className="mr-1 h-3.5 w-3.5 text-[#78716C]" />
              {location.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-[4px] border border-[#E2DDD5] bg-[#F4EFE7] px-2.5 py-0.5 text-xs font-medium text-[#57534E]"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer cố định */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#E2DDD5] bg-[#F4EFE7] px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-8 sm:py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {onStartRoute && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onStartRoute(location)
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#8B1E24] px-3.5 py-2 text-[13px] font-medium text-[#FAF8F5] transition-colors hover:bg-[#6E161B]"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>Chỉ đường trên bản đồ</span>
            </button>
          )}

          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#E2DDD5] bg-white px-3.5 py-2 text-[13px] font-medium text-[#1C1917] transition-colors hover:border-[#C7BEB2] hover:bg-[#FAF8F5]"
          >
            <span>Google Maps</span>
            <ExternalLink className="h-3.5 w-3.5 text-[#78716C]" />
          </a>

          <button
            type="button"
            onClick={onCopyCoordinates}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#E2DDD5] bg-white px-3.5 py-2 text-[13px] font-medium text-[#1C1917] transition-colors hover:border-[#C7BEB2] hover:bg-[#FAF8F5]"
          >
            {isCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#2D5F3F]" />
                <span className="text-[#2D5F3F]">Đã sao chép</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#78716C]" />
                <span>Sao chép GPS</span>
              </>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-md px-4 py-2 text-[13px] font-medium text-[#57534E] transition-colors hover:bg-[#E2DDD5]/70 hover:text-[#1C1917]"
        >
          Đóng
        </button>
      </div>
    </>
  )
}
