import { Award, Flag, Flame, Landmark, type LucideIcon } from 'lucide-react'
import type { LocationArea, LocationCategory } from '../types/location'

export interface CategoryMeta {
  id: LocationCategory
  label: string
  shortLabel: string
  hex: string
  icon: LucideIcon
  /** Inline SVG nội dung của icon (viewBox 0 0 24 24) dùng trực tiếp trong ghim giọt nước */
  svgIcon: string
  /** Tông màu nhấn phụ dùng cho thẻ/nhãn editorial */
  dotClass: string
  badgeClass: string
  activeTabClass: string
}

export const CATEGORY_META: Record<LocationCategory, CategoryMeta> = {
  'dinh-lang-tin-nguong': {
    id: 'dinh-lang-tin-nguong',
    label: 'Đình làng & Tín ngưỡng',
    shortLabel: 'Đình làng',
    hex: '#9A4A1C',
    icon: Landmark,
    svgIcon:
      '<path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M12 2 2 7h20Z"/>',
    dotClass: 'bg-[#9A4A1C]',
    badgeClass: 'bg-[#F8EFE8] text-[#9A4A1C] border-[#E3CDBF]',
    activeTabClass: 'bg-[#9A4A1C] text-[#FAF8F5] border-[#9A4A1C]',
  },
  'lang-mo-danh-nhan': {
    id: 'lang-mo-danh-nhan',
    label: 'Lăng mộ Danh nhân',
    shortLabel: 'Danh nhân',
    hex: '#264673',
    icon: Award,
    svgIcon:
      '<path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/>',
    dotClass: 'bg-[#264673]',
    badgeClass: 'bg-[#EDF1F7] text-[#264673] border-[#CBD6E6]',
    activeTabClass: 'bg-[#264673] text-[#FAF8F5] border-[#264673]',
  },
  'den-tho-can-cu-cm': {
    id: 'den-tho-can-cu-cm',
    label: 'Đền thờ & Căn cứ CM',
    shortLabel: 'Đền thờ CM',
    hex: '#2D5F3F',
    icon: Flag,
    svgIcon:
      '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
    dotClass: 'bg-[#2D5F3F]',
    badgeClass: 'bg-[#ECF3EE] text-[#2D5F3F] border-[#C6DBC9]',
    activeTabClass: 'bg-[#2D5F3F] text-[#FAF8F5] border-[#2D5F3F]',
  },
  'chung-tich-co-so-cm': {
    id: 'chung-tich-co-so-cm',
    label: 'Chứng tích & Cơ sở CM',
    shortLabel: 'Chứng tích CM',
    hex: '#8B1E24',
    icon: Flame,
    svgIcon:
      '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    dotClass: 'bg-[#8B1E24]',
    badgeClass: 'bg-[#F8ECEC] text-[#8B1E24] border-[#E4C6C8]',
    activeTabClass: 'bg-[#8B1E24] text-[#FAF8F5] border-[#8B1E24]',
  },
}

export const CATEGORY_LIST: CategoryMeta[] = [
  CATEGORY_META['dinh-lang-tin-nguong'],
  CATEGORY_META['chung-tich-co-so-cm'],
  CATEGORY_META['lang-mo-danh-nhan'],
  CATEGORY_META['den-tho-can-cu-cm'],
]

export const LOCATION_AREAS: readonly LocationArea[] = [
  'Điện Trung',
  'Điện Quang',
  'Điện Phong',
]
