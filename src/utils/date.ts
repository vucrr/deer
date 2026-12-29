const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)

export function todayStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseDate(str?: string): Date | null {
  if (!str) return null
  const [y, m, d] = str.split('-').map(Number)
  if (!y || !m) return null
  return new Date(y, m - 1, d || 1)
}

/** 相差天数（to - from，按自然日向上取整） */
export function diffDays(from: string, to: string): number {
  const a = parseDate(from)
  const b = parseDate(to)
  if (!a || !b) return 0
  return Math.round((b.getTime() - a.getTime()) / 86400000)
}

/** 距离目标日期还有几天：0 为今天，负数表示已过 */
export function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null
  return diffDays(todayStr(), dateStr)
}

/** 某个日期往后加 n 天，返回 YYYY-MM-DD */
export function addDays(dateStr: string | undefined, n: number): string {
  const base = parseDate(dateStr) || new Date()
  base.setDate(base.getDate() + n)
  return `${base.getFullYear()}-${pad(base.getMonth() + 1)}-${pad(base.getDate())}`
}

/** 行程天数（含首尾） */
export function tripDays(start?: string, end?: string): number {
  if (!start) return 1
  if (!end) return 1
  return Math.max(1, diffDays(start, end) + 1)
}

/** 2025-11-03 → 2025.11.03 */
export function formatDot(str?: string): string {
  if (!str) return ''
  return str.replace(/-/g, '.')
}

function shortDot(str: string): string {
  const parts = str.split('-')
  return parts.length >= 3 ? `${parts[1]}.${parts[2]}` : formatDot(str)
}

/** 跨年时完整显示结束日期，否则只显示月日 */
function rangeEnd(start: string, end: string): string {
  return start.slice(0, 4) === end.slice(0, 4) ? shortDot(end) : formatDot(end)
}

/** 记录/规划卡片上的日期文案 */
export function dateRangeText(start?: string, end?: string): string {
  if (!start) return ''
  if (end && end !== start) {
    return `${formatDot(start)} - ${rangeEnd(start, end)} · ${tripDays(start, end)}天`
  }
  return `${formatDot(start)} · ${tripDays(start, end)}天`
}

export function yearOf(dateStr?: string): string {
  return dateStr ? dateStr.slice(0, 4) : ''
}

/** 2026-05 → 2026.05 */
export function formatMonth(month?: string): string {
  return month ? month.replace('-', '.') : ''
}

/** 规划进行中：今天落在起止日期之间 */
export function isOngoingTrip(start?: string, end?: string): boolean {
  if (!start) return false
  const now = todayStr()
  const realEnd = end || start
  return now >= start && now <= realEnd
}

/** 规划卡片上的状态：想法 / 进行中 / 计划中 */
export function planStatus(start?: string, end?: string): 'ongoing' | 'planning' {
  return isOngoingTrip(start, end) ? 'ongoing' : 'planning'
}

/** 规划倒计时文案 */
export function countdownText(start?: string): string {
  const days = daysUntil(start)
  if (days === null) return ''
  if (days > 1) return `还有 ${days} 天`
  if (days === 1) return '明天出发'
  if (days === 0) return '今天出发'
  return ''
}
