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
      {/* 1. Cụm nút góc trên phải: Vệ tinh/Đường phố + Chỉ đường (Route) + Đã lưu (Heart) */}
      <div className="pointer-events-auto fixed top-3 right-3 z-20 flex items-center gap-1.5 select-none sm:gap-2">
        {/* Nút bật/tắt Ảnh vệ tinh ngay trên cùng bên phải */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.93 }}
          onClick={onToggleBaseMap}
          title={isSatellite ? 'Chuyển sang bản đồ đường phố' : 'Chuyển sang chế độ ảnh vệ tinh'}
          aria-label={isSatellite ? 'Chuyển sang bản đồ đường phố' : 'Chuyển sang ảnh vệ tinh'}
          aria-pressed={isSatellite}
          className={[
            'flex h-10 w-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border text-xs font-bold shadow-md shadow-slate-900/10 backdrop-blur-md transition-colors sm:w-auto sm:px-3',
            isSatellite
              ? 'border-[#2563EB] bg-[#2563EB] text-white hover:bg-blue-700'
              : 'border-slate-200/80 bg-white/95 text-slate-800 hover:bg-white hover:text-[#2563EB]',
          ].join(' ')}
        >
          {isSatellite ? (
            <>
              <MapIcon className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Đường phố</span>
            </>
          ) : (
            <>
              <Satellite className="h-4 w-4 shrink-0 text-[#2563EB]" />
              <span className="hidden sm:inline">Vệ tinh</span>
            </>
          )}
        </motion.button>

        {!editMode && (
          <>
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={onToggleRoute}
              title={isRouteOpen ? 'Đóng bảng chỉ đường' : 'Chỉ đường trên bản đồ'}
              aria-label={isRouteOpen ? 'Đóng bảng chỉ đường' : 'Chỉ đường trên bản đồ'}
              aria-pressed={isRouteOpen}
              className={[
                'flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border shadow-md shadow-slate-900/8 backdrop-blur-md transition-colors',
                isRouteOpen
                  ? 'border-[#2563EB] bg-[#2563EB] text-white'
                  : 'border-slate-200/80 bg-white/95 text-slate-700 hover:bg-white hover:text-[#2563EB]',
              ].join(' ')}
            >
              <Route className="h-[18px] w-[18px]" />
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={onToggleFavoritesOnly}
              title={
                favoritesOnly
                  ? 'Đang lọc di tích đã lưu (bấm để xem tất cả)'
                  : 'Xem danh sách di tích đã lưu'
              }
              aria-label="Lọc di tích đã lưu"
              aria-pressed={favoritesOnly}
              className={[
                'relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border shadow-md shadow-slate-900/8 backdrop-blur-md transition-colors',
                favoritesOnly
                  ? 'border-rose-500 bg-rose-500 text-white'
                  : 'border-slate-200/80 bg-white/95 text-slate-700 hover:bg-white hover:text-rose-600',
              ].join(' ')}
            >
              <Heart
                className={[
                  'h-[18px] w-[18px]',
                  favoritesOnly ? 'fill-white text-white' : '',
                ].join(' ')}
              />
              {favoritesCount > 0 && (
                <span
                  className={[
                    'absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold shadow-xs',
                    favoritesOnly
                      ? 'border border-rose-500 bg-white text-rose-600'
                      : 'border border-white bg-rose-500 text-white',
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
          'pointer-events-auto fixed top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-2.5 select-none transition-all duration-300 ease-out',
          isDrawerOpen ? 'right-3 md:right-[424px]' : 'right-3',
        ].join(' ')}
        aria-label="Điều khiển bản đồ"
      >
        {/* Card điều khiển dọc: Phóng to / Zoom / Thu nhỏ / Nghiêng 3D / Toàn màn hình */}
        <div className="flex w-10 flex-col items-center overflow-hidden rounded-xl border border-slate-200/80 bg-white/95 p-1 shadow-md shadow-slate-900/10 backdrop-blur-md">
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={onZoomIn}
            title="Phóng to"
            aria-label="Phóng to"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950"
          >
            <Plus className="h-4 w-4" />
          </motion.button>

          {/* Mức zoom real-time cập nhật trực tiếp qua rAF (0 React re-render) */}
          <div
            id="heritage-zoom-readout"
            title="Mức thu phóng hiện tại"
            className="flex h-7 w-full items-center justify-center font-mono text-[11px] font-bold text-slate-600 tabular-nums"
          >
            13.5
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={onZoomOut}
            title="Thu nhỏ"
            aria-label="Thu nhỏ"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950"
          >
            <Minus className="h-4 w-4" />
          </motion.button>

          <div className="my-1 h-px w-6 bg-slate-200/80" />

          {/* Nút bật/tắt góc nghiêng 3D / 2D */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={onToggleTilt}
            title={isTilted ? 'Chuyển về góc nhìn phẳng (2D)' : 'Bật góc nhìn nghiêng (3D)'}
            aria-label={isTilted ? 'Chuyển về góc nhìn phẳng 2D' : 'Bật góc nhìn nghiêng 3D'}
            aria-pressed={isTilted}
            className={[
              'flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[11px] font-extrabold tracking-tight transition-colors',
              isTilted
                ? 'bg-[#2563EB] text-white shadow-xs hover:bg-blue-700'
                : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950',
            ].join(' ')}
          >
            {isTilted ? '3D' : '2D'}
          </motion.button>

          <div className="my-1 h-px w-6 bg-slate-200/80" />

          {/* Toàn màn hình */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Xem toàn màn hình'}
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Xem toàn màn hình'}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950"
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </motion.button>
        </div>
      </div>

      {/* 3. Thanh thông tin góc dưới trái: Thước tỷ lệ MapLibre + Tọa độ Lat, Lng real-time */}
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
          className="pointer-events-auto hidden h-7 items-center rounded-[10px] border border-slate-200/80 bg-white/95 px-2.5 font-mono text-[11px] font-medium text-slate-700 shadow-md shadow-slate-900/8 backdrop-blur-md tabular-nums sm:inline-flex"
        >
          15.84000, 108.20200
        </div>
      </div>

      {/* 4. Thanh thông tin góc dưới phải: Bộ đếm gọn + La bàn chỉ hướng Bắc */}
      <div className="pointer-events-auto fixed right-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] z-20 flex items-center gap-2 select-none">
        {!editMode && (
          <div className="flex h-9 items-center gap-1.5 rounded-full border border-slate-200/80 bg-white/95 px-2.5 text-xs font-medium text-slate-600 shadow-md shadow-slate-900/8 backdrop-blur-md sm:px-3">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="hidden sm:inline">
              Hiển thị: <strong className="font-bold text-slate-900">{filteredCount}</strong> /{' '}
              {totalCount} di tích
            </span>
            <span className="sm:hidden">
              <strong className="font-bold text-slate-900">{filteredCount}</strong>/{totalCount}
            </span>
          </div>
        )}

        {/* Nút la bàn chữ N + kim đỏ/xám xoay trực tiếp qua rAF */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={onResetNorth}
          title="Đưa bản đồ về hướng Bắc"
          aria-label="Đưa bản đồ về hướng Bắc"
          className="flex h-9 w-9 cursor-pointer flex-col items-center justify-center rounded-full border border-slate-200/80 bg-white/95 shadow-md shadow-slate-900/10 backdrop-blur-md transition-colors hover:bg-white"
        >
          <span className="text-[8px] leading-none font-extrabold text-slate-700">N</span>
          <svg
            id="heritage-compass-needle"
            viewBox="0 0 16 16"
            className="mt-0.5 h-3.5 w-3.5 will-change-transform"
            aria-hidden="true"
          >
            <polygon points="8,1 11.2,8.5 8,7 4.8,8.5" fill="#DC2626" />
            <polygon points="8,15 4.8,7.5 8,9 11.2,7.5" fill="#94A3B8" />
          </svg>
        </motion.button>
      </div>
    </>
  )
})
