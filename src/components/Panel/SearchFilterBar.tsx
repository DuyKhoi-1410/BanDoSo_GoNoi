import { type CSSProperties, type KeyboardEvent, memo, useEffect, useId, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Heart,
  List,
  LocateFixed,
  MapPin,
  Navigation,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react'
import { CATEGORY_META } from '../../data/categories'
import type { LocationCategory, LocationItem } from '../../types/location'
import { calculateDistanceKm, formatDistance } from '../../utils/geo'
import {
  getHighlightSegments,
  matchesVietnameseQuery,
  normalizeVietnamese,
} from '../../utils/text'

const TOP_CATEGORIES: LocationCategory[] = [
  'dinh-lang-tin-nguong',
  'lang-mo-danh-nhan',
  'den-tho-can-cu-cm',
  'chung-tich-co-so-cm',
]

const RECENT_SEARCHES_KEY = 'gonoi-heritage-recent-searches-v1'
const DEFAULT_RECENT_QUERIES = ['Hoàng Diệu', 'Phạm Phú Thứ', 'Đình làng']

function loadRecentQueries(): string[] {
  if (typeof window === 'undefined') return DEFAULT_RECENT_QUERIES
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY)
    if (!raw) return DEFAULT_RECENT_QUERIES
    const parsed = JSON.parse(raw) as unknown
    if (Array.isArray(parsed)) {
      const valid = parsed.filter(
        (item): item is string => typeof item === 'string' && item.trim().length > 0
      )
      if (valid.length > 0) return valid.slice(0, 4)
    }
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
  return DEFAULT_RECENT_QUERIES
}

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
  userLocation: { lat: number; lng: number } | null
  isLocatingUser: boolean
  onRequestUserLocation: (
    onSuccess?: (coords: { lat: number; lng: number }) => void,
    onError?: () => void
  ) => void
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
  userLocation,
  isLocatingUser,
  onRequestUserLocation,
  onCategoryChange,
  onNationalOnlyChange,
  onResetOverview,
  onResetFilters,
  onToggleList,
  onCloseList,
  onSelectLocation,
  onSelectSearchResult,
}: SearchFilterBarProps) {
  const listboxId = useId()
  const nearestListId = useId()
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isNearestOpen, setIsNearestOpen] = useState(false)
  const [nearestActiveIdx, setNearestActiveIdx] = useState(0)
  const [nearestSpinKey, setNearestSpinKey] = useState(0)
  const [nearestBtnState, setNearestBtnState] = useState<'idle' | 'busy' | 'ok'>('idle')
  const [nearestBtnDown, setNearestBtnDown] = useState(false)
  const [nearestBtnGrow, setNearestBtnGrow] = useState(false)
  const [isFilterBarOpen, setIsFilterBarOpen] = useState(true)
  const [activeIndex, setActiveIndex] = useState(0)
  const [recentQueries, setRecentQueries] = useState<string[]>(() => loadRecentQueries())

  const searchRootRef = useRef<HTMLDivElement | null>(null)
  const nearestRootRef = useRef<HTMLDivElement | null>(null)
  const nearestBtnRef = useRef<HTMLButtonElement | null>(null)
  const nearestPanelRef = useRef<HTMLDivElement | null>(null)
  const nearestFullWidthRef = useRef<number>(0)
  const nearestTimersRef = useRef<number[]>([])
  const searchInputRef = useRef<HTMLInputElement | null>(null)
  const searchTriggerRef = useRef<HTMLButtonElement | null>(null)

  const hasAnyFilter = selectedCategory !== 'all' || nationalOnly || favoritesOnly
  const activeFilterCount = (selectedCategory !== 'all' ? 1 : 0) + (nationalOnly ? 1 : 0)

  // Lưu lịch sử tìm kiếm gần đây vào localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(recentQueries))
    } catch {
      // Bỏ qua
    }
  }, [recentQueries])

  // Danh sách gợi ý mặc định khi mới mở ô tìm kiếm (ưu tiên Cấp quốc gia & tiêu biểu)
  const suggestedLocations = useMemo(() => {
    const nationals = allLocations.filter((loc) => loc.rank === 'Cấp quốc gia')
    const others = allLocations.filter((loc) => loc.rank !== 'Cấp quốc gia')
    return [...nationals, ...others].slice(0, 4)
  }, [allLocations])

  // Tìm kiếm gợi ý địa điểm (hỗ trợ tiếng Việt không dấu)
  const searchResults = useMemo(() => {
    const trimmed = searchQuery.trim()
    if (!trimmed) return suggestedLocations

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

    return matched.sort((a, b) => {
      const aName = normalizeVietnamese(a.name)
      const bName = normalizeVietnamese(b.name)
      const aStarts = aName.startsWith(normQuery) ? 0 : aName.includes(normQuery) ? 1 : 2
      const bStarts = bName.startsWith(normQuery) ? 0 : bName.includes(normQuery) ? 1 : 2
      if (aStarts !== bStarts) return aStarts - bStarts
      return a.stt - b.stt
    })
  }, [allLocations, searchQuery, suggestedLocations])

  // Danh sách di tích khớp bộ lọc, sắp xếp theo khoảng cách đường chim bay từ gần đến xa
  const nearestLocations = useMemo(() => {
    if (!userLocation) return []
    return filteredLocations
      .map((location) => ({
        location,
        distanceKm: calculateDistanceKm(
          userLocation.lat,
          userLocation.lng,
          location.coordinates.lat,
          location.coordinates.lng
        ),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
  }, [filteredLocations, userLocation])

  const openSearch = () => {
    if (isListOpen) onCloseList()
    setIsNearestOpen(false)
    setIsSearchOpen(true)
    setActiveIndex(0)
    window.setTimeout(() => {
      searchInputRef.current?.focus()
    }, 120)
  }

  const clearNearestTimers = () => {
    nearestTimersRef.current.forEach((id) => window.clearTimeout(id))
    nearestTimersRef.current = []
  }

  useEffect(() => {
    return () => {
      nearestTimersRef.current.forEach((id) => window.clearTimeout(id))
      nearestTimersRef.current = []
    }
  }, [])

  const openNearestDropdown = () => {
    setNearestActiveIdx(0)
    setNearestSpinKey((n) => n + 1)
    setIsNearestOpen(true)
    window.setTimeout(() => {
      nearestPanelRef.current?.focus({ preventScroll: true })
    }, 30)
  }

  const closeNearestDropdown = (returnFocus = false) => {
    setIsNearestOpen(false)
    if (returnFocus) {
      nearestBtnRef.current?.focus({ preventScroll: true })
    }
  }

  const expandNearestButtonToIdle = (afterExpand?: () => void) => {
    const btn = nearestBtnRef.current
    const fullW = nearestFullWidthRef.current
    setNearestBtnGrow(true)
    setNearestBtnState('idle')
    if (btn && fullW > 0) {
      btn.style.setProperty('--w', `${fullW}px`)
    }
    const growTimer = window.setTimeout(() => {
      setNearestBtnGrow(false)
      if (btn) {
        btn.style.setProperty('--w', 'auto')
      }
      afterExpand?.()
    }, 640)
    nearestTimersRef.current.push(growTimer)
  }

  const handleToggleNearest = () => {
    if (nearestBtnState !== 'idle' || isLocatingUser) return
    if (isNearestOpen) {
      closeNearestDropdown()
      return
    }
    if (isListOpen) onCloseList()
    if (isSearchOpen) {
      setIsSearchOpen(false)
      setSearchQuery('')
    }
    if (userLocation) {
      openNearestDropdown()
      return
    }

    // Hiệu ứng morph Lucian #438: đo chiều rộng thật -> thu tròn 38px + spinner -> tick xanh ok -> bung lại + mở danh sách
    clearNearestTimers()
    const btn = nearestBtnRef.current
    if (btn) {
      const measured = Math.ceil(btn.getBoundingClientRect().width)
      nearestFullWidthRef.current = measured
      btn.style.setProperty('--w', `${measured}px`)
      void btn.offsetWidth
      btn.style.setProperty('--w', '38px')
    }
    setNearestBtnDown(false)
    setNearestBtnGrow(false)
    setNearestBtnState('busy')

    const busyStartedAt = performance.now()
    const minBusyMs = 520

    onRequestUserLocation(
      () => {
        const elapsed = performance.now() - busyStartedAt
        const waitMore = Math.max(0, minBusyMs - elapsed)
        const okTimer = window.setTimeout(() => {
          setNearestBtnState('ok')
          const backTimer = window.setTimeout(() => {
            expandNearestButtonToIdle()
            openNearestDropdown()
          }, 720)
          nearestTimersRef.current.push(backTimer)
        }, waitMore)
        nearestTimersRef.current.push(okTimer)
      },
      () => {
        const elapsed = performance.now() - busyStartedAt
        const waitMore = Math.max(0, 320 - elapsed)
        const errTimer = window.setTimeout(() => {
          expandNearestButtonToIdle()
        }, waitMore)
        nearestTimersRef.current.push(errTimer)
      }
    )
  }

  const handlePickNearest = (location: LocationItem) => {
    setNearestSpinKey((n) => n + 1)
    closeNearestDropdown(true)
    onSelectLocation(location)
  }

  const handleNearestKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const count = nearestLocations.length
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      closeNearestDropdown(true)
    } else if (event.key === 'Tab') {
      closeNearestDropdown()
    } else if (event.key === 'ArrowDown' && count > 0) {
      event.preventDefault()
      setNearestActiveIdx((prev) => (prev + 1) % count)
    } else if (event.key === 'ArrowUp' && count > 0) {
      event.preventDefault()
      setNearestActiveIdx((prev) => (prev - 1 + count) % count)
    } else if (event.key === 'Home' && count > 0) {
      event.preventDefault()
      setNearestActiveIdx(0)
    } else if (event.key === 'End' && count > 0) {
      event.preventDefault()
      setNearestActiveIdx(count - 1)
    } else if ((event.key === 'Enter' || event.key === ' ') && count > 0) {
      event.preventDefault()
      const target = nearestLocations[nearestActiveIdx]
      if (target) handlePickNearest(target.location)
    }
  }

  // Đóng dropdown Gần nhất khi pointerdown ra ngoài (theo cơ chế Lucian #448)
  useEffect(() => {
    if (!isNearestOpen) return
    const handlePointerDownOutside = (event: PointerEvent) => {
      if (nearestRootRef.current && !nearestRootRef.current.contains(event.target as Node)) {
        setIsNearestOpen(false)
      }
    }
    document.addEventListener('pointerdown', handlePointerDownOutside, true)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDownOutside, true)
    }
  }, [isNearestOpen])

  const closeSearch = (returnFocus = false) => {
    setIsSearchOpen(false)
    setSearchQuery('')
    setActiveIndex(0)
    if (returnFocus) {
      searchTriggerRef.current?.focus()
    }
  }

  // Đóng thanh tìm kiếm khi click ra ngoài
  useEffect(() => {
    if (!isSearchOpen) return
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRootRef.current && !searchRootRef.current.contains(event.target as Node)) {
        setIsSearchOpen(false)
        setSearchQuery('')
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isSearchOpen])

  const pushRecentQuery = (term: string) => {
    const clean = term.trim()
    if (!clean) return
    setRecentQueries((prev) => {
      const norm = normalizeVietnamese(clean)
      const filtered = prev.filter((item) => normalizeVietnamese(item) !== norm)
      return [clean, ...filtered].slice(0, 4)
    })
  }

  const handlePickResult = (item: LocationItem) => {
    pushRecentQuery(searchQuery.trim() || item.name)
    setIsSearchOpen(false)
    setSearchQuery('')
    onSelectSearchResult(item)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeSearch(true)
      return
    }
    if (event.key === 'ArrowDown' && searchResults.length > 0) {
      event.preventDefault()
      setActiveIndex((prev) => (prev + 1) % searchResults.length)
      return
    }
    if (event.key === 'ArrowUp' && searchResults.length > 0) {
      event.preventDefault()
      setActiveIndex((prev) => (prev - 1 + searchResults.length) % searchResults.length)
      return
    }
    if (
      event.key === 'Enter' &&
      !event.nativeEvent.isComposing &&
      searchResults.length > 0
    ) {
      event.preventDefault()
      const target = searchResults[activeIndex] ?? searchResults[0]
      if (target) {
        handlePickResult(target)
      }
    }
  }

  const renderCategoryTabs = () => (
    <div
      role="group"
      aria-label="Bộ lọc nhóm di tích"
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E2DDD5] bg-[#FAF8F5] p-1 shadow-[0_2px_10px_rgba(28,25,23,0.08)]"
    >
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
              'relative flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[4px] px-2.5 text-[13px] font-medium transition-colors',
              active
                ? 'text-[#FAF8F5]'
                : 'text-[#57534E] hover:bg-[#F1ECE4] hover:text-[#1C1917]',
            ].join(' ')}
          >
            {active && (
              <motion.span
                layoutId="heritage-active-category-tab"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                style={{ backgroundColor: cat.hex }}
                className="pointer-events-none absolute inset-0 rounded-[4px]"
              />
            )}
            <Icon
              className="relative z-10 h-3.5 w-3.5 shrink-0"
              style={active ? undefined : { color: cat.hex }}
            />
            <span className="relative z-10 whitespace-nowrap">{cat.label}</span>
          </button>
        )
      })}

      <span className="mx-0.5 h-4 w-px shrink-0 bg-[#E2DDD5]" aria-hidden="true" />

      {/* Tab lọc di tích Cấp quốc gia */}
      <button
        type="button"
        onClick={() => onNationalOnlyChange(!nationalOnly)}
        aria-pressed={nationalOnly}
        className={[
          'relative flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[4px] px-2.5 text-[13px] font-medium transition-colors',
          nationalOnly
            ? 'bg-[#9A6B2F] text-[#FAF8F5]'
            : 'text-[#57534E] hover:bg-[#F1ECE4] hover:text-[#9A6B2F]',
        ].join(' ')}
      >
        <Star
          className={[
            'h-3.5 w-3.5 shrink-0',
            nationalOnly ? 'fill-[#FAF8F5] text-[#FAF8F5]' : 'fill-[#9A6B2F] text-[#9A6B2F]',
          ].join(' ')}
        />
        <span className="whitespace-nowrap">Cấp quốc gia</span>
      </button>
    </div>
  )

  const hasQuery = searchQuery.trim().length > 0
  const safeActiveIndex = searchResults.length > 0 ? Math.min(activeIndex, searchResults.length - 1) : -1

  return (
    <div
      className={[
        'pointer-events-none fixed top-3 right-3 left-3 flex flex-col gap-2 sm:right-[218px]',
        isSearchOpen || isNearestOpen ? 'z-40 sm:z-20' : 'z-20',
      ].join(' ')}
    >
      {/* Mobile & tablet nhỏ (< md): thẻ thương hiệu gọn kèm logo nằm bên trái cụm nút góc trên phải */}
      <button
        type="button"
        onClick={onResetOverview}
        title="Về toàn cảnh bản đồ xã Gò Nổi"
        className="pointer-events-auto flex w-fit max-w-[calc(100%-138px)] cursor-pointer items-center gap-2 rounded-md border border-[#E2DDD5] border-l-[3px] border-l-[#8B1E24] bg-[#FAF8F5] py-1 pr-2.5 pl-1.5 text-left shadow-[0_2px_10px_rgba(28,25,23,0.08)] md:hidden"
      >
        <img
          src="/logo.png"
          alt="Logo Bản đồ số Địa chỉ đỏ Xã Gò Nổi"
          className="h-8 w-8 shrink-0 object-contain"
        />
        <span className="flex min-w-0 flex-col">
          <span className="truncate font-serif text-[13px] leading-tight font-bold text-[#1C1917]">
            Bản đồ số Địa chỉ đỏ
          </span>
          <span className="mt-0.5 truncate text-[9px] leading-none font-medium tracking-[0.11em] text-[#57534E] uppercase">
            Xã Gò Nổi · TP. Đà Nẵng
          </span>
        </span>
      </button>

      {/* Hàng 1 (Desktop >= md) / Hàng 2 (Mobile): Thanh tìm kiếm + Nút Gần nhất tách riêng ngay bên phải */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <div
          ref={searchRootRef}
          className={[
            'heritage-u027 pointer-events-auto min-w-0 flex-1 md:max-w-[566px]',
            isSearchOpen ? 'is-open' : '',
          ].join(' ')}
        >
          <div className="heritage-u027-bar">
            {/* Nhãn thương hiệu kèm logo trên Desktop >= md */}
            <button
              type="button"
              onClick={onResetOverview}
              tabIndex={isSearchOpen ? -1 : 0}
              title="Về toàn cảnh bản đồ xã Gò Nổi"
              className="heritage-u027-brand hidden max-w-[235px] cursor-pointer items-center gap-2 text-left md:flex lg:max-w-[252px]"
            >
              <img
                src="/logo.png"
                alt="Logo Bản đồ số Địa chỉ đỏ Xã Gò Nổi"
                className="h-9 w-9 shrink-0 object-contain"
              />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-serif text-[14.5px] leading-tight font-bold tracking-tight text-[#1C1917]">
                  Bản đồ số Địa chỉ đỏ
                </span>
                <span className="mt-0.5 truncate text-[10px] leading-none font-medium tracking-[0.11em] text-[#57534E] uppercase">
                  Xã Gò Nổi · TP. Đà Nẵng
                </span>
              </span>
            </button>

          {/* Nút điều hướng nhanh (Danh mục & Toàn cảnh) — ẩn mượt khi bung tìm kiếm */}
          <nav className="heritage-u027-nav" aria-label="Điều hướng nhanh">
            <button
              type="button"
              tabIndex={isSearchOpen ? -1 : 0}
              onClick={() => {
                setIsNearestOpen(false)
                onToggleList()
              }}
              aria-expanded={isListOpen}
              aria-label={isListOpen ? 'Đóng danh mục 21 di tích' : 'Mở danh mục 21 di tích'}
              title="Danh mục 21 di tích"
              className={[
                'flex h-8 cursor-pointer items-center gap-1 rounded-[5px] px-2 text-[12.5px] font-medium transition-colors',
                isListOpen
                  ? 'bg-[#8B1E24] text-[#FAF8F5]'
                  : 'text-[#57534E] hover:bg-[#F1ECE4] hover:text-[#1C1917]',
              ].join(' ')}
            >
              <List className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden lg:inline">Danh mục</span>
            </button>

            <button
              type="button"
              tabIndex={isSearchOpen ? -1 : 0}
              onClick={onResetOverview}
              aria-label="Về toàn cảnh bản đồ"
              title="Về toàn cảnh bản đồ"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-[5px] text-[#57534E] transition-colors hover:bg-[#F1ECE4] hover:text-[#8B1E24]"
            >
              <Crosshair className="h-3.5 w-3.5" />
            </button>
          </nav>

          {/* Khối tìm kiếm dài dễ ấn, khi bấm bung rộng toàn thanh bằng spring */}
          <div
            className="heritage-u027-field"
            onClick={() => {
              if (!isSearchOpen) openSearch()
            }}
          >
            <button
              ref={searchTriggerRef}
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                if (isSearchOpen) {
                  searchInputRef.current?.focus()
                } else {
                  openSearch()
                }
              }}
              aria-label="Mở tìm kiếm di tích"
              aria-expanded={isSearchOpen}
              title="Tìm kiếm địa điểm di tích"
              className="heritage-u027-go"
            >
              <Search className="h-[16px] w-[16px]" />
            </button>

            <span className="heritage-u027-hint" aria-hidden="true">
              Tìm di tích...
            </span>

            <input
              ref={searchInputRef}
              type="text"
              role="combobox"
              aria-expanded={isSearchOpen}
              aria-autocomplete="list"
              aria-controls={listboxId}
              aria-activedescendant={
                isSearchOpen && safeActiveIndex >= 0
                  ? `${listboxId}-opt-${safeActiveIndex}`
                  : undefined
              }
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={handleKeyDown}
              placeholder="Tìm tên di tích, làng, xã..."
              tabIndex={isSearchOpen ? 0 : -1}
              autoComplete="off"
              className="heritage-u027-in text-[15px] font-normal sm:text-[13.5px]"
            />

            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                closeSearch(true)
              }}
              aria-label="Đóng tìm kiếm"
              tabIndex={isSearchOpen ? 0 : -1}
              className="heritage-u027-x"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Popover gợi ý & kết quả trượt spring theo Lucian #027 */}
        <div className="heritage-u027-pop z-40 p-3">
          {/* Tìm gần đây */}
          <p className="mb-2 px-1 text-[10px] font-semibold tracking-[0.1em] text-[#78716C] uppercase">
            Tìm gần đây
          </p>
          <div className="mb-3 flex flex-wrap gap-1.5 px-0.5">
            {recentQueries.map((term) => (
              <button
                key={term}
                type="button"
                tabIndex={isSearchOpen ? 0 : -1}
                onClick={() => {
                  setSearchQuery(term)
                  setActiveIndex(0)
                  searchInputRef.current?.focus()
                }}
                className="h-7 cursor-pointer rounded-[5px] border border-[#E2DDD5] bg-[#F1ECE4] px-2.5 text-xs font-medium text-[#57534E] transition-colors hover:border-[#8B1E24]/40 hover:bg-[#FAF8F5] hover:text-[#1C1917]"
              >
                {term}
              </button>
            ))}
          </div>

          {/* Gợi ý / Kết quả di tích */}
          <div className="mb-1.5 flex items-center justify-between px-1">
            <p className="text-[10px] font-semibold tracking-[0.1em] text-[#78716C] uppercase">
              {hasQuery ? `Kết quả khớp (${searchResults.length})` : 'Di tích gợi ý'}
            </p>
            <span className="text-[10px] text-[#78716C]">Enter để đi tới</span>
          </div>

          <ul
            id={listboxId}
            role="listbox"
            aria-label="Kết quả tìm kiếm di tích"
            className="max-h-[244px] space-y-0.5 overflow-y-auto heritage-scroll"
          >
            {searchResults.length === 0 ? (
              <li className="px-3 py-6 text-center text-xs text-[#78716C]">
                Không tìm thấy di tích nào khớp với{' '}
                <strong className="font-semibold text-[#1C1917]">“{searchQuery.trim()}”</strong>
              </li>
            ) : (
              searchResults.map((item, idx) => {
                const meta = CATEGORY_META[item.category]
                const Icon = meta.icon
                const isSelected = idx === safeActiveIndex
                const nameSegments = getHighlightSegments(item.name, searchQuery)

                return (
                  <li
                    key={item.id}
                    id={`${listboxId}-opt-${idx}`}
                    role="option"
                    aria-selected={isSelected}
                    style={{ transitionDelay: isSearchOpen ? `${Math.min(idx, 6) * 35}ms` : '0ms' }}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handlePickResult(item)}
                    className={[
                      'heritage-u027-opt group flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-2',
                      isSelected ? 'bg-[#F1ECE4]' : 'hover:bg-[#F4EFE7]',
                    ].join(' ')}
                  >
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#FAF8F5]"
                      style={{ backgroundColor: meta.hex }}
                    >
                      <Icon className="h-4 w-4" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-serif text-[13.5px] font-semibold text-[#1C1917]">
                          {nameSegments.map((seg, sIdx) =>
                            seg.matched ? (
                              <mark
                                key={sIdx}
                                className="bg-transparent font-bold text-[#8B1E24]"
                              >
                                {seg.text}
                              </mark>
                            ) : (
                              <span key={sIdx}>{seg.text}</span>
                            )
                          )}
                        </span>
                        {item.rank === 'Cấp quốc gia' && (
                          <Star className="h-3 w-3 shrink-0 fill-[#9A6B2F] text-[#9A6B2F]" />
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[#57534E]">
                        {meta.shortLabel} · {item.area}
                      </p>
                    </div>

                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[#78716C] transition-colors group-hover:text-[#8B1E24]" />
                  </li>
                )
              })
            )}
          </ul>
        </div>
        </div>

        {/* Nút Gần nhất: morph load kiểu Lucian #438 + Dropdown spring kiểu Lucian #448 */}
        <div
          ref={nearestRootRef}
          className={[
            'heritage-u448 pointer-events-auto shrink-0',
            isNearestOpen && userLocation ? 'is-open' : '',
          ].join(' ')}
        >
          <button
            ref={nearestBtnRef}
            type="button"
            data-s={nearestBtnState}
            aria-busy={nearestBtnState === 'busy' ? 'true' : undefined}
            aria-disabled={nearestBtnState !== 'idle' ? 'true' : undefined}
            onPointerDown={(event) => {
              if (event.button === 0 && nearestBtnState === 'idle') {
                setNearestBtnDown(true)
              }
            }}
            onPointerUp={() => setNearestBtnDown(false)}
            onPointerLeave={() => setNearestBtnDown(false)}
            onPointerCancel={() => setNearestBtnDown(false)}
            onClick={handleToggleNearest}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault()
                if (!isNearestOpen) handleToggleNearest()
              }
            }}
            aria-haspopup="listbox"
            aria-expanded={isNearestOpen && Boolean(userLocation)}
            aria-controls={nearestListId}
            aria-label="Xếp di tích theo khoảng cách gần nhất"
            title="Xếp di tích theo khoảng cách gần vị trí hiện tại"
            className={[
              'heritage-u448-b',
              nearestBtnDown ? 'is-down' : '',
              nearestBtnGrow ? 'is-grow' : '',
            ].join(' ')}
          >
            <span className="heritage-u438-l">
              <span
                key={nearestSpinKey}
                className={[
                  'heritage-u448-g',
                  nearestSpinKey > 0 && nearestBtnState === 'idle' ? 'is-spin' : '',
                ].join(' ')}
                aria-hidden="true"
              >
                <LocateFixed className="h-4 w-4" />
              </span>

              <span className="hidden min-[420px]:inline">Gần nhất</span>

              <svg
                className="heritage-u448-cv hidden min-[420px]:block"
                viewBox="0 0 12 12"
                aria-hidden="true"
              >
                <path d="M3 4.6 6 7.6l3-3" />
              </svg>
            </span>

            {/* Spinner xoay giữa nút khi đang lấy GPS */}
            <i className="heritage-u438-sp" aria-hidden="true" />

            {/* Dấu tích vẽ nét khi định vị xong */}
            <svg className="heritage-u438-ck" viewBox="0 0 24 24" aria-hidden="true">
              <path d="m5.5 12.5 4.5 4.5 8.5-9.5" />
            </svg>

            {/* Vòng sáng lan tỏa xác nhận định vị thành công */}
            <i className="heritage-u438-ring" aria-hidden="true" />
          </button>

          {/* Dropdown spring-pop Lucian #448 danh sách từ gần nhất đến xa nhất */}
          <div
            ref={nearestPanelRef}
            tabIndex={-1}
            onKeyDown={handleNearestKeyDown}
            className="heritage-u448-p z-40"
          >
            {/* Header dropdown */}
            <div className="flex shrink-0 items-start justify-between gap-2 border-b border-[#E2DDD5] bg-[#F4EFE7] px-3.5 py-2.5">
              <div>
                <h2 className="font-serif text-[14px] font-bold text-[#1C1917]">
                  Xếp theo khoảng cách
                </h2>
                <p className="mt-0.5 text-[11px] text-[#78716C]">
                  Ước tính đường chim bay từ vị trí hiện tại
                </p>
              </div>
              <button
                type="button"
                tabIndex={isNearestOpen ? 0 : -1}
                onClick={() => closeNearestDropdown(true)}
                aria-label="Đóng danh sách gần nhất"
                className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[#78716C] transition-colors hover:bg-[#E2DDD5]/60 hover:text-[#1C1917]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Danh sách từ gần nhất -> xa nhất với hiệu ứng trượt thác đổ */}
            <ul
              id={nearestListId}
              role="listbox"
              aria-label="Di tích xếp theo khoảng cách gần nhất"
              aria-activedescendant={
                isNearestOpen && nearestLocations[nearestActiveIdx]
                  ? `${nearestListId}-o-${nearestActiveIdx}`
                  : undefined
              }
              className="min-h-0 flex-1 overflow-y-auto p-1.5 heritage-scroll"
            >
              {nearestLocations.length === 0 ? (
                <li className="px-4 py-7 text-center text-xs text-[#78716C]">
                  Không có di tích nào khớp với bộ lọc hiện tại.
                </li>
              ) : (
                nearestLocations.map(({ location, distanceKm }, index) => {
                  const rank = index + 1
                  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${location.coordinates.lat},${location.coordinates.lng}`
                  const isSelected = location.id === selectedLocationId
                  const isAct = index === nearestActiveIdx

                  return (
                    <li
                      key={location.id}
                      id={`${nearestListId}-o-${index}`}
                      role="option"
                      aria-selected={isSelected}
                      style={{ '--i': Math.min(index, 10) } as CSSProperties}
                      onPointerEnter={() => {
                        if (isNearestOpen) setNearestActiveIdx(index)
                      }}
                      onClick={() => handlePickNearest(location)}
                      className={[
                        'heritage-u448-o group flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-left',
                        isAct ? 'is-act' : '',
                        isSelected ? 'bg-[#F1ECE4]' : '',
                      ].join(' ')}
                    >
                      {/* Thứ hạng gần nhất 1, 2, 3... */}
                      <span
                        className={[
                          'w-5 shrink-0 text-center font-mono text-xs font-bold tabular-nums',
                          rank === 1 ? 'text-[#8B1E24]' : 'text-[#78716C]',
                        ].join(' ')}
                      >
                        {rank}
                      </span>

                      {/* Tên di tích & xã */}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-[#1C1917] group-hover:text-[#8B1E24]">
                          {location.name}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[#57534E]">
                          {location.area}
                        </p>
                      </div>

                      {/* Dấu check spring khi đang chọn di tích này */}
                      <Check
                        className="heritage-u448-check h-3.5 w-3.5 shrink-0 text-[#8B1E24]"
                        aria-hidden="true"
                      />

                      {/* Khoảng cách canh phải tabular-nums */}
                      <span className="shrink-0 text-right font-mono text-xs font-semibold text-[#8B1E24] tabular-nums">
                        {formatDistance(distanceKm)}
                      </span>

                      {/* Nút mở chỉ đường nhanh trên Google Maps */}
                      <a
                        href={googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        tabIndex={isNearestOpen ? 0 : -1}
                        onClick={(event) => event.stopPropagation()}
                        title={`Chỉ đường Google Maps tới ${location.name}`}
                        aria-label={`Chỉ đường Google Maps tới ${location.name}`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E2DDD5] bg-white text-[#57534E] transition-colors hover:border-[#8B1E24]/50 hover:bg-[#FAF8F5] hover:text-[#8B1E24]"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                      </a>
                    </li>
                  )
                })
              )}
            </ul>
          </div>
        </div>
      </div>

      {/* Hàng 2: Nút trượt thu gọn/mở rộng + Thanh tab lọc danh mục */}
      <div className="pointer-events-none flex items-center gap-1.5 pb-0.5 sm:-mr-[206px] sm:pr-3">
        <button
          type="button"
          onClick={() => setIsFilterBarOpen((prev) => !prev)}
          aria-expanded={isFilterBarOpen}
          aria-label={isFilterBarOpen ? 'Trượt ẩn thanh bộ lọc' : 'Mở thanh bộ lọc di tích'}
          title={isFilterBarOpen ? 'Thu gọn thanh lọc' : 'Mở thanh lọc'}
          className={[
            'pointer-events-auto relative flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md border px-2.5 text-[13px] font-medium shadow-[0_2px_10px_rgba(28,25,23,0.08)] transition-colors',
            !isFilterBarOpen && activeFilterCount > 0
              ? 'border-[#8B1E24] bg-[#8B1E24] text-[#FAF8F5] hover:bg-[#6E161B]'
              : 'border-[#E2DDD5] bg-[#FAF8F5] text-[#57534E] hover:bg-[#F1ECE4] hover:text-[#1C1917]',
          ].join(' ')}
        >
          {isFilterBarOpen ? (
            <ChevronLeft className="h-4 w-4" />
          ) : (
            <>
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Bộ lọc</span>
              {activeFilterCount > 0 && (
                <span className="ml-0.5 rounded-[3px] bg-[#FAF8F5] px-1 text-[10px] font-bold text-[#8B1E24]">
                  {activeFilterCount}
                </span>
              )}
              <ChevronRight className="h-3.5 w-3.5 opacity-75" />
            </>
          )}
        </button>

        <AnimatePresence initial={false}>
          {isFilterBarOpen && (
            <motion.div
              key="heritage-filter-strip"
              initial={{ opacity: 0, x: -24, width: 0 }}
              animate={{ opacity: 1, x: 0, width: 'auto' }}
              exit={{ opacity: 0, x: -24, width: 0 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="scrollbar-hide pointer-events-auto max-w-full overflow-x-auto"
            >
              {renderCategoryTabs()}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Panel danh sách cuộn 21 di tích */}
      <AnimatePresence>
        {isListOpen && !isSearchOpen && (
          <motion.div
            key="heritage-list-panel"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="pointer-events-auto flex max-h-[54dvh] w-[calc(100vw-1.5rem)] max-w-[376px] flex-col overflow-hidden rounded-lg border border-[#E2DDD5] bg-[#FAF8F5] shadow-[0_6px_22px_rgba(28,25,23,0.14)] sm:max-h-[60dvh]"
          >
            {/* Header danh mục */}
            <div className="flex shrink-0 items-center justify-between border-b border-[#E2DDD5] bg-[#F4EFE7] px-4 py-2.5">
              <div>
                <h2 className="font-serif text-sm font-bold text-[#1C1917]">
                  {favoritesOnly ? 'Di tích đã lưu' : 'Danh mục Di tích Gò Nổi'}
                </h2>
                <p className="mt-0.5 text-[11px] text-[#57534E]">
                  Hiển thị{' '}
                  <strong className="font-semibold text-[#1C1917]">
                    {filteredLocations.length}
                  </strong>{' '}
                  / {totalCount} hồ sơ di tích
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                {hasAnyFilter && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#E2DDD5] bg-white px-2 py-1 text-[11px] font-medium text-[#57534E] transition-colors hover:border-[#8B1E24]/40 hover:text-[#8B1E24]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Đặt lại</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onCloseList}
                  aria-label="Đóng danh sách di tích"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[#78716C] transition-colors hover:bg-[#E2DDD5]/60 hover:text-[#1C1917]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Danh sách di tích phân tách bằng đường kẻ mảnh */}
            <div className="min-h-0 flex-1 overflow-y-auto heritage-scroll">
              {filteredLocations.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-5 py-8 text-center">
                  <p className="font-serif text-sm font-semibold text-[#1C1917]">
                    {favoritesOnly
                      ? 'Chưa có di tích nào được lưu'
                      : 'Không có di tích nào trong nhóm này'}
                  </p>
                  <p className="mt-1 text-xs text-[#57534E]">
                    {favoritesOnly
                      ? 'Bấm biểu tượng trái tim trong bảng thông tin di tích để lưu lại.'
                      : 'Đặt lại bộ lọc để hiển thị đầy đủ 21 di tích.'}
                  </p>
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="mt-3.5 cursor-pointer rounded-md bg-[#8B1E24] px-3.5 py-1.5 text-xs font-medium text-[#FAF8F5] transition-colors hover:bg-[#6E161B]"
                  >
                    Xem tất cả di tích
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#E2DDD5]/80">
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
                          'group flex w-full cursor-pointer items-start gap-3 px-3.5 py-3 text-left transition-colors',
                          isSelected
                            ? 'border-l-[3px] border-l-[#8B1E24] bg-[#F1ECE4]'
                            : 'hover:bg-[#F4EFE7]/75',
                        ].join(' ')}
                      >
                        <div
                          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#FAF8F5]"
                          style={{ backgroundColor: meta.hex }}
                        >
                          <Icon className="h-4 w-4" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-semibold tracking-wider uppercase">
                            <span style={{ color: meta.hex }}>{meta.shortLabel}</span>
                            {isNational && (
                              <>
                                <span className="text-[#C7BEB2]">·</span>
                                <span className="inline-flex items-center gap-0.5 text-[#9A6B2F]">
                                  <Star className="h-2.5 w-2.5 fill-[#9A6B2F]" />
                                  Quốc gia
                                </span>
                              </>
                            )}
                            {isFavorite && (
                              <Heart className="ml-auto h-3.5 w-3.5 fill-[#8B1E24] text-[#8B1E24]" />
                            )}
                          </div>

                          <h3 className="mt-0.5 line-clamp-1 font-serif text-[14px] font-semibold text-[#1C1917] group-hover:text-[#8B1E24]">
                            {item.name}
                          </h3>

                          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-[#57534E]">
                            <MapPin className="h-3 w-3 shrink-0 text-[#78716C]" />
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
