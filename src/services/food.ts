import { ensureCollection, getDb } from './cloud'
import { fetchTrip, updateTrip } from './trip'
import type { BudgetItem, FoodDraft, FoodEntry } from './types'
import { mergeBudgetWithExpenses } from '@/utils/ledger'

const COLLECTION = 'foods'
const PAGE_SIZE = 20

async function queryAll(): Promise<FoodEntry[]> {
  const db = getDb()
  const list: FoodEntry[] = []
  // 云数据库单次最多返回 20 条，循环翻页取全
  for (let skip = 0; ; skip += PAGE_SIZE) {
    const res = await db.collection(COLLECTION).orderBy('createdAt', 'desc').skip(skip).limit(PAGE_SIZE).get()
    const page = (res.data || []) as FoodEntry[]
    list.push(...page)
    if (page.length < PAGE_SIZE) break
  }
  return list
}

export async function fetchFoods(): Promise<FoodEntry[]> {
  try {
    return await queryAll()
  } catch (err) {
    await ensureCollection(COLLECTION)
    return queryAll()
  }
}

export async function fetchFood(id: string): Promise<FoodEntry | null> {
  const db = getDb()
  // Taro 的云数据库类型把 get 的可选回调声明成了必填，实际支持无参调用，这里放开类型
  const doc = db.collection(COLLECTION).doc(id) as unknown as { get: () => Promise<{ data: FoodEntry }> }
  const res = await doc.get()
  return res.data || null
}

export async function createFood(data: FoodDraft): Promise<string> {
  const db = getDb()
  const res = await db.collection(COLLECTION).add({ data })
  return String(res._id)
}

export async function updateFood(id: string, data: Partial<FoodEntry>): Promise<void> {
  const db = getDb()
  await db.collection(COLLECTION).doc(id).update({ data })
}

export async function removeFood(id: string): Promise<void> {
  const db = getDb()
  const doc = db.collection(COLLECTION).doc(id) as unknown as { remove: () => Promise<unknown> }
  await doc.remove()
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
