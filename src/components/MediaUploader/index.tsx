import { useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Image, Text } from '@tarojs/components'
import { uploadFile } from '@/services/media'
import { sync } from '@/utils/sync'
import type { TripMedia } from '@/services/types'
import './index.less'

interface Props {
  value: TripMedia[]
  onChange: (next: TripMedia[], removed?: string[]) => void
  maxImages?: number
  maxVideos?: number
}

/** 图片/视频上传网格：上传到云存储，返回 fileID 列表 */
export default function MediaUploader({ value, onChange, maxImages = 9, maxVideos = 1 }: Props) {
  const [uploading, setUploading] = useState(false)
  const images = value.filter((m) => m.type === 'image')
  const videos = value.filter((m) => m.type === 'video')
  const canAddImage = images.length < maxImages
  const canAddVideo = videos.length < maxVideos

  const uploadPaths = async (paths: string[], type: TripMedia['type']) => {
    setUploading(true)
    try {
      const added: TripMedia[] = []
      for (let i = 0; i < paths.length; i++) {
        const fileID = await sync(() => uploadFile(paths[i], 'trips/media'), {
          loading: `上传中 ${i + 1}/${paths.length}`,
        })
        if (fileID) added.push({ type, fileID })
      }
      if (added.length) onChange([...value, ...added])
    } finally {
      setUploading(false)
    }
  }

  const addImages = async () => {
    if (uploading || !canAddImage) return
    try {
      const res = await Taro.chooseMedia({
        count: maxImages - images.length,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        sizeType: ['compressed'],
      })
      const paths = res.tempFiles.map((f) => f.tempFilePath)
      await uploadPaths(paths, 'image')
    } catch (e) {
      // 用户取消选择
    }
  }

  const addVideo = async () => {
    if (uploading || !canAddVideo) return
    try {
      const res = await Taro.chooseMedia({
        count: 1,
        mediaType: ['video'],
        sourceType: ['album', 'camera'],
      })
      const paths = res.tempFiles.map((f) => f.tempFilePath)
      await uploadPaths(paths, 'video')
    } catch (e) {
      // 用户取消选择
    }
  }

  const preview = (item: TripMedia) => {
    if (item.type === 'image') {
      Taro.previewImage({ urls: images.map((m) => m.fileID), current: item.fileID })
    } else {
      Taro.previewMedia({ sources: [{ url: item.fileID, type: 'video' }] })
    }
  }

  const remove = (index: number) => {
    const removed = value[index]
    const next = value.filter((_, i) => i !== index)
    onChange(next, removed ? [removed.fileID] : undefined)
  }

  return (
    <View className="media-uploader">
      <View className="media-uploader__grid">
        {value.map((item, index) => (
          <View className="media-uploader__tile" key={`${item.fileID}-${index}`}>
            {item.type === 'image' ? (
              <Image className="media-uploader__img" src={item.fileID} mode="aspectFill" onClick={() => preview(item)} />
            ) : (
              <View className="media-uploader__video" onClick={() => preview(item)}>
                <Text className="media-uploader__play">▶</Text>
                <Text className="media-uploader__video-label">视频</Text>
              </View>
            )}
            <View className="media-uploader__remove" onClick={() => remove(index)}>
              <Text className="media-uploader__remove-icon">×</Text>
            </View>
          </View>
        ))}
        {canAddImage && (
          <View className="media-uploader__add" onClick={addImages}>
            <Text className="media-uploader__add-icon">＋</Text>
            <Text className="media-uploader__add-text">照片</Text>
          </View>
        )}
        {canAddVideo && (
          <View className="media-uploader__add" onClick={addVideo}>
            <Text className="media-uploader__add-icon">＋</Text>
            <Text className="media-uploader__add-text">视频</Text>
          </View>
        )}
      </View>
      <Text className="media-uploader__tip">
        {uploading ? '正在上传，请稍候…' : `最多 ${maxImages} 张照片、${maxVideos} 个视频`}
      </Text>
    </View>
  )
}
