export type TravelMode = 'driving' | 'foot'

export interface RoutePoint {
  label: string
  lat: number
  lng: number
  kind: 'gps' | 'heritage' | 'custom'
  locationId?: string
}

export interface RouteStep {
  instruction: string
  roadName: string
  distanceMeters: number
  maneuverType: string
  modifier?: string
}

export interface RouteResult {
  coordinates: [number, number][]
  distanceMeters: number
  durationSeconds: number
  steps: RouteStep[]
  mode: TravelMode
}

interface OsrmManeuver {
  type: string
  modifier?: string
  exit?: number
}

interface OsrmStep {
  distance: number
  duration: number
  name: string
  maneuver: OsrmManeuver
}

interface OsrmResponse {
  code: string
  routes?: Array<{
    distance: number
    duration: number
    geometry: {
      type: 'LineString'
      coordinates: [number, number][]
    }
    legs: Array<{
      steps: OsrmStep[]
    }>
  }>
}

function translateModifier(modifier?: string): string {
  switch (modifier) {
    case 'left':
      return 'rẽ trái'
    case 'slight left':
      return 'chếch sang trái'
    case 'sharp left':
      return 'ngoặt gấp sang trái'
    case 'right':
      return 'rẽ phải'
    case 'slight right':
      return 'chếch sang phải'
    case 'sharp right':
      return 'ngoặt gấp sang phải'
    case 'uturn':
      return 'quay đầu'
    case 'straight':
    default:
      return 'đi thẳng'
  }
}

function capitalizeFirst(text: string): string {
  if (!text) return text
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function formatVietnameseStep(maneuver: OsrmManeuver, rawRoadName: string): string {
  const roadName = rawRoadName.trim()
  const roadSuffix = roadName ? ` vào ${roadName}` : ''
  const roadAlong = roadName ? ` theo ${roadName}` : ''

  switch (maneuver.type) {
    case 'depart':
      return roadName ? `Xuất phát theo ${roadName}` : 'Bắt đầu di chuyển'
    case 'arrive':
      return 'Đã đến điểm đích'
    case 'roundabout':
    case 'rotary': {
      const exitText = maneuver.exit ? `, ra ở lối thứ ${maneuver.exit}` : ''
      return `Vào vòng xuyến${exitText}${roadSuffix}`
    }
    case 'fork':
      return `Tại ngã rẽ, ${translateModifier(maneuver.modifier)}${roadSuffix}`
    case 'end of road':
      return `Cuối đường, ${translateModifier(maneuver.modifier)}${roadSuffix}`
    case 'merge':
      return `Nhập làn${roadSuffix}`
    case 'continue':
      return `Tiếp tục ${translateModifier(maneuver.modifier)}${roadAlong}`
    case 'new name':
      return roadName ? `Đi tiếp sang ${roadName}` : 'Tiếp tục đi thẳng'
    case 'turn':
    default: {
      const action = capitalizeFirst(translateModifier(maneuver.modifier))
      return `${action}${roadSuffix}`
    }
  }
}

export function formatDistance(meters: number): string {
  if (meters < 1000) {
    const rounded = Math.max(10, Math.round(meters / 10) * 10)
    return `${rounded} m`
  }
  const km = meters / 1000
  return `${km.toFixed(km >= 10 ? 0 : 1).replace('.', ',')} km`
}

export function formatDuration(seconds: number): string {
  const totalMinutes = Math.max(1, Math.round(seconds / 60))
  if (totalMinutes < 60) {
    return `${totalMinutes} phút`
  }
  const hours = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  return mins > 0 ? `${hours} giờ ${mins} phút` : `${hours} giờ`
}

export async function fetchOsrmRoute(
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number },
  mode: TravelMode,
  signal?: AbortSignal
): Promise<RouteResult> {
  const profile = mode === 'foot' ? 'foot' : 'driving'
  const url = `https://router.project-osrm.org/route/v1/${profile}/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson&steps=true`

  const response = await fetch(url, { signal })
  if (!response.ok) {
    throw new Error(`Không thể tính tuyến đường (HTTP ${response.status}).`)
  }

  const data = (await response.json()) as OsrmResponse
  const route = data.routes?.[0]
  if (data.code !== 'Ok' || !route || route.geometry.coordinates.length < 2) {
    throw new Error('Không tìm thấy đường đi phù hợp giữa hai điểm đã chọn.')
  }

  const rawSteps = route.legs[0]?.steps ?? []
  const steps: RouteStep[] = rawSteps
    .filter((step, idx) => step.distance > 0 || idx === rawSteps.length - 1)
    .map((step) => ({
      instruction: formatVietnameseStep(step.maneuver, step.name),
      roadName: step.name.trim(),
      distanceMeters: step.distance,
      maneuverType: step.maneuver.type,
      modifier: step.maneuver.modifier,
    }))

  // Máy chủ demo OSRM đôi khi trả tốc độ lái xe cho profile foot -> quy đổi vận tốc đi bộ thực tế ~4.8 km/h (1.33 m/s)
  const walkingDuration = route.distance / 1.33
  const durationSeconds =
    mode === 'foot' ? Math.max(route.duration, walkingDuration) : route.duration

  return {
    coordinates: route.geometry.coordinates,
    distanceMeters: route.distance,
    durationSeconds,
    steps,
    mode,
  }
}
