import type { FoodAgain, FoodEntry } from '@/services/types'

export const FOOD_KINDS = ['正餐', '小吃', '饮品', '甜品', '夜市', '其他']

export const FLAVOR_TAGS = [
  '辣',
  '甜',
  '清淡',
  '重口',
  '海鲜',
  '面食',
  '米饭',
  '烧烤',
  '火锅',
  '咖啡',
  '甜品',
  '素食',
  '酸',
  '咸鲜',
]

export const AGAIN_OPTIONS: { key: FoodAgain; label: string }[] = [
  { key: 'yes', label: '想再吃' },
  { key: 'maybe', label: '看情况' },
  { key: 'no', label: '不会再去' },
]

export type FoodFilter = 'all' | 'must' | 'again' | 'bad' | 'wish'

export const FOOD_FILTERS: { key: FoodFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'must', label: '必吃榜' },
  { key: 'again', label: '想再吃' },
  { key: 'bad', label: '黑榜' },
  { key: 'wish', label: '想吃清单' },
]

export function againLabel(value?: FoodAgain): string {
  return AGAIN_OPTIONS.find((o) => o.key === value)?.label || ''
}

export function mustDishes(food: FoodEntry) {
  return (food.dishes || []).filter((d) => d.verdict === 'must' && d.name.trim())
}

export function avoidDishes(food: FoodEntry) {
  return (food.dishes || []).filter((d) => d.verdict === 'avoid' && d.name.trim())
}

export function normalDishes(food: FoodEntry) {
  return (food.dishes || []).filter((d) => d.verdict === 'normal' && d.name.trim())
}

export function isEaten(food: FoodEntry): boolean {
  return food.status === 'eaten'
}

/** 必吃榜：高评分，或明确想再吃且评分不低 */
export function isMustEat(food: FoodEntry): boolean {
  if (!isEaten(food)) return false
  const rating = Number(food.rating) || 0
  if (rating >= 4.5) return true
  return food.wantAgain === 'yes' && rating >= 4
}

/** 黑榜：低分或明确不会再去 */
export function isBadEat(food: FoodEntry): boolean {
  if (!isEaten(food)) return false
  const rating = Number(food.rating) || 0
  if (food.wantAgain === 'no') return true
  return rating > 0 && rating <= 2.5
}

export function foodMatchesFilter(food: FoodEntry, filter: FoodFilter): boolean {
  if (filter === 'all') return true
  if (filter === 'wish') return !isEaten(food)
  if (filter === 'must') return isMustEat(food)
  if (filter === 'again') return isEaten(food) && food.wantAgain === 'yes'
  return isBadEat(food)
}

export function foodCity(food: FoodEntry): string {
  return food.city || food.province || ''
}

export function foodPlaceText(food: FoodEntry): string {
  if (!food.province && !food.city) return '未填地点'
  if (food.province === food.city) return food.city || ''
  return [food.province, food.city].filter(Boolean).join(' ')
}

export function foodMatchesKeyword(food: FoodEntry, keyword: string): boolean {
  const q = keyword.trim().toLowerCase()
  if (!q) return true
  const text = [
    food.name,
    food.province,
    food.city,
    food.kind,
    ...(food.flavors || []),
    ...(food.dishes || []).map((d) => d.name),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
  return text.includes(q)
}

/** 美食列表排序：已吃按评分与打卡日期优先，想吃按创建时间 */
export function sortFoods(foods: FoodEntry[]): FoodEntry[] {
  return [...foods].sort((a, b) => {
    if (isEaten(a) !== isEaten(b)) return isEaten(a) ? -1 : 1
    const ra = Number(a.rating) || 0
    const rb = Number(b.rating) || 0
    if (ra !== rb) return rb - ra
    const da = a.eatenDate || ''
    const db = b.eatenDate || ''
    if (da !== db) return db.localeCompare(da)
    return (b.createdAt || 0) - (a.createdAt || 0)
  })
}

export interface FoodStats {
  shopCount: number
  cityCount: number
  dishCount: number
  wishCount: number
  costTotal: number
  cities: string[]
}

export function getFoodStats(foods: FoodEntry[]): FoodStats {
  const eaten = foods.filter(isEaten)
  const cities = Array.from(new Set(eaten.map(foodCity).filter(Boolean)))
  let dishCount = 0
  let costTotal = 0
  eaten.forEach((f) => {
    dishCount += (f.dishes || []).filter((d) => d.name.trim()).length
    costTotal += Number(f.cost) || Number(f.avgPrice) || 0
  })
  return {
    shopCount: eaten.length,
    cityCount: cities.length,
    dishCount,
    wishCount: foods.length - eaten.length,
    costTotal,
    cities,
  }
}

export interface FlavorRank {
  name: string
  count: number
}

export function flavorRank(foods: FoodEntry[]): FlavorRank[] {
  const map = new Map<string, number>()
  foods
    .filter(isEaten)
    .forEach((f) => (f.flavors || []).forEach((t) => map.set(t, (map.get(t) || 0) + 1)))
  return Array.from(map.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
}

/** 口味画像：按出现最多的标签给一句人设，再附 Top 标签 */
export function flavorProfile(foods: FoodEntry[]): { title: string; tags: FlavorRank[] } {
  const ranks = flavorRank(foods)
  if (!ranks.length) return { title: '', tags: [] }
  const top = ranks[0]
  const titleMap: Record<string, string> = {
    辣: '无辣不欢',
    甜: '甜品脑袋',
    海鲜: '海鲜爱好者',
    火锅: '火锅信徒',
    烧烤: '夜宵烧烤派',
    咖啡: '咖啡续命人',
    面食: '面食主义者',
    清淡: '清淡养生派',
    素食: '素食清爽派',
  }
  return {
    title: titleMap[top.name] || `偏爱${top.name}口`,
    tags: ranks.slice(0, 5),
  }
}

export function topFlavorText(foods: FoodEntry[]): string {
  return flavorProfile(foods)
    .tags.map((t) => t.name)
    .join(' · ')
}

/** 规划详情里的顺路推荐：同城、还没排进这趟行程的想吃店，或以前吃过想再吃的店 */
export function recommendForTrip(allFoods: FoodEntry[], trip: { _id: string; city?: string; province?: string }): FoodEntry[] {
  const city = trip.city || trip.province || ''
  if (!city) return []
  const linkedIds = new Set(allFoods.filter((f) => f.tripId === trip._id).map((f) => f._id))
  return allFoods
    .filter((f) => !linkedIds.has(f._id))
    .filter((f) => (f.city || f.province || '') === city)
    .filter((f) => !isEaten(f) || f.wantAgain === 'yes')
    .sort((a, b) => {
      const sa = isEaten(a) ? 1 : 2
      const sb = isEaten(b) ? 1 : 2
      if (sa !== sb) return sa - sb
      return (Number(b.rating) || 0) - (Number(a.rating) || 0)
    })
    .slice(0, 6)
}

/** 个人美食城市按省份聚合，供足迹页使用 */
export function foodCitiesByProvince(foods: FoodEntry[]): { province: string; cities: string[] }[] {
  const map = new Map<string, Set<string>>()
  foods.filter(isEaten).forEach((f) => {
    const province = f.province || f.city || ''
    const city = foodCity(f)
    if (!province || !city) return
    if (!map.has(province)) map.set(province, new Set())
    map.get(province)!.add(city)
  })
  return Array.from(map.entries())
    .map(([province, set]) => ({ province, cities: Array.from(set) }))
    .sort((a, b) => b.cities.length - a.cities.length)
}
