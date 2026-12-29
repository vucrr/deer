import { callFamilyApi } from './cloud'
import type { Trip, TripDraft } from './types'

/** 旅行数据统一走 family 云函数，自动按当前家庭空间读写 */
export async function fetchTrips(): Promise<Trip[]> {
  return callFamilyApi<Trip[]>('listTrips')
}

export async function fetchTrip(id: string): Promise<Trip | null> {
  return callFamilyApi<Trip | null>('getTrip', { id })
}

export async function createTrip(data: TripDraft): Promise<string> {
  return callFamilyApi<string>('createTrip', { data })
}

export async function updateTrip(id: string, data: Partial<Trip>): Promise<void> {
  await callFamilyApi('updateTrip', { id, data })
}

export async function removeTrip(id: string): Promise<void> {
  await callFamilyApi('removeTrip', { id })
}
