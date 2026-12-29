import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import { fetchTrips } from '@/services/trip'
import { fetchFoods } from '@/services/food'
import type { FoodEntry, Trip } from '@/services/types'
import { sync } from '@/utils/sync'
import { PROVINCE_TOTAL, getStats } from '@/utils/stats'
import { PROVINCE_NAMES } from '@/utils/regions'
import { foodCitiesByProvince, getFoodStats, isEaten } from '@/utils/food'
import './index.less'

export default function Footprint() {
  const [trips, setTrips] = useState<Trip[] | null>(null)
  const [foods, setFoods] = useState<FoodEntry[]>([])
  const [selected, setSelected] = useState('')

  const load = () => {
    sync(async () => {
      const [tripList, foodList] = await Promise.all([fetchTrips(), fetchFoods()])
      setTrips(tripList)
      setFoods(foodList)
    })
  }

  useDidShow(() => {
    load()
  })

  const visited = (trips || []).filter((t) => t.type === 'visited')
  const stats = getStats(trips || [])
  const foodStats = getFoodStats(foods)
  const eatenFoods = foods.filter(isEaten)

  const tripByProvince = new Map<string, Set<string>>()
  visited.forEach((t) => {
    if (!t.province) return
    if (!tripByProvince.has(t.province)) tripByProvince.set(t.province, new Set())
    if (t.city) tripByProvince.get(t.province)!.add(t.city)
  })
  const foodByProvince = new Map<string, Set<string>>()
  foodCitiesByProvince(foods).forEach(({ province, cities }) => {
    foodByProvince.set(province, new Set(cities))
  })
  const litProvinces = new Set<string>([...tripByProvince.keys(), ...foodByProvince.keys()])
  const activeProvince =
    selected || Array.from(litProvinces).sort((a, b) => PROVINCE_NAMES.indexOf(a) - PROVINCE_NAMES.indexOf(b))[0] || ''
  const activeTripCities = Array.from(tripByProvince.get(activeProvince) || [])
  const activeFoodCities = Array.from(foodByProvince.get(activeProvince) || [])

  const foodCityCounts = new Map<string, number>()
  eatenFoods.forEach((f) => {
    const city = f.city || f.province || ''
    if (city) foodCityCounts.set(city, (foodCityCounts.get(city) || 0) + 1)
  })

  const goFood = () => Taro.switchTab({ url: '/pages/food/index' })
  const goRecord = () => Taro.switchTab({ url: '/pages/record/index' })

  return (
    <View className="page footprint">
      {/* 总览 */}
      <View className="card footprint__hero">
        <View className="footprint__hero-top">
          <View>
            <Text className="footprint__hero-label">足迹地图</Text>
            <View className="footprint__hero-num-row">
              <Text className="footprint__hero-num">{litProvinces.size}</Text>
              <Text className="footprint__hero-total"> / {PROVINCE_TOTAL} 个省级行政区</Text>
            </View>
          </View>
          <Text className="footprint__hero-emoji">🗺</Text>
        </View>
        <View className="progress footprint__bar">
          <View
            className="progress__fill"
            style={{ width: `${Math.min(100, Math.round((litProvinces.size / PROVINCE_TOTAL) * 100))}%` }}
          />
        </View>
        <View className="footprint__stats">
          <View className="footprint__stat">
            <Text className="footprint__stat-num">{stats.cityCount}</Text>
            <Text className="footprint__stat-label">旅行城市</Text>
          </View>
          <View className="footprint__stat">
            <Text className="footprint__stat-num">{foodStats.cityCount}</Text>
            <Text className="footprint__stat-label">美食城市</Text>
          </View>
          <View className="footprint__stat">
            <Text className="footprint__stat-num">{stats.recordCount}</Text>
            <Text className="footprint__stat-label">旅行记录</Text>
          </View>
          <View className="footprint__stat">
            <Text className="footprint__stat-num">{foodStats.shopCount}</Text>
            <Text className="footprint__stat-label">打卡店铺</Text>
          </View>
        </View>
      </View>

      {/* 省份点亮 */}
      <View className="card footprint__section">
        <View className="footprint__section-head">
          <Text className="footprint__section-title">点亮省份</Text>
          <Text className="footprint__section-tip">点亮的省份可点开看城市</Text>
        </View>
        <View className="footprint__provinces">
          {PROVINCE_NAMES.map((name) => {
            const lit = litProvinces.has(name)
            return (
              <Text
                key={name}
                className={`footprint__province ${lit ? 'footprint__province--lit' : ''} ${
                  activeProvince === name ? 'footprint__province--active' : ''
                }`}
                onClick={() => lit && setSelected(name)}
              >
                {name}
              </Text>
            )
          })}
        </View>

        {!!activeProvince && (
          <View className="footprint__detail">
            <Text className="footprint__detail-title">{activeProvince}</Text>
            {activeTripCities.length > 0 && (
              <View className="footprint__detail-row">
                <Text className="footprint__detail-label">旅行</Text>
                <View className="footprint__detail-chips">
                  {activeTripCities.map((c) => (
                    <Text className="footprint__city" key={`t-${c}`}>
                      {c}
                    </Text>
                  ))}
                </View>
              </View>
            )}
            {activeFoodCities.length > 0 && (
              <View className="footprint__detail-row">
                <Text className="footprint__detail-label">美食</Text>
                <View className="footprint__detail-chips">
                  {activeFoodCities.map((c) => (
                    <Text className="footprint__city footprint__city--food" key={`f-${c}`}>
                      {c}
                    </Text>
                  ))}
                </View>
              </View>
            )}
          </View>
        )}
      </View>

      {/* 美食足迹 */}
      <View className="card footprint__section">
        <View className="footprint__section-head">
          <Text className="footprint__section-title">美食足迹</Text>
          <Text className="footprint__section-more" onClick={goFood}>
            去我的美食日记 ›
          </Text>
        </View>
        {foodCityCounts.size === 0 ? (
          <Text className="footprint__empty-text">还没有已吃打卡，记下第一家店后这里会点亮美食城市</Text>
        ) : (
          <View className="footprint__food-cities">
            {Array.from(foodCityCounts.entries())
              .sort((a, b) => b[1] - a[1])
              .map(([city, count]) => (
                <View className="footprint__food-city" key={city}>
                  <Text className="footprint__food-city-name">{city}</Text>
                  <Text className="footprint__food-city-count">{count} 家</Text>
                </View>
              ))}
          </View>
        )}
      </View>

      {/* 提示 */}
      <View className="footprint__cta-row">
        {visited.length === 0 && (
          <View className="footprint__cta" onClick={goRecord}>
            <Text className="footprint__cta-text">写第一条旅行记录</Text>
          </View>
        )}
        {foodStats.shopCount === 0 && (
          <View className="footprint__cta" onClick={goFood}>
            <Text className="footprint__cta-text">记第一顿美食</Text>
          </View>
        )}
      </View>
    </View>
  )
}
