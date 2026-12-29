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
 * 兜底建集合：云函数/控制台还没建 trips、users 时，首次读写自动补建。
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
