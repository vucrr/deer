import { useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Image, Text } from '@tarojs/components'
import { uploadFile } from '@/services/media'
import { sync } from '@/utils/sync'
import './index.less'

interface Props {
  value?: string
  onChange: (fileID?: string) => void
  onRemoved?: (fileID: string) => void
}

/** 单张封面图：选图即上传云存储，返回 fileID */
export default function CoverPicker({ value, onChange, onRemoved }: Props) {
  const [uploading, setUploading] = useState(false)

  const pick = async () => {
    if (uploading) return
    try {
      const res = await Taro.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['album', 'camera'],
        sizeType: ['compressed'],
      })
      const filePath = res.tempFiles[0]?.tempFilePath
      if (!filePath) return
      setUploading(true)
      const fileID = await sync(() => uploadFile(filePath, 'trips/cover'), { loading: '上传中' })
      if (fileID) onChange(fileID)
    } catch (e) {
      // 用户取消选择
    } finally {
      setUploading(false)
    }
  }

  const clear = () => {
    if (value && onRemoved) onRemoved(value)
    onChange(undefined)
  }

  return (
    <View className="cover-picker">
      {value ? (
        <View className="cover-picker__preview">
          <Image className="cover-picker__img" src={value} mode="aspectFill" onClick={pick} />
          <View className="cover-picker__actions">
            <Text className="cover-picker__action" onClick={pick}>更换</Text>
            <Text className="cover-picker__action cover-picker__action--danger" onClick={clear}>移除</Text>
          </View>
        </View>
      ) : (
        <View className="cover-picker__add" onClick={pick}>
          <Text className="cover-picker__plus">＋</Text>
          <Text className="cover-picker__hint">{uploading ? '上传中…' : '添加封面'}</Text>
        </View>
      )}
    </View>
  )
}
