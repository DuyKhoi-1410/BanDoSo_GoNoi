const EARTH_RADIUS_KM = 6371

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180
}

/**
 * Tính khoảng cách đường chim bay (km) giữa 2 tọa độ GPS theo công thức Haversine.
 */
export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1)
  const dLng = toRadians(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return EARTH_RADIUS_KM * c
}

/**
 * Định dạng khoảng cách ước tính theo chuẩn tiếng Việt:
 * - < 1 km: làm tròn đến 10 m (ví dụ: ~450 m)
 * - >= 1 km: 1 chữ số thập phân dùng dấu phẩy (ví dụ: ~2,4 km)
 */
export function formatDistance(km: number): string {
  if (!Number.isFinite(km) || km < 0) return '~0 m'
  if (km < 1) {
    const roundedMeters = Math.round((km * 1000) / 10) * 10
    if (roundedMeters >= 1000) {
      return '~1,0 km'
    }
    return `~${roundedMeters} m`
  }
  return `~${km.toFixed(1).replace('.', ',')} km`
}
