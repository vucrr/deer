import Taro from '@tarojs/taro'
import { CLOUD_ENV } from '@/config'

let cloudReady = false

export function initCloud() {
  if (cloudReady) return
  Taro.cloud.init({ env: CLOUD_ENV, traceUser: true })
  cloudReady = true
}

export function getDb() {
  initCloud()
  return Taro.cloud.database()
}

/**
 * 兜底建集合：云函数/控制台还没建 users 时，首次读写自动补建。
 * 集合已存在或权限不足时静默忽略，后续读写会正常抛错交给 sync 提示。
 */
export async function ensureCollection(name: string) {
  try {
    // 客户端 SDK 支持 createCollection，但 Taro 类型声明里缺失，这里显式放开
    await (getDb() as unknown as { createCollection?: (n: string) => Promise<unknown> }).createCollection?.(name)
  } catch (e) {
    console.warn('[cloud] ensureCollection skipped', name, e)
  }
}

interface FamilyApiResult<T> {
  ok?: boolean
  data?: T
  error?: string
}

/**
 * 统一走 family 云函数访问家庭数据：云函数里校验家庭成员身份与读写角色，
 * 客户端不再直接读 trips / foods（权限为仅创建者可读写，家人之间看不到）。
 */
export async function callFamilyApi<T>(action: string, payload: Record<string, any> = {}): Promise<T> {
  initCloud()
  const res = await Taro.cloud.callFunction({
    name: 'family',
    data: { action, ...payload },
  })
  const result = res.result as FamilyApiResult<T> | undefined
  if (!result || !result.ok) {
    throw new Error(result?.error || '云函数调用失败，请确认已部署 family 云函数')
  }
  return result.data as T
}
