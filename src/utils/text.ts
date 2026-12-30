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

/**
 * Tách chuỗi gốc thành các đoạn để tô đậm từ khóa khớp (hỗ trợ tiếng Việt không dấu).
 */
export function getHighlightSegments(
  text: string,
  query: string
): Array<{ text: string; matched: boolean }> {
  const normQuery = normalizeVietnamese(query)
  if (!normQuery) return [{ text, matched: false }]

  // Ánh xạ từng ký tự của chuỗi gốc sang chuỗi chuẩn hóa (giữ vị trí chỉ số)
  const chars = Array.from(text)
  let normStr = ''
  const indexMap: number[] = []

  chars.forEach((ch, idx) => {
    const stripped = ch
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd')
      .toLowerCase()
    for (const sc of stripped) {
      normStr += sc
      indexMap.push(idx)
    }
  })

  const matchStart = normStr.indexOf(normQuery)
  if (matchStart === -1) return [{ text, matched: false }]

  const origStart = indexMap[matchStart]
  const origEnd = indexMap[matchStart + normQuery.length - 1] + 1

  const segments: Array<{ text: string; matched: boolean }> = []
  if (origStart > 0) {
    segments.push({ text: chars.slice(0, origStart).join(''), matched: false })
  }
  segments.push({ text: chars.slice(origStart, origEnd).join(''), matched: true })
  if (origEnd < chars.length) {
    segments.push({ text: chars.slice(origEnd).join(''), matched: false })
  }
  return segments
}
