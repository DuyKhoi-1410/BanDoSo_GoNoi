import { memo, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Heart,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Route,
  Satellite,
} from 'lucide-react'
import type { BaseMapType } from '../../types/location'

interface MapControlsProps {
  baseMap: BaseMapType
  isTilted: boolean
  filteredCount: number
  totalCount: number
  isRouteOpen?: boolean
  favoritesOnly?: boolean
  favoritesCount?: number
  isDrawerOpen?: boolean
  editMode?: boolean
  onToggleBaseMap: () => void
  onZoomIn: () => void
  onZoomOut: () => void
  onToggleTilt: () => void
  onResetNorth: () => void
  onToggleRoute?: () => void
  onToggleFavoritesOnly?: () => void
}

export const MapControls = memo(function MapControls({
  baseMap,
  isTilted,
  filteredCount,
  totalCount,
  isRouteOpen = false,
  favoritesOnly = false,
  favoritesCount = 0,
  isDrawerOpen = false,
  editMode = false,
  onToggleBaseMap,
  onZoomIn,
  onZoomOut,
  onToggleTilt,
  onResetNorth,
  onToggleRoute,
  onToggleFavoritesOnly,
}: MapControlsProps) {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const isSatellite = baseMap === 'satellite'

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange)
  }, [])

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // Bỏ qua nếu trình duyệt không hỗ trợ Fullscreen API
    }
  }

  return (
    <>
      {/* 1. Cụm nút góc trên phải: Vệ tinh/Đường phố + Chỉ đường + Đã lưu */}
      <div className="pointer-events-auto fixed top-3 right-3 z-20 flex items-center gap-1.5 select-none">
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={onToggleBaseMap}
          title={isSatellite ? 'Chuyển sang bản đồ đường phố' : 'Chuyển sang chế độ ảnh vệ tinh'}
          aria-label={isSatellite ? 'Chuyển sang bản đồ đường phố' : 'Chuyển sang ảnh vệ tinh'}
          aria-pressed={isSatellite}
          className={[
            'flex h-10 w-10 cursor-pointer items-center justify-center gap-1.5 rounded-md border text-[13px] font-medium shadow-[0_2px_10px_rgba(28,25,23,0.08)] transition-colors sm:w-auto sm:px-3',
            isSatellite
              ? 'border-[#1C1917] bg-[#1C1917] text-[#FAF8F5] hover:bg-[#292524]'
              : 'border-[#E2DDD5] bg-[#FAF8F5] text-[#1C1917] hover:bg-[#F1ECE4]',
          ].join(' ')}
        >
          {isSatellite ? (
            <>
              <MapIcon className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Đường phố</span>
            </>
          ) : (
            <>
              <Satellite className="h-4 w-4 shrink-0 text-[#8B1E24]" />
              <span className="hidden sm:inline">Vệ tinh</span>
            </>
          )}
        </motion.button>

        {!editMode && (
          <>
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={onToggleRoute}
              title={isRouteOpen ? 'Đóng bảng chỉ đường' : 'Chỉ đường trên bản đồ'}
              aria-label={isRouteOpen ? 'Đóng bảng chỉ đường' : 'Chỉ đường trên bản đồ'}
              aria-pressed={isRouteOpen}
              className={[
                'flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border shadow-[0_2px_10px_rgba(28,25,23,0.08)] transition-colors',
                isRouteOpen
                  ? 'border-[#8B1E24] bg-[#8B1E24] text-[#FAF8F5] hover:bg-[#6E161B]'
                  : 'border-[#E2DDD5] bg-[#FAF8F5] text-[#57534E] hover:bg-[#F1ECE4] hover:text-[#1C1917]',
              ].join(' ')}
            >
              <Route className="h-[18px] w-[18px]" />
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={onToggleFavoritesOnly}
              title={
                favoritesOnly
                  ? 'Đang lọc di tích đã lưu (bấm để xem tất cả)'
                  : 'Xem danh sách di tích đã lưu'
              }
              aria-label="Lọc di tích đã lưu"
              aria-pressed={favoritesOnly}
              className={[
                'relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-md border shadow-[0_2px_10px_rgba(28,25,23,0.08)] transition-colors',
                favoritesOnly
                  ? 'border-[#8B1E24] bg-[#8B1E24] text-[#FAF8F5] hover:bg-[#6E161B]'
                  : 'border-[#E2DDD5] bg-[#FAF8F5] text-[#57534E] hover:bg-[#F1ECE4] hover:text-[#8B1E24]',
              ].join(' ')}
            >
              <Heart
                className={[
                  'h-[18px] w-[18px]',
                  favoritesOnly ? 'fill-[#FAF8F5] text-[#FAF8F5]' : '',
                ].join(' ')}
              />
              {favoritesCount > 0 && (
                <span
                  className={[
                    'absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-md px-1 text-[10px] font-bold',
                    favoritesOnly
                      ? 'border border-[#8B1E24] bg-[#FAF8F5] text-[#8B1E24]'
                      : 'border border-[#FAF8F5] bg-[#8B1E24] text-[#FAF8F5]',
                  ].join(' ')}
                >
                  {favoritesCount}
                </span>
              )}
            </motion.button>
          </>
        )}
      </div>

      {/* 2. Cụm điều khiển bản đồ dọc giữa bên phải */}
      <div
        className={[
          'pointer-events-auto fixed top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-2 select-none transition-all duration-300 ease-out',
          isDrawerOpen ? 'right-3 md:right-[424px]' : 'right-3',
        ].join(' ')}
        aria-label="Điều khiển bản đồ"
      >
        <div className="flex w-10 flex-col items-center overflow-hidden rounded-md border border-[#E2DDD5] bg-[#FAF8F5] p-1 shadow-[0_2px_10px_rgba(28,25,23,0.08)]">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onZoomIn}
            title="Phóng to"
            aria-label="Phóng to"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[4px] text-[#57534E] transition-colors hover:bg-[#F1ECE4] hover:text-[#1C1917]"
          >
            <Plus className="h-4 w-4" />
          </motion.button>

          {/* Mức zoom real-time cập nhật trực tiếp qua rAF */}
          <div
            id="heritage-zoom-readout"
            title="Mức thu phóng hiện tại"
            className="flex h-7 w-full items-center justify-center font-mono text-[11px] font-semibold text-[#57534E] tabular-nums"
          >
            13.5
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onZoomOut}
            title="Thu nhỏ"
            aria-label="Thu nhỏ"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[4px] text-[#57534E] transition-colors hover:bg-[#F1ECE4] hover:text-[#1C1917]"
          >
            <Minus className="h-4 w-4" />
          </motion.button>

          <div className="my-1 h-px w-6 bg-[#E2DDD5]" />

          {/* Nút bật/tắt góc nghiêng 3D / 2D */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={onToggleTilt}
            title={isTilted ? 'Chuyển về góc nhìn phẳng (2D)' : 'Bật góc nhìn nghiêng (3D)'}
            aria-label={isTilted ? 'Chuyển về góc nhìn phẳng 2D' : 'Bật góc nhìn nghiêng 3D'}
            aria-pressed={isTilted}
            className={[
              'flex h-8 w-8 cursor-pointer items-center justify-center rounded-[4px] text-[11px] font-bold tracking-tight transition-colors',
              isTilted
                ? 'bg-[#8B1E24] text-[#FAF8F5] hover:bg-[#6E161B]'
                : 'text-[#57534E] hover:bg-[#F1ECE4] hover:text-[#1C1917]',
            ].join(' ')}
          >
            {isTilted ? '3D' : '2D'}
          </motion.button>

          <div className="my-1 h-px w-6 bg-[#E2DDD5]" />

          {/* Toàn màn hình */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Xem toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Xem toàn màn hình'}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[4px] text-[#57534E] transition-colors hover:bg-[#F1ECE4] hover:text-[#1C1917]"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </motion.button>
        </div>
      </div>

      {/* 3. Thanh thông tin góc dưới trái: Thước tỷ lệ + Tọa độ Lat, Lng */}
      <div
        className={[
          'pointer-events-none fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] z-20 flex items-center gap-2 select-none',
          editMode ? 'left-3 hidden md:left-[432px] md:flex' : 'left-3',
        ].join(' ')}
      >
        <div id="heritage-scale-slot" className="heritage-scale-slot pointer-events-auto" />

        <div
          id="heritage-mouse-coords"
          title="Tọa độ con trỏ chuột (Vĩ độ, Kinh độ)"
          className="pointer-events-auto hidden h-7 items-center rounded-md border border-[#E2DDD5] bg-[#FAF8F5] px-2.5 font-mono text-[11px] font-medium text-[#57534E] shadow-[0_2px_10px_rgba(28,25,23,0.08)] tabular-nums sm:inline-flex"
        >
          15.84000, 108.20200
        </div>
      </div>

      {/* 4. Thanh thông tin góc dưới phải: Bộ đếm gọn + La bàn hướng Bắc */}
      <div className="pointer-events-auto fixed right-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] z-20 flex items-center gap-2 select-none">
        {!editMode && (
          <div className="flex h-9 items-center gap-2 rounded-md border border-[#E2DDD5] bg-[#FAF8F5] px-3 text-xs font-medium text-[#57534E] shadow-[0_2px_10px_rgba(28,25,23,0.08)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#8B1E24]" />
            <span className="hidden sm:inline">
              Hiển thị <strong className="font-semibold text-[#1C1917]">{filteredCount}</strong> /{' '}
              {totalCount} di tích
            </span>
            <span className="sm:hidden">
              <strong className="font-semibold text-[#1C1917]">{filteredCount}</strong>/{totalCount}
            </span>
          </div>
        )}

        {/* Nút la bàn chữ N + kim đỏ son / xám đá */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={onResetNorth}
          title="Đưa bản đồ về hướng Bắc"
          aria-label="Đưa bản đồ về hướng Bắc"
          className="flex h-9 w-9 cursor-pointer flex-col items-center justify-center rounded-md border border-[#E2DDD5] bg-[#FAF8F5] shadow-[0_2px_10px_rgba(28,25,23,0.08)] transition-colors hover:bg-[#F1ECE4]"
        >
          <span className="text-[8px] leading-none font-bold text-[#1C1917]">N</span>
          <svg
            id="heritage-compass-needle"
            viewBox="0 0 16 16"
            className="mt-0.5 h-3.5 w-3.5 will-change-transform"
            aria-hidden="true"
          >
            <polygon points="8,1 11.2,8.5 8,7 4.8,8.5" fill="#8B1E24" />
            <polygon points="8,15 4.8,7.5 8,9 11.2,7.5" fill="#A8A29E" />
          </svg>
        </motion.button>
      </div>
    </>
  )
})
