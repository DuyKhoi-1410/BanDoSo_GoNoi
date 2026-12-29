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
  /** Gradient nghệ thuật hiển thị khi di tích chưa có ảnh thực tế */
  heroGradient: string
  /** Màu chấm tròn và badge Tailwind đồng bộ 100% với màu ghim */
  dotClass: string
  badgeClass: string
  activePillClass: string
}

export const CATEGORY_META: Record<LocationCategory, CategoryMeta> = {
  'dinh-lang-tin-nguong': {
    id: 'dinh-lang-tin-nguong',
    label: 'Đình làng & Tín ngưỡng',
    shortLabel: 'Đình làng',
    hex: '#B45309',
    icon: Landmark,
    svgIcon:
      '<path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M12 2 2 7h20Z"/>',
    heroGradient: 'from-[#B45309] via-[#92400E] to-[#78350F]',
    dotClass: 'bg-[#B45309]',
    badgeClass: 'bg-amber-50 text-[#92400E] border-amber-200/90',
    activePillClass: 'bg-[#B45309] text-white border-[#B45309] shadow-sm',
  },
  'lang-mo-danh-nhan': {
    id: 'lang-mo-danh-nhan',
    label: 'Lăng mộ Danh nhân',
    shortLabel: 'Danh nhân',
    hex: '#2563EB',
    icon: Award,
    svgIcon:
      '<path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/>',
    heroGradient: 'from-[#2563EB] via-[#1D4ED8] to-[#1E3A8A]',
    dotClass: 'bg-[#2563EB]',
    badgeClass: 'bg-blue-50 text-[#1D4ED8] border-blue-200/90',
    activePillClass: 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm',
  },
  'den-tho-can-cu-cm': {
    id: 'den-tho-can-cu-cm',
    label: 'Đền thờ & Căn cứ CM',
    shortLabel: 'Đền thờ CM',
    hex: '#16A34A',
    icon: Flag,
    svgIcon:
      '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
    heroGradient: 'from-[#16A34A] via-[#15803D] to-[#14532D]',
    dotClass: 'bg-[#16A34A]',
    badgeClass: 'bg-green-50 text-[#15803D] border-green-200/90',
    activePillClass: 'bg-[#16A34A] text-white border-[#16A34A] shadow-sm',
  },
  'chung-tich-co-so-cm': {
    id: 'chung-tich-co-so-cm',
    label: 'Chứng tích & Cơ sở CM',
    shortLabel: 'Chứng tích CM',
    hex: '#DC2626',
    icon: Flame,
    svgIcon:
      '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    heroGradient: 'from-[#DC2626] via-[#B91C1C] to-[#7F1D1D]',
    dotClass: 'bg-[#DC2626]',
    badgeClass: 'bg-red-50 text-[#B91C1C] border-red-200/90',
    activePillClass: 'bg-[#DC2626] text-white border-[#DC2626] shadow-sm',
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
