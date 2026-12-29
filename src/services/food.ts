import { callFamilyApi } from './cloud'
import { fetchTrip, updateTrip } from './trip'
import type { BudgetItem, FoodDraft, FoodEntry } from './types'
import { mergeBudgetWithExpenses } from '@/utils/ledger'

/** 美食数据统一走 family 云函数，自动按当前家庭空间读写 */
export async function fetchFoods(): Promise<FoodEntry[]> {
  return callFamilyApi<FoodEntry[]>('listFoods')
}

export async function fetchFood(id: string): Promise<FoodEntry | null> {
  return callFamilyApi<FoodEntry | null>('getFood', { id })
}

export async function createFood(data: FoodDraft): Promise<string> {
  return callFamilyApi<string>('createFood', { data })
}

export async function updateFood(id: string, data: Partial<FoodEntry>): Promise<void> {
  await callFamilyApi('updateFood', { id, data })
}

export async function removeFood(id: string): Promise<void> {
  await callFamilyApi('removeFood', { id })
}

/**
 * 关联到某趟记录的美食实付会按「餐饮」汇总写回 trip.budget.actual，
 * 保证记录详情的花费明细和美食日记对得上。
 */
export async function syncTripFoodBudget(tripId?: string): Promise<void> {
  if (!tripId) return
  const trip = await fetchTrip(tripId)
  if (!trip) return
  const foods = await fetchFoods()
  const linked = foods.filter((f) => f.tripId === tripId && f.status === 'eaten')
  const foodCosts = linked
    .map((f) => Number(f.cost) || Number(f.avgPrice) || 0)
    .filter((n) => n > 0)
  const items: BudgetItem[] = trip.budget?.items || []
  // 餐饮实际花费 = 美食打卡实付 + 记账流水里的餐饮，两者合并计算避免互相覆盖
  const nextItems = mergeBudgetWithExpenses(items, trip.expenses || [], {
    餐饮: foodCosts.reduce((acc, n) => acc + n, 0),
  })
  await updateTrip(tripId, { budget: { items: nextItems }, updatedAt: Date.now() })
}

/** 关联记录的美食实付合计，记账页汇总预算时作为餐饮附加金额传入 */
export async function foodCostForTrip(tripId: string): Promise<number> {
  const foods = await fetchFoods()
  return foods
    .filter((f) => f.tripId === tripId && f.status === 'eaten')
    .reduce((sum, f) => sum + (Number(f.cost) || Number(f.avgPrice) || 0), 0)
}

export { mergeBudgetWithExpenses }
