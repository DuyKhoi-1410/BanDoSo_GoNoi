import { type KeyboardEvent, memo, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowUpRight,
  Crosshair,
  Heart,
  MapPin,
  Menu,
  RotateCcw,
  Search,
  Star,
  X,
} from 'lucide-react'
import { CATEGORY_META } from '../../data/categories'
import type { LocationCategory, LocationItem } from '../../types/location'
import { formatHeritageStt, matchesVietnameseQuery, normalizeVietnamese } from '../../utils/text'

const TOP_CATEGORIES: LocationCategory[] = [
  'dinh-lang-tin-nguong',
  'lang-mo-danh-nhan',
  'den-tho-can-cu-cm',
  'chung-tich-co-so-cm',
]

interface SearchFilterBarProps {
  allLocations: LocationItem[]
  selectedCategory: LocationCategory | 'all'
  nationalOnly: boolean
  favoritesOnly: boolean
  favoriteIds: Set<string>
  filteredLocations: LocationItem[]
  totalCount: number
  selectedLocationId: string | null
  isListOpen: boolean
  onCategoryChange: (category: LocationCategory | 'all') => void
  onNationalOnlyChange: (value: boolean) => void
  onResetOverview: () => void
  onResetFilters: () => void
  onToggleList: () => void
  onCloseList: () => void
  onSelectLocation: (location: LocationItem) => void
  onSelectSearchResult: (location: LocationItem) => void
}

export const SearchFilterBar = memo(function SearchFilterBar({
  allLocations,
  selectedCategory,
  nationalOnly,
  favoritesOnly,
  favoriteIds,
  filteredLocations,
  totalCount,
  selectedLocationId,
  isListOpen,
  onCategoryChange,
  onNationalOnlyChange,
  onResetOverview,
  onResetFilters,
  onToggleList,
  onCloseList,
  onSelectLocation,
  onSelectSearchResult,
}: SearchFilterBarProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const searchBoxRef = useRef<HTMLDivElement | null>(null)

  const hasAnyFilter = selectedCategory !== 'all' || nationalOnly || favoritesOnly

  // Tìm kiếm gợi ý địa điểm (không lọc ẩn marker trên bản đồ)
  const searchResults = useMemo(() => {
    const trimmed = searchQuery.trim()
    if (!trimmed) return []

    const normQuery = normalizeVietnamese(trimmed)
    const matched = allLocations.filter((item) => {
      const searchableText = [
        item.name,
        item.address,
        item.summary,
        item.area,
        item.heritageType,
        item.decisionNumber ?? '',
        ...(item.tags ?? []),
      ].join(' ')
      return matchesVietnameseQuery(searchableText, trimmed)
    })

    // Ưu tiên kết quả khớp tên di tích lên đầu
    return matched.sort((a, b) => {
      const aName = normalizeVietnamese(a.name)
      const bName = normalizeVietnamese(b.name)
      const aStarts = aName.startsWith(normQuery) ? 0 : aName.includes(normQuery) ? 1 : 2
      const bStarts = bName.startsWith(normQuery) ? 0 : bName.includes(normQuery) ? 1 : 2
      if (aStarts !== bStarts) return aStarts - bStarts
      return a.stt - b.stt
    })
  }, [allLocations, searchQuery])

  // Đóng danh sách gợi ý khi click ra ngoài ô tìm kiếm
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setIsSearchOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handlePickResult = (item: LocationItem) => {
    setSearchQuery(item.name)
    setIsSearchOpen(false)
    onSelectSearchResult(item)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!searchQuery.trim()) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setIsSearchOpen(true)
      setActiveIndex((prev) =>
        searchResults.length === 0 ? 0 : (prev + 1) % searchResults.length
      )
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setIsSearchOpen(true)
      setActiveIndex((prev) =>
        searchResults.length === 0
          ? 0
          : (prev - 1 + searchResults.length) % searchResults.length
      )
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const target = searchResults[activeIndex] ?? searchResults[0]
      if (target) {
        handlePickResult(target)
      }
    } else if (event.key === 'Escape') {
      setIsSearchOpen(false)
    }
  }

  const handleSearchButtonClick = () => {
    if (!searchQuery.trim()) return
    const target = searchResults[activeIndex] ?? searchResults[0]
    if (target) {
      handlePickResult(target)
    } else {
      setIsSearchOpen(true)
    }
  }

  const renderCategoryPills = () => (
    <>
      {TOP_CATEGORIES.map((catId) => {
        const cat = CATEGORY_META[catId]
        const Icon = cat.icon
        const active = selectedCategory === catId

        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => onCategoryChange(active ? 'all' : cat.id)}
            aria-pressed={active}
            className={[
              'flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold shadow-md shadow-slate-900/5 backdrop-blur-md transition-all',
              active
                ? cat.activePillClass
                : 'border-slate-200/80 bg-white/95 text-slate-700 hover:border-slate-300 hover:bg-white hover:text-slate-950',
            ].join(' ')}
          >
            <Icon
              className="h-3.5 w-3.5 shrink-0"
              style={active ? undefined : { color: cat.hex }}
            />
            <span className="whitespace-nowrap">{cat.label}</span>
          </button>
        )
      })}

      {/* Nút lọc di tích Cấp quốc gia */}
      <button
        type="button"
        onClick={() => onNationalOnlyChange(!nationalOnly)}
        aria-pressed={nationalOnly}
        className={[
          'flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold shadow-md shadow-slate-900/5 backdrop-blur-md transition-all',
          nationalOnly
            ? 'border-amber-500 bg-amber-500 text-white shadow-sm'
            : 'border-slate-200/80 bg-white/95 text-slate-700 hover:border-amber-300 hover:bg-amber-50/90 hover:text-amber-900',
        ].join(' ')}
      >
        <Star
          className={[
            'h-3.5 w-3.5 shrink-0',
            nationalOnly ? 'fill-white text-white' : 'fill-amber-400 text-amber-500',
          ].join(' ')}
        />
        <span className="whitespace-nowrap">Cấp quốc gia</span>
      </button>
    </>
  )

  const showSuggestions = isSearchOpen && searchQuery.trim().length > 0

  return (
    <div className="pointer-events-none fixed top-3 right-[144px] left-3 z-20 flex flex-col gap-2 sm:right-[218px]">
      {/* Hàng trên cùng: Ô tìm kiếm địa điểm (+ Nút toàn cảnh & lọc nhóm trên desktop) */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Khối ô tìm kiếm + dropdown gợi ý địa điểm */}
        <div ref={searchBoxRef} className="pointer-events-auto relative w-full sm:w-[296px] sm:shrink-0">
          <div className="flex h-10 w-full items-center gap-1 rounded-full border border-slate-200/80 bg-white/95 px-1.5 shadow-md shadow-slate-900/8 backdrop-blur-md transition-shadow focus-within:border-slate-300 focus-within:shadow-lg sm:gap-1.5">
            <button
              type="button"
              onClick={() => {
                setIsSearchOpen(false)
                onToggleList()
              }}
              aria-expanded={isListOpen}
              aria-label={isListOpen ? 'Đóng danh sách di tích' : 'Mở danh sách 21 di tích'}
              title={isListOpen ? 'Đóng danh sách di tích' : 'Mở danh sách 21 di tích'}
              className={[
                'flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors',
                isListOpen
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950',
              ].join(' ')}
            >
              <Menu className="h-4 w-4" />
            </button>

            <input
              type="text"
              value={searchQuery}
              onFocus={() => {
                if (searchQuery.trim()) {
                  setIsSearchOpen(true)
                  onCloseList()
                }
              }}
              onChange={(e) => {
                const val = e.target.value
                setSearchQuery(val)
                setActiveIndex(0)
                setIsSearchOpen(val.trim().length > 0)
                if (val.trim().length > 0 && isListOpen) {
                  onCloseList()
                }
              }}
              onKeyDown={handleKeyDown}
              placeholder="Tìm địa điểm di tích..."
              aria-label="Tìm kiếm địa điểm di tích"
              aria-autocomplete="list"
              aria-expanded={showSuggestions}
              className="min-w-0 flex-1 bg-transparent text-[15px] font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none sm:text-[13px]"
            />

            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('')
                  setIsSearchOpen(false)
                }}
                aria-label="Xóa từ khóa tìm kiếm"
                className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={handleSearchButtonClick}
              aria-label="Đi tới địa điểm tìm thấy"
              title="Đi tới địa điểm"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>

          {/* Dropdown kết quả tìm kiếm địa điểm (bấm để bay thẳng tới địa điểm) */}
          <AnimatePresence>
            {showSuggestions && (
              <motion.div
                key="search-suggestions-dropdown"
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                role="listbox"
                className="absolute top-12 left-0 z-40 max-h-[42dvh] w-[calc(100vw-1.5rem)] max-w-[368px] overflow-y-auto rounded-2xl border border-slate-200/85 bg-white/95 p-1.5 shadow-xl shadow-slate-900/15 backdrop-blur-md heritage-scroll sm:max-h-[55dvh] sm:w-[360px]"
              >
                {searchResults.length === 0 ? (
                  <div className="px-3 py-5 text-center text-xs text-slate-500">
                    Không tìm thấy địa điểm nào khớp với{' '}
                    <strong className="text-slate-800">“{searchQuery.trim()}”</strong>
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    <div className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Kết quả địa điểm ({searchResults.length}) · Enter để đi tới
                    </div>
                    {searchResults.map((item, idx) => {
                      const meta = CATEGORY_META[item.category]
                      const Icon = meta.icon
                      const isHighlighted = idx === activeIndex

                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={isHighlighted}
                          onMouseEnter={() => setActiveIndex(idx)}
                          onClick={() => handlePickResult(item)}
                          className={[
                            'group flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors',
                            isHighlighted ? 'bg-slate-100/95' : 'hover:bg-slate-50',
                          ].join(' ')}
                        >
                          <span
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white shadow-2xs"
                            style={{ backgroundColor: meta.hex }}
                          >
                            <Icon className="h-4 w-4" />
                          </span>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-bold text-slate-400">
                                {formatHeritageStt(item.stt)}
                              </span>
                              <span className="truncate text-xs font-semibold text-slate-900">
                                {item.name}
                              </span>
                              {item.rank === 'Cấp quốc gia' && (
                                <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-500" />
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500">
                              {item.address}
                            </p>
                          </div>

                          <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-700" />
                        </button>
                      )
                    })}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Nút hồng tâm về toàn cảnh bản đồ (desktop; mobile nằm trong hàng cuộn bên dưới cho rộng ô tìm kiếm) */}
        <button
          type="button"
          onClick={onResetOverview}
          title="Về toàn cảnh bản đồ"
          aria-label="Về toàn cảnh bản đồ"
          className="pointer-events-auto hidden h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-200/80 bg-white/95 text-slate-600 shadow-md shadow-slate-900/8 backdrop-blur-md transition-colors hover:bg-white hover:text-[#2563EB] sm:flex"
        >
          <Crosshair className="h-4 w-4" />
        </button>

        {/* Cụm nút lọc nhóm công trình trên màn hình lớn (cùng hàng, cuộn ngang mượt nếu chật) */}
        <div className="scrollbar-hide pointer-events-auto hidden min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5 md:flex">
          {renderCategoryPills()}
        </div>
      </div>

      {/* Trên điện thoại: hàng lọc nhóm cuộn ngang gọn bên dưới ô tìm kiếm */}
      <div className="scrollbar-hide pointer-events-auto -mr-[132px] flex items-center gap-1.5 overflow-x-auto pr-3 pb-0.5 sm:-mr-[206px] md:hidden">
        <button
          type="button"
          onClick={onResetOverview}
          title="Về toàn cảnh bản đồ"
          aria-label="Về toàn cảnh bản đồ"
          className="flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-slate-200/80 bg-white/95 px-3 text-xs font-semibold text-slate-700 shadow-md shadow-slate-900/5 backdrop-blur-md sm:hidden"
        >
          <Crosshair className="h-3.5 w-3.5 text-[#2563EB]" />
          <span>Toàn cảnh</span>
        </button>
        {renderCategoryPills()}
      </div>

      {/* Panel danh sách cuộn 21 di tích (mở khi bấm icon Menu hoặc nút Route góc trên phải) */}
      <AnimatePresence>
        {isListOpen && !showSuggestions && (
          <motion.div
            key="heritage-list-panel"
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="pointer-events-auto flex max-h-[58vh] w-[calc(100vw-1.5rem)] max-w-[376px] flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-xl shadow-slate-900/15 backdrop-blur-md sm:max-h-[64vh]"
          >
            {/* Header danh sách */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5">
              <div>
                <h2 className="text-xs font-bold tracking-wide text-slate-900 uppercase">
                  {favoritesOnly ? 'Di tích đã lưu' : 'Danh mục di tích'}
                </h2>
                <p className="text-[11px] text-slate-500">
                  Hiển thị <strong className="text-slate-800">{filteredLocations.length}</strong> /{' '}
                  {totalCount} di tích
                </p>
              </div>

              <div className="flex items-center gap-1">
                {hasAnyFilter && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Đặt lại</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onCloseList}
                  aria-label="Đóng danh sách di tích"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Nội dung cuộn danh sách thẻ di tích */}
            <div className="min-h-0 flex-1 overflow-y-auto p-2 heritage-scroll">
              {filteredLocations.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
                  <p className="text-sm font-semibold text-slate-700">
                    {favoritesOnly
                      ? 'Chưa có di tích nào được lưu'
                      : 'Không có di tích nào trong nhóm này'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {favoritesOnly
                      ? 'Bấm biểu tượng trái tim trong bảng thông tin di tích để lưu lại.'
                      : 'Bấm đặt lại bộ lọc để xem toàn bộ bản đồ.'}
                  </p>
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="mt-3 cursor-pointer rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
                  >
                    Xem tất cả di tích
                  </button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {filteredLocations.map((item) => {
                    const meta = CATEGORY_META[item.category]
                    const Icon = meta.icon
                    const isSelected = item.id === selectedLocationId
                    const isNational = item.rank === 'Cấp quốc gia'
                    const isFavorite = favoriteIds.has(item.id)

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectLocation(item)}
                        className={[
                          'group flex w-full cursor-pointer items-start gap-3 rounded-xl border p-2.5 text-left transition-all',
                          isSelected
                            ? 'border-slate-900/20 bg-slate-900/[0.04] shadow-xs ring-1 ring-slate-900/15'
                            : 'border-transparent bg-white/70 hover:border-slate-200 hover:bg-white',
                        ].join(' ')}
                      >
                        <div
                          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
                          style={{ backgroundColor: meta.hex }}
                        >
                          <Icon className="h-4 w-4" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold text-slate-400">
                              {formatHeritageStt(item.stt)}
                            </span>
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              {meta.shortLabel}
                            </span>
                            {isNational && (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-600" />
                                Quốc gia
                              </span>
                            )}
                            {isFavorite && (
                              <Heart className="ml-auto h-3.5 w-3.5 fill-rose-500 text-rose-500" />
                            )}
                          </div>

                          <h3 className="mt-1 line-clamp-1 text-sm font-semibold text-slate-900 group-hover:text-slate-950">
                            {item.name}
                          </h3>

                          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                            <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                            <span className="truncate">{item.address}</span>
                          </p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
})
