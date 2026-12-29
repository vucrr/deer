/** 记录（已去过）：visited；规划（计划中）：planned；想法池：idea */
export type TripType = 'visited' | 'planned' | 'idea'

export interface TripMedia {
  type: 'image' | 'video'
  fileID: string
  poster?: string
}

export interface BudgetItem {
  category: string
  /** 预算金额（规划用） */
  planned?: number
  /** 实际/已花金额 */
  actual?: number
}

export interface TripBudget {
  items: BudgetItem[]
}

export interface ChecklistItem {
  id: string
  text: string
  done: boolean
}

export interface ItineraryItem {
  id: string
  text: string
}

export interface ItineraryDay {
  day: number
  date?: string
  items: ItineraryItem[]
}

export interface Trip {
  _id: string
  _openid?: string
  type: TripType
  title: string
  province?: string
  city?: string
  /** YYYY-MM-DD */
  startDate?: string
  endDate?: string
  /** 想法池只记月份时用 YYYY-MM */
  planMonth?: string
  cover?: string
  media?: TripMedia[]
  content?: string
  rating?: number
  favorite?: boolean
  budget?: TripBudget
  tags?: string[]
  companions?: string[]
  checklist?: ChecklistItem[]
  itinerary?: ItineraryDay[]
  note?: string
  /** 由规划转成记录时的原规划 id */
  sourcePlanId?: string
  createdAt?: number
  updatedAt?: number
}

export type TripDraft = Omit<Trip, '_id' | '_openid'>

export interface UserProfile {
  _id?: string
  nickname: string
  avatarUrl: string
  motto: string
}

export const DEFAULT_PROFILE: UserProfile = {
  nickname: '小鹿',
  avatarUrl: '',
  motto: '记录生活，感受世界',
}
