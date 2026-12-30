import { memo, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Expand,
  Heart,
  MapPin,
  Navigation,
  Star,
  Tag,
  X,
} from 'lucide-react'
import { CATEGORY_META } from '../../data/categories'
import type { LocationItem } from '../../types/location'
import { calculateDistanceKm, formatDistance } from '../../utils/geo'

interface LocationDrawerProps {
  location: LocationItem | null
  totalFiltered: number
  isFavorite: boolean
  userLocation?: { lat: number; lng: number } | null
  onToggleFavorite: (locationId: string) => void
  onStartRoute: (location: LocationItem) => void
  onClose: () => void
  onOpenDetail: (location: LocationItem) => void
  onPrev: () => void
  onNext: () => void
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  )

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 768px)')
    const handleChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches)
    }
    mediaQuery.addEventListener('change', handleChange)
    return () => mediaQuery.removeEventListener('change', handleChange)
  }, [])

  return isDesktop
}

export const LocationDrawer = memo(function LocationDrawer({
  location,
  totalFiltered,
  isFavorite,
  userLocation = null,
  onToggleFavorite,
  onStartRoute,
  onClose,
  onOpenDetail,
  onPrev,
  onNext,
}: LocationDrawerProps) {
  const isDesktop = useIsDesktop()

  return (
    <AnimatePresence>
      {location && (
        <motion.aside
          key="location-drawer"
          initial={isDesktop ? { x: 430, opacity: 0.7 } : { y: '100%', opacity: 0.85 }}
          animate={isDesktop ? { x: 0, opacity: 1 } : { y: 0, opacity: 1 }}
          exit={isDesktop ? { x: 430, opacity: 0 } : { y: '100%', opacity: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.9 }}
          aria-label={`Thông tin di tích ${location.name}`}
          className={[
            'pointer-events-auto fixed z-30 flex flex-col overflow-hidden border border-[#E2DDD5] bg-[#FAF8F5] shadow-[0_6px_26px_rgba(28,25,23,0.14)]',
            isDesktop
              ? 'top-[62px] right-3 bottom-[58px] w-[400px] rounded-lg'
              : 'inset-x-0 bottom-0 max-h-[84dvh] rounded-t-lg border-b-0',
          ].join(' ')}
        >
          {/* Thanh kéo gọn trên Mobile */}
          {!isDesktop && (
            <div className="flex shrink-0 items-center justify-center border-b border-[#E2DDD5]/60 bg-[#FAF8F5] py-2">
              <span className="h-1 w-10 rounded-sm bg-[#C7BEB2]" />
            </div>
          )}

          <DrawerContent
            location={location}
            totalFiltered={totalFiltered}
            isFavorite={isFavorite}
            userLocation={userLocation}
            onToggleFavorite={onToggleFavorite}
            onStartRoute={onStartRoute}
            onClose={onClose}
            onOpenDetail={onOpenDetail}
            onPrev={onPrev}
            onNext={onNext}
          />
        </motion.aside>
      )}
    </AnimatePresence>
  )
})

interface DrawerContentProps {
  location: LocationItem
  totalFiltered: number
  isFavorite: boolean
  userLocation: { lat: number; lng: number } | null
  onToggleFavorite: (locationId: string) => void
  onStartRoute: (location: LocationItem) => void
  onClose: () => void
  onOpenDetail: (location: LocationItem) => void
  onPrev: () => void
  onNext: () => void
}

function DrawerContent({
  location,
  totalFiltered,
  isFavorite,
  userLocation,
  onToggleFavorite,
  onStartRoute,
  onClose,
  onOpenDetail,
  onPrev,
  onNext,
}: DrawerContentProps) {
  const meta = CATEGORY_META[location.category]
  const CategoryIcon = meta.icon
  const isNational = location.rank === 'Cấp quốc gia'
  const hasImage = location.images.length > 0
  const canNavigate = totalFiltered > 1

  const distanceText = userLocation
    ? formatDistance(
        calculateDistanceKm(
          userLocation.lat,
          userLocation.lng,
          location.coordinates.lat,
          location.coordinates.lng
        )
      )
    : null

  const dossierFields = [
    { label: 'Loại hình di tích', value: location.heritageType },
    {
      label: 'Địa bàn',
      value: distanceText ? `${location.area} · ${distanceText}` : location.area,
    },
    ...(location.decisionNumber ? [{ label: 'Số quyết định', value: location.decisionNumber }] : []),
    ...(location.decisionDate ? [{ label: 'Ngày xếp hạng', value: location.decisionDate }] : []),
    ...(location.areaSize ? [{ label: 'Diện tích bảo vệ', value: location.areaSize }] : []),
  ]

  return (
    <>
      {/* Khung ảnh bìa hoặc nền giấy cổ điển có viền kép khi chưa có ảnh */}
      <div className="relative h-40 shrink-0 overflow-hidden border-b border-[#E2DDD5] sm:h-44">
        {hasImage ? (
          <>
            <img
              src={location.images[0]}
              alt={location.name}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#1C1917]/55 via-transparent to-[#1C1917]/20" />
          </>
        ) : (
          <div className="heritage-placeholder-pattern relative flex h-full w-full items-center justify-center p-3">
            {/* Viền kép cổ điển bên trong khung giấy ấm */}
            <div className="flex h-full w-full flex-col items-center justify-center rounded-[4px] border border-[#D4CCC0] p-1">
              <div className="flex h-full w-full flex-col items-center justify-center rounded-[2px] border border-[#D4CCC0]/70 px-4 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-md border border-[#D4CCC0] bg-[#FAF8F5]/85 text-[#57534E]">
                  <CategoryIcon className="h-5 w-5" style={{ color: meta.hex }} />
                </div>
                <p className="mt-2.5 text-[11px] font-medium tracking-[0.06em] text-[#78716C]">
                  Đang cập nhật ảnh tư liệu
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Cụm nút Mở rộng + Yêu thích + Đóng góc trên phải */}
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
          <button
            type="button"
            onClick={() => onOpenDetail(location)}
            aria-label="Mở cửa sổ lớn để đọc chi tiết"
            title="Đọc ở cửa sổ lớn hơn"
            className={[
              'flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border transition-colors',
              hasImage
                ? 'border-[#FAF8F5]/30 bg-[#1C1917]/80 text-[#FAF8F5] hover:bg-[#1C1917]'
                : 'border-[#D4CCC0] bg-[#FAF8F5] text-[#57534E] hover:bg-[#F1ECE4] hover:text-[#1C1917]',
            ].join(' ')}
          >
            <Expand className="h-3.5 w-3.5" />
          </button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => onToggleFavorite(location.id)}
            aria-label={isFavorite ? 'Bỏ khỏi danh sách đã lưu' : 'Lưu di tích yêu thích'}
            aria-pressed={isFavorite}
            title={isFavorite ? 'Bỏ lưu di tích' : 'Lưu di tích yêu thích'}
            className={[
              'flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border transition-colors',
              isFavorite
                ? 'border-[#8B1E24] bg-[#8B1E24] text-[#FAF8F5] hover:bg-[#6E161B]'
                : hasImage
                  ? 'border-[#FAF8F5]/30 bg-[#1C1917]/80 text-[#FAF8F5] hover:bg-[#1C1917]'
                  : 'border-[#D4CCC0] bg-[#FAF8F5] text-[#57534E] hover:bg-[#F1ECE4] hover:text-[#8B1E24]',
            ].join(' ')}
          >
            <Heart className={['h-3.5 w-3.5', isFavorite ? 'fill-[#FAF8F5]' : ''].join(' ')} />
          </motion.button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng thông tin di tích"
            className={[
              'flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border transition-colors',
              hasImage
                ? 'border-[#FAF8F5]/30 bg-[#1C1917]/80 text-[#FAF8F5] hover:bg-[#1C1917]'
                : 'border-[#D4CCC0] bg-[#FAF8F5] text-[#57534E] hover:bg-[#F1ECE4] hover:text-[#1C1917]',
            ].join(' ')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Thân bảng thông tin phong cách biên tập tạp chí */}
      <div className="flex-1 overflow-y-auto px-5 py-4 heritage-scroll">
        {/* Nhãn phân loại in hoa giãn chữ phân cách bằng dấu · */}
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] font-semibold tracking-wider uppercase">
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
        </div>

        {/* Tên di tích dùng font Lora đậm */}
        <h2 className="mt-2 font-serif text-[20px] leading-snug font-bold text-[#1C1917] sm:text-[22px]">
          {location.name}
        </h2>

        <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed text-[#57534E]">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#78716C]" />
          <span>{location.address}</span>
        </p>

        {/* Ghi chú rà soát tọa độ tinh giản */}
        {location.needsCoordinateVerify && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#9A6B2F]">
            <Compass className="h-3.5 w-3.5 shrink-0" />
            <span>Tọa độ đang rà soát thực địa</span>
          </p>
        )}

        {/* Lưới hồ sơ di tích 2 cột kẻ đường mảnh chuẩn biên tập */}
        <dl className="mt-4 grid grid-cols-2 border-y border-[#E2DDD5]">
          {dossierFields.map((field, index) => {
            const isSecondColumn = index % 2 === 1
            const isFirstRow = index < 2
            return (
              <div
                key={field.label}
                className={[
                  'py-2.5',
                  isSecondColumn ? 'border-l border-[#E2DDD5] pl-3' : 'pr-3',
                  !isFirstRow ? 'border-t border-[#E2DDD5]' : '',
                ].join(' ')}
              >
                <dt className="text-[10px] font-semibold tracking-[0.08em] text-[#78716C] uppercase">
                  {field.label}
                </dt>
                <dd className="mt-0.5 text-xs font-semibold text-[#1C1917]">{field.value}</dd>
              </div>
            )
          })}
        </dl>

        {/* Đoạn tóm tắt kiểu trích dẫn mở đầu */}
        <blockquote className="mt-4 border-l-2 border-[#8B1E24] bg-[#F4EFE7]/65 py-2.5 pr-3 pl-3.5 text-[13.5px] leading-relaxed text-[#57534E] italic">
          {location.summary}
        </blockquote>

        {/* Toàn bộ bài thuyết minh chi tiết ngay trong thanh bên */}
        {location.sections.length > 0 && (
          <div className="mt-5 space-y-5">
            {location.sections.map((section, index) => (
              <section key={`${location.id}-drawer-sec-${index}`} className="space-y-2">
                <h3 className="border-b border-[#E2DDD5] pb-1.5 font-serif text-[15px] leading-snug font-semibold text-[#1C1917]">
                  {section.heading}
                </h3>
                <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-[#1C1917]/90">
                  {section.content}
                </p>
              </section>
            ))}
          </div>
        )}

        {/* Từ khóa liên quan */}
        {location.tags && location.tags.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-1.5 border-t border-[#E2DDD5] pt-3.5">
            <Tag className="mr-0.5 h-3.5 w-3.5 text-[#78716C]" />
            {location.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-[4px] border border-[#E2DDD5] bg-[#F4EFE7] px-2 py-0.5 text-[11px] font-medium text-[#57534E]"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Footer cố định */}
      <div className="shrink-0 space-y-2 border-t border-[#E2DDD5] bg-[#F4EFE7] px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-5">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onStartRoute(location)}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md bg-[#8B1E24] px-3 py-2 text-[13px] font-medium text-[#FAF8F5] transition-colors hover:bg-[#6E161B]"
          >
            <Navigation className="h-3.5 w-3.5" />
            <span>Chỉ đường</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenDetail(location)}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#E2DDD5] bg-white px-3 py-2 text-[13px] font-medium text-[#1C1917] transition-colors hover:border-[#C7BEB2] hover:bg-[#FAF8F5]"
          >
            <Expand className="h-3.5 w-3.5 text-[#57534E]" />
            <span>Đọc toàn trang</span>
          </button>
        </div>

        {/* Điều hướng Trước / Tiếp */}
        <div className="flex items-center justify-between border-t border-[#E2DDD5] pt-2">
          <button
            type="button"
            onClick={onPrev}
            disabled={!canNavigate}
            className="flex cursor-pointer items-center gap-1 rounded-[4px] px-2 py-1 text-xs font-medium text-[#57534E] transition-colors hover:bg-[#E2DDD5]/60 hover:text-[#1C1917] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Di tích trước</span>
          </button>

          <button
            type="button"
            onClick={onNext}
            disabled={!canNavigate}
            className="flex cursor-pointer items-center gap-1 rounded-[4px] px-2 py-1 text-xs font-medium text-[#57534E] transition-colors hover:bg-[#E2DDD5]/60 hover:text-[#1C1917] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span>Di tích tiếp</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </>
  )
}
