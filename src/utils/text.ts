/**
 * Chuẩn hóa chuỗi tiếng Việt về dạng không dấu, chữ thường để tìm kiếm linh hoạt.
 * Ví dụ: "Mộ cụ Phạm Phú Thứ" -> "mo cu pham phu thu"
 */
export function normalizeVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Kiểm tra xem văn bản đích có khớp với truy vấn (hỗ trợ tiếng Việt không dấu).
 */
export function matchesVietnameseQuery(target: string, query: string): boolean {
  const normalizedQuery = normalizeVietnamese(query)
  if (!normalizedQuery) return true
  return normalizeVietnamese(target).includes(normalizedQuery)
}

/**
 * Định dạng số thứ tự di tích thành dạng #05, #08...
 */
export function formatHeritageStt(stt: number): string {
  return `#${String(stt).padStart(2, '0')}`
}
