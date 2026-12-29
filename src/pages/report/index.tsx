import { useState } from 'react'
import Taro, { useDidShow, useLoad } from '@tarojs/taro'
import { View, Text, Image, ScrollView } from '@tarojs/components'
import { fetchTrips } from '@/services/trip'
import { fetchFoods } from '@/services/food'
import { fetchFamily, type FamilyInfo } from '@/services/family'
import type { FoodEntry, Trip } from '@/services/types'
import { sync } from '@/utils/sync'
import { budgetTotals } from '@/utils/stats'
import { todayStr, tripDays, yearOf } from '@/utils/date'
import { moneyText } from '@/utils/format'
import { flavorRank, foodCity, foodPlaceText, isEaten, isMustEat, mustDishes, sortFoods } from '@/utils/food'
import Empty from '@/components/Empty'
import './index.less'

export default function Report() {
  const [trips, setTrips] = useState<Trip[] | null>(null)
  const [foods, setFoods] = useState<FoodEntry[]>([])
  const [familyInfo, setFamilyInfo] = useState<FamilyInfo | null>(null)
  const [year, setYear] = useState('')

  const load = () => {
    sync(async () => {
      const [tripList, foodList, family] = await Promise.all([fetchTrips(), fetchFoods(), fetchFamily()])
      setTrips(tripList)
      setFoods(foodList)
      setFamilyInfo(family)
    })
  }

  useLoad((options) => {
    if (options?.year) setYear(String(options.year))
  })

  useDidShow(() => {
    load()
  })

  const visited = (trips || []).filter((t) => t.type === 'visited')
  const eaten = foods.filter(isEaten)
  const years = Array.from(
    new Set([
      ...visited.map((t) => yearOf(t.startDate)).filter(Boolean),
      ...eaten.map((f) => yearOf(f.eatenDate)).filter(Boolean),
    ]),
  ).sort((a, b) => b.localeCompare(a))

  const currentYear = todayStr().slice(0, 4)
  const activeYear = year && years.includes(year) ? year : years.includes(currentYear) ? currentYear : years[0] || currentYear

  const yearTrips = visited.filter((t) => yearOf(t.startDate) === activeYear)
  const yearTripIds = new Set(yearTrips.map((t) => t._id))
  const yearFoods = eaten.filter((f) => yearOf(f.eatenDate) === activeYear)

  const cities = new Set<string>()
  const provinces = new Set<string>()
  let tripDaysTotal = 0
  let photoCount = 0
  let tripSpend = 0
  yearTrips.forEach((t) => {
    if (t.province) provinces.add(t.province)
    if (t.city || t.province) cities.add(`${t.province || ''}-${t.city || ''}`)
    tripDaysTotal += tripDays(t.startDate, t.endDate)
    photoCount += (t.media || []).filter((m) => m.type === 'image').length
    ;(t.entries || []).forEach((e) => {
      photoCount += (e.media || []).filter((m) => m.type === 'image').length
    })
    tripSpend += budgetTotals(t.budget).actual
  })
  let dishCount = 0
  let standaloneFoodSpend = 0
  const foodCities = new Set<string>()
  yearFoods.forEach((f) => {
    dishCount += (f.dishes || []).filter((d) => d.name.trim()).length
    const city = foodCity(f)
    if (city) foodCities.add(city)
    if (!f.tripId || !yearTripIds.has(f.tripId)) {
      standaloneFoodSpend += Number(f.cost) || Number(f.avgPrice) || 0
    }
  })
  const totalSpend = tripSpend + standaloneFoodSpend

  const topFoods = sortFoods(yearFoods)
    .filter((f) => isMustEat(f) || (Number(f.rating) || 0) >= 4 || f.wantAgain === 'yes')
    .slice(0, 5)
  const fallbackTop = topFoods.length ? topFoods : sortFoods(yearFoods).slice(0, 5)

  const flavorRanks = flavorRank(yearFoods)
  const tagCount = new Map<string, number>()
  yearTrips.forEach((t) => (t.tags || []).forEach((tag) => tagCount.set(tag, (tagCount.get(tag) || 0) + 1)))
  flavorRanks.forEach((f) => tagCount.set(f.name, (tagCount.get(f.name) || 0) + f.count))
  const keywords = Array.from(tagCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)

  const members = familyInfo?.members || []
  const contributions = members
    .map((m) => {
      const createdTrips = yearTrips.filter((t) => t._openid === m.openid).length
      const entries = yearTrips.reduce(
        (sum, t) => sum + (t.entries || []).filter((e) => e.authorOpenid === m.openid).length,
        0,
      )
      const createdFoods = yearFoods.filter((f) => f._openid === m.openid).length
      return { ...m, trips: createdTrips, entries, foods: createdFoods, total: createdTrips + entries + createdFoods }
    })
    .sort((a, b) => b.total - a.total)
  const maxContribution = Math.max(1, ...contributions.map((c) => c.total))

  const goPoster = () => Taro.navigateTo({ url: `/pages/poster/index?scope=report&year=${activeYear}` })
  const goFoodDetail = (id: string) => Taro.navigateTo({ url: `/pages/food/detail?id=${id}` })

  if (trips === null) return <View className="page report" />

  return (
    <View className="page report">
      {years.length === 0 ? (
        <Empty title="还没有年度回忆" desc="写下旅行记录或美食打卡后，就能生成家庭年度报告" />
      ) : (
        <>
          <ScrollView scrollX className="report__years" enhanced showScrollbar={false}>
            {years.map((y) => (
              <View
                key={y}
                className={`report__year ${activeYear === y ? 'report__year--on' : ''}`}
                onClick={() => setYear(y)}
              >
                <Text>{y} 年</Text>
              </View>
            ))}
          </ScrollView>

          <View className="card report__hero">
            <View className="report__hero-top">
              <View>
                <Text className="report__hero-label">
                  {familyInfo?.family ? `${familyInfo.family.name} · 年度报告` : '我的年度报告'}
                </Text>
                <Text className="report__hero-year">{activeYear}</Text>
                <Text className="report__hero-sub">把这一年的旅行、美食和家人的记录装订起来</Text>
              </View>
              <Text className="report__hero-emoji">📖</Text>
            </View>

            <View className="report__stats">
              <View className="report__stat">
                <Text className="report__stat-num">{yearTrips.length}</Text>
                <Text className="report__stat-label">旅行次数</Text>
              </View>
              <View className="report__stat">
                <Text className="report__stat-num">{tripDaysTotal}</Text>
                <Text className="report__stat-label">旅行天数</Text>
              </View>
              <View className="report__stat">
                <Text className="report__stat-num">{cities.size}</Text>
                <Text className="report__stat-label">去过城市</Text>
              </View>
              <View className="report__stat">
                <Text className="report__stat-num">{provinces.size}</Text>
                <Text className="report__stat-label">点亮省份</Text>
              </View>
            </View>
            <View className="report__stats report__stats--second">
              <View className="report__stat">
                <Text className="report__stat-num">{yearFoods.length}</Text>
                <Text className="report__stat-label">打卡店铺</Text>
              </View>
              <View className="report__stat">
                <Text className="report__stat-num">{foodCities.size}</Text>
                <Text className="report__stat-label">美食城市</Text>
              </View>
              <View className="report__stat">
                <Text className="report__stat-num">{dishCount}</Text>
                <Text className="report__stat-label">吃过的菜</Text>
              </View>
              <View className="report__stat">
                <Text className="report__stat-num report__stat-num--money">{moneyText(totalSpend)}</Text>
                <Text className="report__stat-label">年度花费</Text>
              </View>
            </View>
            {photoCount > 0 && <Text className="report__hero-photo">这一年留下了 {photoCount} 张照片</Text>}

            <View className="report__poster-btn" onClick={goPoster}>
              <Text className="report__poster-btn-text">生成长图 · 分享到家庭群</Text>
            </View>
          </View>

          {/* 年度最佳美食 */}
          <View className="card report__section">
            <View className="report__section-head">
              <Text className="report__section-title">年度必吃榜</Text>
              <Text className="report__section-sub">{activeYear} 年</Text>
            </View>
            {fallbackTop.length === 0 ? (
              <Text className="report__empty-tip">这一年还没有美食打卡</Text>
            ) : (
              <View className="report__foods">
                {fallbackTop.map((food, index) => {
                  const musts = mustDishes(food)
                  return (
                    <View className="report__food" key={food._id} onClick={() => goFoodDetail(food._id)}>
                      <Text className="report__food-rank">{index + 1}</Text>
                      <View className="report__food-main">
                        <View className="report__food-top">
                          <Text className="report__food-name">{food.name}</Text>
                          {!!food.rating && <Text className="report__food-rating">★ {food.rating}</Text>}
                        </View>
                        <Text className="report__food-meta">
                          {foodPlaceText(food)}
                          {food.avgPrice ? ` · 人均 ${moneyText(food.avgPrice)}` : ''}
                        </Text>
                        {musts.length > 0 && (
                          <Text className="report__food-dish">必点：{musts.map((d) => d.name).join('、')}</Text>
                        )}
                      </View>
                      <Text className="report__food-arrow">›</Text>
                    </View>
                  )
                })}
              </View>
            )}
          </View>

          {/* 年度足迹 */}
          <View className="card report__section">
            <View className="report__section-head">
              <Text className="report__section-title">这一年的足迹</Text>
            </View>
            {yearTrips.length === 0 && foodCities.size === 0 ? (
              <Text className="report__empty-tip">这一年还没有旅行记录</Text>
            ) : (
              <>
                {provinces.size > 0 && (
                  <View className="report__tag-block">
                    <Text className="report__tag-label">旅行省份</Text>
                    <View className="report__tags">
                      {Array.from(provinces).map((p) => (
                        <Text className="report__tag" key={p}>
                          {p}
                        </Text>
                      ))}
                    </View>
                  </View>
                )}
                {foodCities.size > 0 && (
                  <View className="report__tag-block">
                    <Text className="report__tag-label">美食城市</Text>
                    <View className="report__tags">
                      {Array.from(foodCities).map((c) => (
                        <Text className="report__tag report__tag--food" key={c}>
                          {c}
                        </Text>
                      ))}
                    </View>
                  </View>
                )}
                {yearTrips.length > 0 && (
                  <View className="report__trips">
                    {yearTrips.map((t) => (
                      <View
                        className="report__trip"
                        key={t._id}
                        onClick={() => Taro.navigateTo({ url: `/pages/record/detail?id=${t._id}` })}
                      >
                        <Text className="report__trip-title">{t.title}</Text>
                        <Text className="report__trip-meta">
                          {t.startDate?.replace(/-/g, '.')} · {t.city || t.province || '旅行'}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}
          </View>

          {/* 年度关键词 */}
          {keywords.length > 0 && (
            <View className="card report__section">
              <View className="report__section-head">
                <Text className="report__section-title">年度关键词</Text>
              </View>
              <View className="report__keywords">
                {keywords.map(([tag, count]) => (
                  <View className="report__keyword" key={tag}>
                    <Text className="report__keyword-text">#{tag}</Text>
                    <Text className="report__keyword-count">×{count}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* 家庭成员贡献 */}
          {members.length > 0 && (
            <View className="card report__section">
              <View className="report__section-head">
                <Text className="report__section-title">成员贡献</Text>
                <Text className="report__section-sub">记录 / 补充 / 美食</Text>
              </View>
              <View className="report__members">
                {contributions.map((m) => (
                  <View className="report__member" key={m.openid}>
                    {m.avatarUrl ? (
                      <Image className="report__avatar" src={m.avatarUrl} mode="aspectFill" />
                    ) : (
                      <View className="report__avatar report__avatar--fallback">
                        <Text className="report__avatar-emoji">🦌</Text>
                      </View>
                    )}
                    <View className="report__member-main">
                      <View className="report__member-top">
                        <Text className="report__member-name">
                          {m.nickname}
                          {m.openid === familyInfo?.openid ? '（我）' : ''}
                        </Text>
                        <Text className="report__member-count">{m.total} 条</Text>
                      </View>
                      <View className="progress report__member-bar">
                        <View
                          className="progress__fill"
                          style={{ width: `${Math.round((m.total / maxContribution) * 100)}%` }}
                        />
                      </View>
                      <Text className="report__member-detail">
                        记录 {m.trips} · 补充 {m.entries} · 美食 {m.foods}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}
        </>
      )}
    </View>
  )
}
