import { ensureCollection, getDb } from './cloud'
import type { Trip, TripDraft } from './types'

const COLLECTION = 'trips'
const PAGE_SIZE = 20

async function queryAll(): Promise<Trip[]> {
  const db = getDb()
  const list: Trip[] = []
  // 云数据库单次最多返回 20 条，循环翻页取全
  for (let skip = 0; ; skip += PAGE_SIZE) {
    const res = await db.collection(COLLECTION).orderBy('createdAt', 'desc').skip(skip).limit(PAGE_SIZE).get()
    const page = (res.data || []) as Trip[]
    list.push(...page)
    if (page.length < PAGE_SIZE) break
  }
  return list
}

export async function fetchTrips(): Promise<Trip[]> {
  try {
    return await queryAll()
  } catch (err) {
    await ensureCollection(COLLECTION)
    return queryAll()
  }
}

export async function fetchTrip(id: string): Promise<Trip | null> {
  const db = getDb()
  // Taro 的云数据库类型把 get/remove 的可选回调声明成了必填，实际支持无参调用，这里放开类型
  const doc = db.collection(COLLECTION).doc(id) as unknown as { get: () => Promise<{ data: Trip }> }
  const res = await doc.get()
  return res.data || null
}

export async function createTrip(data: TripDraft): Promise<string> {
  const db = getDb()
  const res = await db.collection(COLLECTION).add({ data })
  return String(res._id)
}

export async function updateTrip(id: string, data: Partial<Trip>): Promise<void> {
  const db = getDb()
  await db.collection(COLLECTION).doc(id).update({ data })
}

export async function removeTrip(id: string): Promise<void> {
  const db = getDb()
  const doc = db.collection(COLLECTION).doc(id) as unknown as { remove: () => Promise<unknown> }
  await doc.remove()
}
