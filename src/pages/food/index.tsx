import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { View, Text, Input, ScrollView } from '@tarojs/components'
import { fetchFoods } from '@/services/food'
import type { FoodEntry } from '@/services/types'
import { sync } from '@/utils/sync'
import {
  FOOD_FILTERS,
  againLabel,
  flavorProfile,
  foodMatchesFilter,
  foodMatchesKeyword,
  foodPlaceText,
  getFoodStats,
  isBadEat,
  isEaten,
  isMustEat,
  mustDishes,
  sortFoods,
  type FoodFilter,
} from '@/utils/food'
import { moneyText } from '@/utils/format'
import Cover from '@/components/Cover'
import Empty from '@/components/Empty'
import Fab from '@/components/Fab'
import Rating from '@/components/Rating'
import './index.less'

export default function Food() {
  const [foods, setFoods] = useState<FoodEntry[] | null>(null)
  const [filter, setFilter] = useState<FoodFilter>('all')
  const [keyword, setKeyword] = useState('')

  const loadFoods = () => sync(async () => setFoods(await fetchFoods()))

  useDidShow(() => {
    Taro.eventCenter.trigger('tabBarSync', 'pages/food/index')
    loadFoods()
  })

  const all = foods || []
  const stats = getFoodStats(all)
  const profile = flavorProfile(all)
  const visible = sortFoods(all).filter((f) => foodMatchesFilter(f, filter) && foodMatchesKeyword(f, keyword))

  const cityCounts = new Map<string, number>()
  all
    .filter(isEaten)
    .forEach((f) => {
      const city = f.city || f.province || ''
      if (city) cityCounts.set(city, (cityCounts.get(city) || 0) + 1)
    })
  const cityList = Array.from(cityCounts.entries()).sort((a, b) => b[1] - a[1])

  const goEdit = () => Taro.navigateTo({ url: '/pages/food/edit' })
  const goDetail = (id: string) => Taro.navigateTo({ url: `/pages/food/detail?id=${id}` })
  const goPoster = () => Taro.navigateTo({ url: '/pages/poster/index?scope=food' })
  const goFootprint = () => Taro.navigateTo({ url: '/pages/footprint/index' })

  const renderCard = (food: FoodEntry) => {
    const eaten = isEaten(food)
    const musts = mustDishes(food)
    const price = Number(food.avgPrice) || 0
    const again = againLabel(food.wantAgain)
    return (
      <View className="card food__card" key={food._id} onClick={() => goDetail(food._id)}>
        <Cover src={food.cover} className="food__cover" emoji="🍜" />
        <View className="food__body">
          <View className="food__top">
            <Text className="food__name">{food.name}</Text>
            {eaten ? (
              <View className="food__rating">
                {!!food.rating && <Rating value={food.rating} />}
                {!!food.rating && <Text className="food__rating-num">{food.rating}</Text>}
              </View>
            ) : (
              <Text className="food__wish-tag">想吃</Text>
            )}
          </View>
          <Text className="food__meta">
            {foodPlaceText(food)} · {food.kind || '美食'}
            {price > 0 ? ` · 人均 ${moneyText(price)}` : ''}
          </Text>
          {musts.length > 0 && (
            <Text className="food__dishes">必点：{musts.map((d) => d.name).join('、')}</Text>
          )}
          <View className="food__tag-row">
            {eaten && isMustEat(food) && <Text className="food__badge food__badge--must">必吃榜</Text>}
            {eaten && isBadEat(food) && <Text className="food__badge food__badge--bad">黑榜</Text>}
            {again && <Text className={`food__badge food__badge--again`}>{again}</Text>}
            {(food.flavors || []).slice(0, 4).map((t) => (
              <Text className="tag" key={t}>
                {t}
              </Text>
            ))}
          </View>
        </View>
      </View>
    )
  }

  return (
    <View className="page page--tab page--with-fab food">
      <View className="search-box food__search">
        <Text className="search-box__icon">🔍</Text>
        <Input
          className="search-box__input"
          value={keyword}
          confirmType="search"
          placeholder="搜索店名、城市、菜品、口味"
          placeholderClass="food__placeholder"
          onInput={(e) => setKeyword(e.detail.value)}
        />
      </View>

      {/* 美食日记总览 */}
      <View className="card food__hero">
        <View className="food__hero-top">
          <View className="food__hero-who">
            <Text className="food__hero-title">我的美食日记</Text>
            <Text className="food__hero-sub">
              {stats.shopCount > 0 ? `已打卡 ${stats.shopCount} 家店，吃过 ${stats.dishCount} 道菜` : '把吃过的、想吃的都记下来'}
            </Text>
          </View>
          <View className="food__poster-btn" onClick={goPoster}>
            <Text className="food__poster-btn-text">分享长图</Text>
          </View>
        </View>

        <View className="food__stats">
          <View className="food__stat">
            <Text className="food__stat-num">{stats.shopCount}</Text>
            <Text className="food__stat-label">吃过店铺</Text>
          </View>
          <View className="food__stat">
            <Text className="food__stat-num">{stats.cityCount}</Text>
            <Text className="food__stat-label">美食城市</Text>
          </View>
          <View className="food__stat">
            <Text className="food__stat-num">{stats.dishCount}</Text>
            <Text className="food__stat-label">吃过的菜</Text>
          </View>
          <View className="food__stat">
            <Text className="food__stat-num">{stats.wishCount}</Text>
            <Text className="food__stat-label">想吃清单</Text>
          </View>
        </View>

        {!!profile.title && (
          <View className="food__profile">
            <View className="food__profile-head">
              <Text className="food__profile-title">口味画像 · {profile.title}</Text>
              <Text className="food__profile-more" onClick={goFootprint}>
                美食足迹 ›
              </Text>
            </View>
            <View className="food__profile-tags">
              {profile.tags.map((t) => (
                <Text className="food__flavor" key={t.name}>
                  {t.name} × {t.count}
                </Text>
              ))}
            </View>
          </View>
        )}

        {cityList.length > 0 && (
          <ScrollView scrollX className="food__cities" enhanced showScrollbar={false}>
            {cityList.map(([city, count]) => (
              <View className="food__city-chip" key={city}>
                <Text className="food__city-name">{city}</Text>
                <Text className="food__city-count">{count} 家</Text>
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      <View className="chip-scroll food__filters">
        {FOOD_FILTERS.map((f) => (
          <View
            key={f.key}
            className={`filter-chip ${filter === f.key ? 'filter-chip--active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            <Text>{f.label}</Text>
          </View>
        ))}
      </View>

      {foods === null ? null : visible.length === 0 ? (
        <Empty
          title={all.length === 0 ? '还没有美食记录' : '没有找到匹配的美食'}
          desc={
            all.length === 0
              ? '吃过的店、想吃的店都可以记进来，慢慢攒成自己的美食地图'
              : '换个关键词或筛选项试试'
          }
          actionText={all.length === 0 ? '记一家店' : undefined}
          onAction={all.length === 0 ? goEdit : undefined}
        />
      ) : (
        <View className="food__list">{visible.map(renderCard)}</View>
      )}

      <Fab text="记美食" raised onClick={goEdit} />
    </View>
  )
}
