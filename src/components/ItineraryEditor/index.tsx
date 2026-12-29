import { useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, Input } from '@tarojs/components'
import { addDays, formatDot } from '@/utils/date'
import { uid } from '@/utils/format'
import type { ItineraryDay, ItineraryItem } from '@/services/types'
import './index.less'

interface Props {
  value: ItineraryDay[]
  onChange: (days: ItineraryDay[]) => void
  startDate?: string
}

type NewItem = Pick<ItineraryItem, 'text' | 'address' | 'latitude' | 'longitude'>

interface DayProps {
  day: ItineraryDay
  index: number
  date?: string
  onAddItem: (item: NewItem) => void
  onRemoveItem: (itemId: string) => void
  onRemoveDay: () => void
  canRemove: boolean
}

function DayCard({ day, index, date, onAddItem, onRemoveItem, onRemoveDay, canRemove }: DayProps) {
  const [draft, setDraft] = useState('')

  const submit = () => {
    const text = draft.trim()
    if (!text) return
    onAddItem({ text })
    setDraft('')
  }

  const pickFromMap = async () => {
    try {
      const res = await Taro.chooseLocation({})
      const name = res.name || '自定义地点'
      if (!name) return
      onAddItem({
        text: name,
        address: res.address || `${name}`,
        latitude: res.latitude,
        longitude: res.longitude,
      })
    } catch (e) {
      const msg = String((e as any)?.errMsg || '')
      if (!/cancel/i.test(msg)) {
        Taro.showToast({ title: '无法打开地图，请检查定位权限', icon: 'none' })
      }
    }
  }

  return (
    <View className="itinerary-editor__day">
      <View className="itinerary-editor__head">
        <Text className="itinerary-editor__day-title">
          第 {index + 1} 天{date ? ` · ${formatDot(date)}` : ''}
        </Text>
        {canRemove && (
          <Text className="itinerary-editor__day-remove" onClick={onRemoveDay}>
            删除
          </Text>
        )}
      </View>
      {day.items.map((item) => (
        <View className="itinerary-editor__item" key={item.id}>
          <Text className="itinerary-editor__dot">·</Text>
          <View className="itinerary-editor__item-main">
            <Text className="itinerary-editor__item-text">
              {item.latitude && item.longitude ? '📍 ' : ''}
              {item.text}
            </Text>
            {!!item.address && <Text className="itinerary-editor__item-address">{item.address}</Text>}
          </View>
          <Text className="itinerary-editor__item-remove" onClick={() => onRemoveItem(item.id)}>
            ×
          </Text>
        </View>
      ))}
      <View className="itinerary-editor__add-row">
        <Input
          className="itinerary-editor__input"
          value={draft}
          maxlength={30}
          placeholder="添加景点 / 安排"
          placeholderClass="itinerary-editor__placeholder"
          onInput={(e) => setDraft(e.detail.value)}
          onConfirm={submit}
        />
        <View className="itinerary-editor__add-btn" onClick={submit}>
          <Text className="itinerary-editor__add-text">添加</Text>
        </View>
      </View>
      <View className="itinerary-editor__map-pick" onClick={pickFromMap}>
        <Text className="itinerary-editor__map-pick-text">📍 从地图选点添加地点</Text>
      </View>
    </View>
  )
}

/** 每日行程编辑：按天添加景点/安排，支持地图选点带坐标的 POI */
export default function ItineraryEditor({ value, onChange, startDate }: Props) {
  const addDay = () => {
    onChange([...value, { day: value.length + 1, items: [] }])
  }

  const removeDay = (index: number) => {
    onChange(
      value.filter((_, i) => i !== index).map((d, i) => ({ ...d, day: i + 1 })),
    )
  }

  const addItem = (dayIndex: number, item: NewItem) => {
    onChange(
      value.map((d, i) =>
        i === dayIndex ? { ...d, items: [...d.items, { id: uid(), ...item }] } : d,
      ),
    )
  }

  const removeItem = (dayIndex: number, itemId: string) => {
    onChange(
      value.map((d, i) => (i === dayIndex ? { ...d, items: d.items.filter((it) => it.id !== itemId) } : d)),
    )
  }

  return (
    <View className="itinerary-editor">
      {value.map((day, index) => (
        <DayCard
          key={index}
          day={day}
          index={index}
          date={startDate ? addDays(startDate, index) : undefined}
          onAddItem={(item) => addItem(index, item)}
          onRemoveItem={(itemId) => removeItem(index, itemId)}
          onRemoveDay={() => removeDay(index)}
          canRemove={value.length > 1}
        />
      ))}
      <View className="itinerary-editor__add-day" onClick={addDay}>
        <Text className="itinerary-editor__add-day-text">＋ 添加一天</Text>
      </View>
    </View>
  )
}
