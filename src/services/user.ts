import { ensureCollection, getDb } from './cloud'
import type { UserProfile } from './types'

const COLLECTION = 'users'

async function queryOne(): Promise<UserProfile | null> {
  const db = getDb()
  const res = await db.collection(COLLECTION).limit(1).get()
  const list = (res.data || []) as UserProfile[]
  return list[0] || null
}

export async function fetchUser(): Promise<UserProfile | null> {
  try {
    return await queryOne()
  } catch (err) {
    await ensureCollection(COLLECTION)
    return queryOne()
  }
}

export async function saveUser(profile: UserProfile): Promise<void> {
  const db = getDb()
  const data = {
    nickname: profile.nickname,
    avatarUrl: profile.avatarUrl,
    motto: profile.motto,
  }
  if (profile._id) {
    await db.collection(COLLECTION).doc(profile._id).update({ data })
    return
  }
  const res = await db.collection(COLLECTION).add({ data })
  profile._id = String(res._id)
}
