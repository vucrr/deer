import Taro from '@tarojs/taro'
import { initCloud } from './cloud'

function extOf(path: string): string {
  const i = path.lastIndexOf('.')
  return i >= 0 ? path.slice(i) : ''
}

/** 本地临时文件上传到云存储；已是云文件/网络图的原样返回 */
export async function uploadFile(localPath: string, dir = 'trips/media'): Promise<string> {
  if (localPath.startsWith('cloud://') || localPath.startsWith('http')) return localPath
  initCloud()
  const cloudPath = `${dir}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}${extOf(localPath)}`
  const res = await Taro.cloud.uploadFile({ cloudPath, filePath: localPath })
  return res.fileID
}

/** 删除云存储文件，非 cloud:// 的路径自动跳过 */
export async function deleteFiles(fileIDs: string[]): Promise<void> {
  const files = Array.from(new Set(fileIDs.filter((id) => id && id.startsWith('cloud://'))))
  if (!files.length) return
  initCloud()
  await Taro.cloud.deleteFile({ fileList: files })
}
