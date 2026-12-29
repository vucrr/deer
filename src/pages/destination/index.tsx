import { useState } from 'react'
import Taro, { useLoad } from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import { fetchTrip, updateTrip } from '@/services/trip'
import type { DestinationPoi } from '@/utils/destinations'
import type { ItineraryDay, Trip } from '@/services/types'
import { sync } from '@/utils/sync'
import { getDestinationGuide as guideFor, seasonalTip } from '@/utils/destinations'
import { uid } from '@/utils/format'
import './index.less'

const CATEGORY_ICON: Record<string, string> = {
  景点: '🏞',
  美食: '🍜',
  街区: '🏘',
  博物馆: '🏛',
  自然: '🌿',
}

export default function Destination() {
  const [province, setProvince] = useState('')
  const [city, setCity] = useState('')
  const [tripId, setTripId] = useState('')
  const [trip, setTrip] = useState<Trip | null>(null)
  const [dayIndex, setDayIndex] = useState(0)

  const loadTrip = (id: string) => {
    sync(async () => {
      const data = await fetchTrip(id)
      setTrip(data)
    })
  }

  useLoad((options) => {
    const prov = options?.province ? decodeURIComponent(options.province) : ''
    const c = options?.city ? decodeURIComponent(options.city) : ''
    const id = options?.tripId || ''
    setProvince(prov)
    setCity(c)
    setTripId(id)
    setDayIndex(Math.max(0, Number(options?.day) || 0))
    Taro.setNavigationBarTitle({ title: c ? `${c} · 目的地攻略` : '目的地攻略' })
    if (id) loadTrip(id)
  })

  const guide = guideFor(city)
  const placeName = city || province || '目的地'
  const itinerary = trip?.itinerary || []
  const dayCount = Math.max(1, itinerary.length)
  const activeDay = Math.min(dayIndex, dayCount - 1)

  const isAdded = (name: string) =>
    itinerary.some((d) => (d.items || []).some((it) => it.text === name))

  const appendToItinerary = async (name: string, address?: string, extra?: { latitude?: number; longitude?: number }) => {
    if (!tripId || !trip) {
      Taro.showToast({ title: '请从规划详情进入后再加入行程', icon: 'none' })
      return
    }
    const days: ItineraryDay[] = itinerary.length
      ? itinerary.map((d, i) => ({ ...d, day: i + 1, items: d.items.map((it) => ({ ...it })) }))
      : [{ day: 1, items: [] }]
    const idx = Math.min(activeDay, days.length - 1)
    if (days[idx].items.some((it) => it.text === name)) {
      Taro.showToast({ title: '行程里已经有啦', icon: 'none' })
      return
    }
    days[idx].items.push({ id: uid(), text: name, address, latitude: extra?.latitude, longitude: extra?.longitude })
    const ok = await sync(
      async () => {
        await updateTrip(tripId, { itinerary: days, updatedAt: Date.now() })
        setTrip({ ...trip, itinerary: days })
        return true
      },
      { loading: '添加中', successText: `已加入第 ${idx + 1} 天行程` },
    )
    if (ok) setDayIndex(idx)
  }

  const pickFromMap = async () => {
    try {
      const res = await Taro.chooseLocation({})
      const name = res.name || '自定义地点'
      await appendToItinerary(name, res.address || `${name}`, { latitude: res.latitude, longitude: res.longitude })
    } catch (e) {
      // 用户取消选点
    }
  }

  const addWish = (name: string) => {
    const query = [
      'status=wish',
      `province=${encodeURIComponent(province)}`,
      `city=${encodeURIComponent(city)}`,
      `name=${encodeURIComponent(name)}`,
      tripId ? `tripId=${tripId}` : '',
    ]
      .filter(Boolean)
      .join('&')
    Taro.navigateTo({ url: `/pages/food/edit?${query}` })
  }

  return (
    <View className="page destination">
      {/* 城市介绍 */}
      <View className="card destination__hero">
        <Text className="destination__city">{placeName}</Text>
        {guide ? (
          <Text className="destination__intro">{guide.intro}</Text>
        ) : (
          <Text className="destination__intro">
            还没有收录 {placeName} 的精选内容，可以先用下方地图选点把想去的店和景点加入行程，也可以参考季节提醒。
          </Text>
        )}
        <View className="destination__season">
          <Text className="destination__season-label">最佳季节</Text>
          <Text className="destination__season-text">
            {guide ? guide.bestSeason : seasonalTip(city || province, undefined)}
          </Text>
        </View>
        {!!guide?.tips.length && (
          <View className="destination__tips">
            {guide.tips.map((tip) => (
              <View className="destination__tip" key={tip}>
                <Text className="destination__tip-dot">·</Text>
                <Text className="destination__tip-text">{tip}</Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {!!tripId && !!trip && (
        <View className="destination__day-bar">
          <Text className="destination__day-label">加入行程的天数</Text>
          <View className="destination__days">
            {Array.from({ length: dayCount }).map((_, i) => (
              <Text
                key={i}
                className={`destination__day ${activeDay === i ? 'destination__day--on' : ''}`}
                onClick={() => setDayIndex(i)}
              >
                第 {i + 1} 天
              </Text>
            ))}
          </View>
        </View>
      )}

      {/* 地图自定义选点 */}
      <View className="card destination__section">
        <View className="destination__section-head">
          <Text className="destination__section-title">地图 POI 选点</Text>
          <Text className="destination__section-more" onClick={pickFromMap}>
            📍 从地图选点
          </Text>
        </View>
        <Text className="destination__section-tip">没有收录的地方，直接从地图搜索店名或景点加入行程</Text>
      </View>

      {/* 精选 POI */}
      {!!guide?.pois.length && (
        <View className="card destination__section">
          <View className="destination__section-head">
            <Text className="destination__section-title">精选 POI</Text>
            <Text className="destination__section-sub">{guide.pois.length} 个地点</Text>
          </View>
          <View className="destination__pois">
            {guide.pois.map((poi) => (
              <PoiRow
                key={poi.name}
                poi={poi}
                added={isAdded(poi.name)}
                canAdd={!!tripId}
                onAdd={() => appendToItinerary(poi.name, `${city || province}${poi.area ? ` · ${poi.area}` : ''}`)}
              />
            ))}
          </View>
        </View>
      )}

      {/* 本地美食 */}
      {!!guide?.foods.length && (
        <View className="card destination__section">
          <View className="destination__section-head">
            <Text className="destination__section-title">到了要吃什么</Text>
            <Text className="destination__section-sub">{guide.foods.length} 样</Text>
          </View>
          <View className="destination__foods">
            {guide.foods.map((food) => (
              <View className="destination__food" key={food.name}>
                <View className="destination__food-main">
                  <Text className="destination__food-name">{food.name}</Text>
                  <Text className="destination__food-desc">{food.desc}</Text>
                </View>
                <Text className="destination__food-add" onClick={() => addWish(food.name)}>
                  ＋ 想吃
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  )
}

function PoiRow({
  poi,
  added,
  canAdd,
  onAdd,
}: {
  poi: DestinationPoi
  added: boolean
  canAdd: boolean
  onAdd: () => void
}) {
  return (
    <View className="destination__poi">
      <View className="destination__poi-icon">
        <Text className="destination__poi-emoji">{CATEGORY_ICON[poi.category] || '📍'}</Text>
      </View>
      <View className="destination__poi-main">
        <View className="destination__poi-top">
          <Text className="destination__poi-name">{poi.name}</Text>
          <Text className="destination__poi-cat">
            {poi.category}
            {poi.area ? ` · ${poi.area}` : ''}
          </Text>
        </View>
        <Text className="destination__poi-desc">{poi.desc}</Text>
      </View>
      {canAdd && (
        <Text
          className={`destination__poi-add ${added ? 'destination__poi-add--done' : ''}`}
          onClick={onAdd}
        >
          {added ? '已加入' : '＋ 行程'}
        </Text>
      )}
    </View>
  )
}
