import type { Trip, TripBudget } from '@/services/types'
import { tripDays } from './date'

export interface TripStats {
  cityCount: number
  provinceCount: number
  recordCount: number
  photoCount: number
  tripDays: number
}

export const PROVINCE_TOTAL = 34

/** 全部基于已去过记录聚合，供首页统计面板使用 */
export function getStats(trips: Trip[]): TripStats {
  const visited = trips.filter((t) => t.type === 'visited')
  const cities = new Set<string>()
  const provinces = new Set<string>()
  let photoCount = 0
  let days = 0
  visited.forEach((t) => {
    if (t.province) provinces.add(t.province)
    if (t.province || t.city) cities.add(`${t.province || ''}-${t.city || ''}`)
    photoCount += (t.media || []).filter((m) => m.type === 'image').length
    days += tripDays(t.startDate, t.endDate)
  })
  return {
    cityCount: cities.size,
    provinceCount: provinces.size,
    recordCount: visited.length,
    photoCount,
    tripDays: days,
  }
}

export function budgetTotals(budget?: TripBudget): { planned: number; actual: number } {
  const items = budget?.items || []
  return items.reduce(
    (acc, item) => ({
      planned: acc.planned + (Number(item.planned) || 0),
      actual: acc.actual + (Number(item.actual) || 0),
    }),
    { planned: 0, actual: 0 },
  )
}

/** 记录卡片上的花费：优先实际花费，其次预算合计 */
export function tripCost(trip: Trip): number {
  const { planned, actual } = budgetTotals(trip.budget)
  return actual > 0 ? actual : planned
}
