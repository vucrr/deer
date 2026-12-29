import type { Trip } from '@/services/types'
import { countdownText, dateRangeText, formatMonth, isOngoingTrip, tripDays } from './date'

export type PlanFilter = 'all' | 'idea' | 'planning' | 'ongoing'

export const PLAN_FILTERS: { key: PlanFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'idea', label: '想法池' },
  { key: 'planning', label: '计划中' },
  { key: 'ongoing', label: '进行中' },
]

export function planStatusText(trip: Trip): string {
  if (trip.type === 'idea') return '想法池'
  return isOngoingTrip(trip.startDate, trip.endDate) ? '进行中' : '计划中'
}

export function planMatchesFilter(trip: Trip, filter: PlanFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'idea') return trip.type === 'idea'
  if (filter === 'ongoing') return trip.type === 'planned' && isOngoingTrip(trip.startDate, trip.endDate)
  return trip.type === 'planned' && !isOngoingTrip(trip.startDate, trip.endDate)
}

export function matchesKeyword(trip: Trip, keyword: string): boolean {
  const q = keyword.trim().toLowerCase()
  if (!q) return true
  const text = [trip.title, trip.province, trip.city, ...(trip.tags || [])].join(' ').toLowerCase()
  return text.includes(q)
}

/** 规划日期文案：日期区间 / 只记月份 / 想法待定 */
export function planDateText(trip: Trip): string {
  if (trip.startDate) return dateRangeText(trip.startDate, trip.endDate)
  if (trip.planMonth) {
    const days = trip.endDate ? ` · ${tripDays(trip.startDate, trip.endDate)}天` : ''
    return `${formatMonth(trip.planMonth)}${days}`
  }
  return '时间待定'
}

export function planCountdown(trip: Trip): string {
  if (trip.type !== 'planned' || !trip.startDate) return ''
  if (isOngoingTrip(trip.startDate, trip.endDate)) return '进行中'
  return countdownText(trip.startDate)
}

/** 规划排序：计划中按出行日期升序在前，想法池殿后 */
export function sortPlans(trips: Trip[]): Trip[] {
  const weight = (t: Trip) => (t.type === 'idea' ? 1 : 0)
  return [...trips].sort((a, b) => {
    if (weight(a) !== weight(b)) return weight(a) - weight(b)
    const da = a.startDate || (a.planMonth ? `${a.planMonth}-01` : '9999-12-31')
    const db = b.startDate || (b.planMonth ? `${b.planMonth}-01` : '9999-12-31')
    return da.localeCompare(db)
  })
}

/** 记录排序：去过日期倒序 */
export function sortRecords(trips: Trip[]): Trip[] {
  return [...trips].sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''))
}
