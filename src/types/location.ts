export type LocationArea = 'Điện Trung' | 'Điện Quang' | 'Điện Phong'

export type LocationCategory =
  | 'dinh-lang-tin-nguong'
  | 'chung-tich-co-so-cm'
  | 'lang-mo-danh-nhan'
  | 'den-tho-can-cu-cm'

export type HeritageRank = 'Cấp quốc gia' | 'Cấp tỉnh'

export type HeritageType = 'Lịch sử văn hóa' | 'Lịch sử' | 'Lịch sử cách mạng'

export interface LocationSection {
  heading: string
  content: string
}

export interface LocationItem {
  id: string
  stt: number
  name: string
  area: LocationArea
  category: LocationCategory
  heritageType: HeritageType
  rank: HeritageRank
  decisionNumber?: string
  decisionDate?: string
  areaSize?: string
  address: string
  coordinates: {
    lat: number
    lng: number
  }
  needsCoordinateVerify?: boolean
  summary: string
  sections: LocationSection[]
  images: string[]
  tags?: string[]
}

export type BaseMapType = 'street' | 'satellite'
