import type { FoodEntry, Trip } from '@/services/types'
import { todayStr } from './date'

export interface MemoryItem {
  kind: 'trip' | 'food'
  id: string
  title: string
  /** 周年/几天前的文案 */
  label: string
  cover?: string
  meta: string
  /** 原始发生日期（YYYY-MM-DD），用于计算下一次纪念日 */
  date: string
  /** 城市或省份，用于订阅消息「目的地」字段 */
  place: string
  /** 订阅消息「提醒内容」字段，控制在 20 字内 */
  content: string
  /** 点开订阅消息后跳转的小程序页面 */
  page: string
}

function md(dateStr?: string): string {
  return dateStr ? dateStr.slice(5) : ''
}

function year(dateStr?: string): number {
  return dateStr ? Number(dateStr.slice(0, 4)) : 0
}

/** 首页「那年今日」：优先匹配今天日期的旅行/美食打卡，没有就退而求其次给最近的收藏或最近一趟 */
export function todayMemory(trips: Trip[], foods: FoodEntry[]): MemoryItem | null {
  const today = todayStr()
  const todayMd = md(today)
  const thisYear = year(today)
  const visited = trips.filter((t) => t.type === 'visited' && t.startDate)

  const exactTrip = visited
    .filter((t) => md(t.startDate) === todayMd && year(t.startDate) < thisYear)
    .sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''))[0]
  if (exactTrip) {
    const years = thisYear - year(exactTrip.startDate)
    return {
      kind: 'trip',
      id: exactTrip._id,
      title: exactTrip.title,
      label: `${years} 年前的今天`,
      cover: exactTrip.cover,
      meta: [exactTrip.city, exactTrip.rating ? `★ ${exactTrip.rating}` : ''].filter(Boolean).join(' · '),
      date: exactTrip.startDate || today,
      place: exactTrip.city || exactTrip.province || '旅行回忆',
      content: '那年今日，来重温这趟旅行',
      page: `/pages/record/detail?id=${exactTrip._id}`,
    }
  }

  const exactFood = foods
    .filter((f) => f.status === 'eaten' && md(f.eatenDate) === todayMd && year(f.eatenDate) < thisYear)
    .sort((a, b) => (b.eatenDate || '').localeCompare(a.eatenDate || ''))[0]
  if (exactFood) {
    const years = thisYear - year(exactFood.eatenDate)
    return {
      kind: 'food',
      id: exactFood._id,
      title: exactFood.name,
      label: `${years} 年前的今天吃过`,
      cover: exactFood.cover,
      meta: [exactFood.city, exactFood.rating ? `★ ${exactFood.rating}` : ''].filter(Boolean).join(' · '),
      date: exactFood.eatenDate || today,
      place: exactFood.city || exactFood.province || '美食回忆',
      content: '那年今日，还记得这口味道吗',
      page: `/pages/food/detail?id=${exactFood._id}`,
    }
  }

  if (!visited.length) return null
  const favorite = visited.filter((t) => t.favorite).sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''))[0]
  const pick = favorite || [...visited].sort((a, b) => (b.startDate || '').localeCompare(a.startDate || ''))[0]
  return {
    kind: 'trip',
    id: pick._id,
    title: pick.title,
    label: favorite ? '最爱的旅行' : '最近一趟旅行',
    cover: pick.cover,
    meta: [pick.startDate ? pick.startDate.replace(/-/g, '.').slice(0, 10) : '', pick.city].filter(Boolean).join(' · '),
    date: pick.startDate || today,
    place: pick.city || pick.province || '旅行回忆',
    content: favorite ? '最爱的旅行，再回味一下' : '最近一趟旅行，再回味一下',
    page: `/pages/record/detail?id=${pick._id}`,
  }
}

/** 给定一个历史日期，算出下一次纪念日（严格晚于今天，今天正好是纪念日则排到明年） */
export function nextAnniversary(dateStr?: string): string {
  const today = todayStr()
  if (!dateStr) return today
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return today
  const currentYear = Number(today.slice(0, 4))
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
  const candidate = `${currentYear}-${pad(m)}-${pad(d)}`
  if (candidate > today) return candidate
  // 2 月 29 日遇到平年时按 2 月 28 日提醒
  const nextYear = currentYear + 1
  const leap = (nextYear % 4 === 0 && nextYear % 100 !== 0) || nextYear % 400 === 0
  const nextDay = m === 2 && d === 29 && !leap ? 28 : d
  return `${nextYear}-${pad(m)}-${pad(nextDay)}`
}
