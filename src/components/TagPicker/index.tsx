import { useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import { PRESET_TAGS } from '@/utils/tags'
import './index.less'

interface Props {
  value: string[]
  onChange: (tags: string[]) => void
  /** 不传时用旅行标签，美食口味等场景可传入自己的预设 */
  presets?: string[]
}

/** 标签多选：预设标签 + 自定义标签 */
export default function TagPicker({ value, onChange, presets = PRESET_TAGS }: Props) {
  const [custom, setCustom] = useState('')
  const all = Array.from(new Set([...presets, ...value]))

  const toggle = (tag: string) => {
    if (value.includes(tag)) {
      onChange(value.filter((t) => t !== tag))
    } else {
      onChange([...value, tag])
    }
  }

  const addCustom = () => {
    const tag = custom.trim()
    if (!tag) return
    if (!value.includes(tag)) onChange([...value, tag])
    setCustom('')
  }

  return (
    <View className="tag-picker">
      <View className="tag-picker__list">
        {all.map((tag) => (
          <Text
            key={tag}
            className={`tag-picker__chip ${value.includes(tag) ? 'tag-picker__chip--on' : ''}`}
            onClick={() => toggle(tag)}
          >
            {tag}
          </Text>
        ))}
      </View>
      <View className="tag-picker__custom">
        <Input
          className="tag-picker__input"
          value={custom}
          maxlength={8}
          placeholder="自定义标签"
          placeholderClass="tag-picker__placeholder"
          onInput={(e) => setCustom(e.detail.value)}
          onConfirm={addCustom}
        />
        <View className="tag-picker__add" onClick={addCustom}>
          <Text className="tag-picker__add-text">添加</Text>
        </View>
      </View>
    </View>
  )
}
