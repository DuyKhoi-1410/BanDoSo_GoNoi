import { memo, useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Compass,
  Expand,
  FileText,
  Heart,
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

interface LocationDrawerProps {
  location: LocationItem | null
  currentIndex: number
  totalFiltered: number
  isFavorite: boolean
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
  currentIndex,
  totalFiltered,
  isFavorite,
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
          initial={isDesktop ? { x: 430, opacity: 0.6 } : { y: '100%', opacity: 0.8 }}
          animate={isDesktop ? { x: 0, opacity: 1 } : { y: 0, opacity: 1 }}
          exit={isDesktop ? { x: 430, opacity: 0 } : { y: '100%', opacity: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 32, mass: 0.9 }}
          aria-label={`Thông tin di tích ${location.name}`}
          className={[
            'pointer-events-auto fixed z-30 flex flex-col overflow-hidden border border-slate-200/80 bg-white/95 shadow-2xl shadow-slate-900/20 backdrop-blur-xl',
            isDesktop
              ? 'top-[64px] right-3 bottom-[58px] w-[400px] rounded-3xl'
              : 'inset-x-0 bottom-0 max-h-[82dvh] rounded-t-3xl border-b-0',
          ].join(' ')}
        >
          {/* Thanh kéo nhỏ trên đầu khi hiển thị dạng Bottom Sheet trên Mobile */}
          {!isDesktop && (
            <div className="flex shrink-0 items-center justify-center pt-2.5 pb-1">
              <span className="h-1.5 w-11 rounded-full bg-slate-300/90" />
            </div>
          )}

          {/* Nội dung cuộn bên trong drawer */}
          <DrawerContent
            location={location}
            currentIndex={currentIndex}
            totalFiltered={totalFiltered}
            isFavorite={isFavorite}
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
  currentIndex: number
  totalFiltered: number
  isFavorite: boolean
  onToggleFavorite: (locationId: string) => void
  onStartRoute: (location: LocationItem) => void
  onClose: () => void
  onOpenDetail: (location: LocationItem) => void
  onPrev: () => void
  onNext: () => void
}

function DrawerContent({
  location,
  currentIndex,
  totalFiltered,
  isFavorite,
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

  return (
    <>
      {/* Khung ảnh bìa / Thẻ nghệ thuật Gradient */}
      <div className="relative h-40 shrink-0 overflow-hidden sm:h-44">
        {hasImage ? (
          <>
            <img
              src={location.images[0]}
              alt={location.name}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/15 to-transparent" />
          </>
        ) : (
          <div
            className={`relative flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${meta.heroGradient} px-6 text-white`}
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-15"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 20% 25%, rgba(255,255,255,0.7) 1px, transparent 1px), radial-gradient(circle at 80% 75%, rgba(255,255,255,0.6) 1px, transparent 1px)',
                backgroundSize: '26px 26px',
              }}
            />
            <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-white/25 bg-white/15 shadow-inner backdrop-blur-sm">
              <CategoryIcon className="h-6 w-6 text-white" />
            </div>
            <p className="relative mt-2 text-xs font-medium tracking-wide text-white/80">
              Đang cập nhật hình ảnh thực tế
            </p>
          </div>
        )}

        {/* Số thứ tự di tích góc trên trái */}
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span className="rounded-full border border-white/30 bg-slate-950/45 px-2.5 py-1 text-xs font-bold tracking-wider text-white backdrop-blur-md">
            {formatHeritageStt(location.stt)}
          </span>
          <span className="rounded-full border border-white/25 bg-white/20 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-md">
            {location.area}
          </span>
        </div>

        {/* Cụm nút Mở rộng xem lớn + Yêu thích (Tim) + Đóng drawer góc trên phải */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenDetail(location)}
            aria-label="Mở cửa sổ lớn để đọc chi tiết"
            title="Xem ở cửa sổ lớn hơn"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-slate-950/45 text-white backdrop-blur-md transition-colors hover:bg-slate-950/70"
          >
            <Expand className="h-3.5 w-3.5" />
          </button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.86 }}
            onClick={() => onToggleFavorite(location.id)}
            aria-label={isFavorite ? 'Bỏ khỏi danh sách đã lưu' : 'Lưu di tích yêu thích'}
            aria-pressed={isFavorite}
            title={isFavorite ? 'Bỏ lưu di tích' : 'Lưu di tích yêu thích'}
            className={[
              'flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border backdrop-blur-md transition-colors',
              isFavorite
                ? 'border-rose-300 bg-rose-500 text-white hover:bg-rose-600'
                : 'border-white/30 bg-slate-950/45 text-white hover:bg-slate-950/70',
            ].join(' ')}
          >
            <Heart className={['h-4 w-4', isFavorite ? 'fill-white' : ''].join(' ')} />
          </motion.button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng thông tin di tích"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-slate-950/45 text-white backdrop-blur-md transition-colors hover:bg-slate-950/70"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Thân bảng thông tin cuộn — hiển thị ĐẦY ĐỦ hồ sơ & toàn bộ bài thuyết minh chi tiết ngay tại đây */}
      <div className="flex-1 overflow-y-auto px-5 py-4 heritage-scroll">
        {/* Huy hiệu Nhóm công trình + Cấp xếp hạng */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${meta.badgeClass}`}
          >
            <CategoryIcon className="h-3.5 w-3.5" />
            {meta.label}
          </span>

          {isNational ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100/90 px-2.5 py-1 text-xs font-bold text-amber-900 shadow-2xs">
              <Star className="h-3 w-3 fill-amber-500 text-amber-600" />
              {location.rank}
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full border border-sky-200/80 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-800">
              {location.rank}
            </span>
          )}
        </div>

        {/* Tên di tích & Địa chỉ */}
        <h2 className="mt-3 text-lg leading-snug font-bold text-slate-900 sm:text-xl">
          {location.name}
        </h2>

        <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed text-slate-600">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>{location.address}</span>
        </p>

        {/* Tag rà soát tọa độ nếu cần */}
        {location.needsCoordinateVerify && (
          <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl border border-amber-200/80 bg-amber-50/80 px-2.5 py-1 text-[11px] font-medium text-amber-800">
            <Compass className="h-3.5 w-3.5 text-amber-600" />
            <span>Tọa độ đang rà soát thực địa</span>
          </div>
        )}

        {/* Khối thông tin hồ sơ di tích */}
        <div className="mt-3.5 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200/75 bg-slate-50/80 p-3 text-xs">
          <div>
            <span className="text-[11px] text-slate-500">Loại hình di tích</span>
            <p className="mt-0.5 font-semibold text-slate-800">{location.heritageType}</p>
          </div>
          {location.areaSize && (
            <div>
              <span className="flex items-center gap-1 text-[11px] text-slate-500">
                <Maximize2 className="h-3 w-3" />
                Diện tích bảo vệ
              </span>
              <p className="mt-0.5 font-semibold text-slate-800">{location.areaSize}</p>
            </div>
          )}
          {location.decisionNumber && (
            <div>
              <span className="flex items-center gap-1 text-[11px] text-slate-500">
                <FileText className="h-3 w-3" />
                Số quyết định
              </span>
              <p className="mt-0.5 font-semibold text-slate-800">{location.decisionNumber}</p>
            </div>
          )}
          {location.decisionDate && (
            <div>
              <span className="flex items-center gap-1 text-[11px] text-slate-500">
                <Calendar className="h-3 w-3" />
                Ngày xếp hạng
              </span>
              <p className="mt-0.5 font-semibold text-slate-800">{location.decisionDate}</p>
            </div>
          )}
        </div>

        {/* Đoạn tóm tắt mở đầu */}
        <p className="mt-3.5 rounded-xl border-l-3 border-slate-900 bg-slate-50/85 px-3 py-2.5 text-[13px] leading-relaxed font-medium text-slate-700 italic">
          {location.summary}
        </p>

        {/* Toàn bộ nội dung thuyết minh chi tiết đọc trực tiếp ngay trong thanh bên */}
        {location.sections.length > 0 && (
          <div className="mt-4 space-y-4 border-t border-slate-200/75 pt-4">
            {location.sections.map((section, index) => (
              <section key={`${location.id}-drawer-sec-${index}`} className="space-y-1.5">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <span
                    className="h-4 w-1 shrink-0 rounded-full"
                    style={{ backgroundColor: meta.hex }}
                  />
                  <span>{section.heading}</span>
                </h3>
                <p className="whitespace-pre-line pl-3 text-[13px] leading-6 text-slate-700">
                  {section.content}
                </p>
              </section>
            ))}
          </div>
        )}

        {/* Tags liên quan */}
        {location.tags && location.tags.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
            <Tag className="mr-0.5 h-3.5 w-3.5 text-slate-400" />
            {location.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Footer cố định: Chỉ đường + Xem lớn hơn + Trước / Tiếp */}
      <div className="shrink-0 space-y-2 border-t border-slate-200/80 bg-white/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:px-5">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onStartRoute(location)}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/80 px-3 py-2 text-xs font-semibold text-[#1D4ED8] shadow-xs transition-colors hover:border-blue-300 hover:bg-blue-100/80 sm:text-[13px]"
          >
            <Navigation className="h-4 w-4 text-[#2563EB]" />
            <span>Chỉ đường</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenDetail(location)}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 sm:text-[13px]"
          >
            <Expand className="h-3.5 w-3.5" />
            <span>Xem chi tiết lớn</span>
          </button>
        </div>

        {/* Điều hướng Trước / Tiếp trong danh sách đang lọc */}
        <div className="flex items-center justify-between border-t border-slate-100 pt-2">
          <button
            type="button"
            onClick={onPrev}
            disabled={!canNavigate}
            className="flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Trước</span>
          </button>

          <span className="text-xs font-medium text-slate-500">
            {totalFiltered > 0 && currentIndex >= 0
              ? `Di tích ${currentIndex + 1} / ${totalFiltered}`
              : 'Di tích đang chọn'}
          </span>

          <button
            type="button"
            onClick={onNext}
            disabled={!canNavigate}
            className="flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span>Tiếp</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </>
  )
}
