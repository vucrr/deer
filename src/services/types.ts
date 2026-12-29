/** 记录（已去过）：visited；规划（计划中）：planned；想法池：idea */
export type TripType = 'visited' | 'planned' | 'idea'

export interface TripMedia {
  type: 'image' | 'video'
  fileID: string
  poster?: string
}

/** 家庭共建条目：成员在同一趟旅行下补的照片和文字 */
export interface TripContribution {
  id: string
  authorOpenid?: string
  authorName: string
  authorAvatar?: string
  /** 第几天（从 1 开始），未指定则不归到具体某天 */
  day?: number
  text?: string
  media?: TripMedia[]
  createdAt: number
}

/** 一句话/语音日记 */
export interface DiaryItem {
  id: string
  /** YYYY-MM-DD */
  date: string
  text?: string
  /** 云存储语音 fileID */
  audio?: string
  /** 秒 */
  duration?: number
  authorOpenid?: string
  authorName?: string
  authorAvatar?: string
  createdAt: number
}

export interface TripHotel {
  name: string
  address?: string
  latitude?: number
  longitude?: number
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
  /** 通过地图选点添加的 POI 信息，手动添加的纯文本条目没有 */
  address?: string
  latitude?: number
  longitude?: number
}

export interface ItineraryDay {
  day: number
  date?: string
  items: ItineraryItem[]
}

export interface ExpenseItem {
  id: string
  category: string
  amount: number
  note?: string
  /** YYYY-MM-DD */
  date: string
  createdAt: number
}

export interface CheckinItem {
  id: string
  name: string
  address?: string
  latitude: number
  longitude: number
  note?: string
  photo?: string
  createdAt: number
}

export type FoodStatus = 'wish' | 'eaten'
export type FoodDishVerdict = 'must' | 'avoid' | 'normal'
export type FoodAgain = 'yes' | 'maybe' | 'no'

export interface FoodDish {
  id: string
  name: string
  verdict: FoodDishVerdict
  note?: string
}

/** 我的美食日记：独立集合 foods，可按 tripId 关联到某趟规划或记录 */
export interface FoodEntry {
  _id: string
  _openid?: string
  name: string
  province?: string
  city?: string
  /** wish：种草的想吃清单；eaten：已吃打卡 */
  status: FoodStatus
  kind?: string
  cover?: string
  rating?: number
  /** 复购意愿：红黑榜依赖这个字段 */
  wantAgain?: FoodAgain
  /** 人均 */
  avgPrice?: number
  /** 这顿实付，用于关联记录时汇总进餐饮花费 */
  cost?: number
  dishes?: FoodDish[]
  flavors?: string[]
  address?: string
  latitude?: number
  longitude?: number
  openHours?: string
  queueMinutes?: number
  needReserve?: boolean
  sourceUrl?: string
  note?: string
  /** YYYY-MM-DD */
  eatenDate?: string
  tripId?: string
  createdAt?: number
  updatedAt?: number
}

export type FoodDraft = Omit<FoodEntry, '_id' | '_openid'>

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
  expenses?: ExpenseItem[]
  checkins?: CheckinItem[]
  entries?: TripContribution[]
  diaries?: DiaryItem[]
  hotel?: TripHotel | null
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
