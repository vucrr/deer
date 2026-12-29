import Taro from '@tarojs/taro'

export interface SyncOptions {
  /** 是否展示加载提示；传字符串则作为提示文案 */
  loading?: boolean | string
  /** 成功后轻提示文案 */
  successText?: string
}

/**
 * 统一包裹接口请求：负责 loading、失败提示，页面里不再写 try/catch。
 * 失败返回 undefined，调用方只在成功分支继续。
 */
export async function sync<T>(task: () => Promise<T>, options: SyncOptions = {}): Promise<T | undefined> {
  const { loading = true, successText } = options
  if (loading) {
    Taro.showLoading({ title: typeof loading === 'string' ? loading : '加载中', mask: true })
  }
  try {
    const result = await task()
    if (loading) Taro.hideLoading()
    if (successText) Taro.showToast({ title: successText, icon: 'success' })
    return result
  } catch (err) {
    if (loading) Taro.hideLoading()
    console.error('[sync]', err)
    Taro.showToast({ title: '操作失败，请稍后再试', icon: 'none' })
    return undefined
  }
}
