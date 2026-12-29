import { useState } from 'react'
import Taro, { useDidShow, useRouter, useShareAppMessage } from '@tarojs/taro'
import { View, Text, Button } from '@tarojs/components'
import { fetchFood, removeFood, syncTripFoodBudget } from '@/services/food'
import { fetchTrips } from '@/services/trip'
import { deleteFiles } from '@/services/media'
import type { FoodDish, FoodEntry, Trip } from '@/services/types'
import { sync } from '@/utils/sync'
import { againLabel, avoidDishes, foodPlaceText, isBadEat, isEaten, isMustEat, mustDishes, normalDishes } from '@/utils/food'
import { moneyText } from '@/utils/format'
import Cover from '@/components/Cover'
import Empty from '@/components/Empty'
import Rating from '@/components/Rating'
import './detail.less'

const VERDICT_GROUPS: { key: 'must' | 'avoid' | 'normal'; title: string; cls: string }[] = [
  { key: 'must', title: '必点', cls: 'must' },
  { key: 'avoid', title: '避雷', cls: 'avoid' },
  { key: 'normal', title: '其它', cls: 'normal' },
]

export default function FoodDetail() {
  const router = useRouter()
  const foodId = router.params.id || ''
  const [food, setFood] = useState<FoodEntry | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [trips, setTrips] = useState<Trip[]>([])

  const load = (id: string) => {
    sync(async () => {
      const data = await fetchFood(id)
      setFood(data)
      setLoaded(true)
    })
    sync(async () => setTrips(await fetchTrips()), { loading: false })
  }

  useDidShow(() => {
    if (foodId) load(foodId)
  })

  useShareAppMessage(() => ({
    title: food ? `${food.name} · 我的美食日记` : '我的美食日记',
    path: `/pages/food/detail?id=${foodId}`,
  }))

  if (!loaded) return <View className="page detail" />

  if (!food) {
    return (
      <View className="page detail">
        <Empty title="没有找到这条美食记录" desc="可能已经被删除了" />
      </View>
    )
  }

  const eaten = isEaten(food)
  const relatedTrip = trips.find((t) => t._id === food.tripId)
  const musts = mustDishes(food)
  const avoids = avoidDishes(food)
  const normals = normalDishes(food)
  const grouped: Record<string, FoodDish[]> = { must: musts, avoid: avoids, normal: normals }
  const again = againLabel(food.wantAgain)

  const goEdit = () => Taro.navigateTo({ url: `/pages/food/edit?id=${food._id}` })
  const goTrip = () => {
    if (!relatedTrip) return
    if (relatedTrip.type === 'visited') {
      Taro.navigateTo({ url: `/pages/record/detail?id=${relatedTrip._id}` })
    } else {
      Taro.navigateTo({ url: `/pages/plan/detail?id=${relatedTrip._id}` })
    }
  }

  const openMap = () => {
    if (!food.latitude || !food.longitude) return
    Taro.openLocation({
      latitude: food.latitude,
      longitude: food.longitude,
      name: food.name,
      address: food.address || '',
    })
  }

  const copySource = () => {
    if (!food.sourceUrl) return
    Taro.setClipboardData({ data: food.sourceUrl })
  }

  const handleDelete = async () => {
    const res = await Taro.showModal({
      title: '删除美食记录',
      content: '删除后无法恢复，确定删除吗？',
      confirmText: '删除',
      confirmColor: '#D9574D',
      cancelText: '取消',
    })
    if (!res.confirm) return
    const ok = await sync(
      async () => {
        await removeFood(food._id)
        if (food.cover) await deleteFiles([food.cover])
        if (food.status === 'eaten' && food.tripId) await syncTripFoodBudget(food.tripId)
        return true
      },
      { loading: '删除中', successText: '已删除' },
    )
    if (ok) Taro.navigateBack()
  }

  return (
    <View className="page detail food-detail">
      {/* 封面与标题 */}
      <View className="card detail__hero">
        <Cover src={food.cover} className="detail__cover" emoji="🍜" />
        {!eaten && (
          <View className="detail__status detail__status--idea">
            <Text className="detail__status-text">想吃清单</Text>
          </View>
        )}
        <View className="detail__summary">
          <Text className="detail__title">{food.name}</Text>
          <View className="detail__meta-row">
            <Text className="detail__meta-item">📍 {foodPlaceText(food)}</Text>
            {!!food.kind && <Text className="detail__meta-item">🍽 {food.kind}</Text>}
            {!!food.eatenDate && eaten && (
              <Text className="detail__meta-item">📅 {food.eatenDate.replace(/-/g, '.')}</Text>
            )}
          </View>
          <View className="food-detail__chips">
            {eaten && !!food.rating && (
              <View className="food-detail__rating">
                <Rating value={food.rating} />
                <Text className="food-detail__rating-num">{food.rating} 分</Text>
              </View>
            )}
            {eaten && isMustEat(food) && <Text className="food-detail__badge food-detail__badge--must">必吃榜</Text>}
            {eaten && isBadEat(food) && <Text className="food-detail__badge food-detail__badge--bad">黑榜</Text>}
            {!!again && <Text className="food-detail__badge food-detail__badge--again">{again}</Text>}
          </View>
          <View className="food-detail__prices">
            {!!food.avgPrice && <Text className="food-detail__price">人均 {moneyText(food.avgPrice)}</Text>}
            {!!food.cost && <Text className="food-detail__price">这顿 {moneyText(food.cost)}</Text>}
          </View>
          {!!(food.flavors || []).length && (
            <View className="tag-row">
              {(food.flavors || []).map((t) => (
                <Text className="tag" key={t}>
                  {t}
                </Text>
              ))}
            </View>
          )}
        </View>
      </View>

      {/* 菜品 */}
      {(musts.length > 0 || avoids.length > 0 || normals.length > 0) && (
        <View className="card detail__section">
          <Text className="detail__section-title">菜品清单</Text>
          {VERDICT_GROUPS.map((group) => {
            const list = grouped[group.key]
            if (!list.length) return null
            return (
              <View className="food-detail__dish-group" key={group.key}>
                <Text className={`food-detail__dish-title food-detail__dish-title--${group.cls}`}>{group.title}</Text>
                <View className="food-detail__dishes">
                  {list.map((dish) => (
                    <View className="food-detail__dish" key={dish.id}>
                      <Text className="food-detail__dish-name">{dish.name}</Text>
                      {!!dish.note && <Text className="food-detail__dish-note">{dish.note}</Text>}
                    </View>
                  ))}
                </View>
              </View>
            )
          })}
        </View>
      )}

      {/* 点菜笔记 */}
      {(food.openHours || food.queueMinutes || food.needReserve || food.address || food.sourceUrl || food.note) && (
        <View className="card detail__section">
          <Text className="detail__section-title">点菜笔记</Text>
          <View className="food-detail__notes">
            {!!food.openHours && (
              <View className="detail__line">
                <Text className="detail__line-label">营业时间</Text>
                <Text className="detail__line-value">{food.openHours}</Text>
              </View>
            )}
            {(!!food.queueMinutes || food.needReserve) && (
              <View className="detail__line">
                <Text className="detail__line-label">排队预约</Text>
                <Text className="detail__line-value">
                  {[food.queueMinutes ? `排队约 ${food.queueMinutes} 分钟` : '', food.needReserve ? '建议提前预约' : '']
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>
            )}
            {!!food.address && (
              <View className="detail__line" onClick={openMap}>
                <Text className="detail__line-label">地址</Text>
                <Text className="detail__line-value">{food.address}</Text>
                {!!food.latitude && <Text className="food-detail__link">地图 ›</Text>}
              </View>
            )}
            {!!food.sourceUrl && (
              <View className="detail__line" onClick={copySource}>
                <Text className="detail__line-label">来源链接</Text>
                <Text className="food-detail__source">{food.sourceUrl}</Text>
                <Text className="food-detail__link">复制</Text>
              </View>
            )}
          </View>
          {!!food.note && <Text className="detail__content">{food.note}</Text>}
        </View>
      )}

      {/* 关联旅行 */}
      {!!relatedTrip && (
        <View className="card detail__section food-detail__trip" onClick={goTrip}>
          <View className="detail__line">
            <Text className="detail__line-label">关联旅行</Text>
            <Text className="detail__line-value">
              {relatedTrip.type === 'visited' ? '记录' : '规划'} · {relatedTrip.title}
            </Text>
            <Text className="food-detail__link">查看 ›</Text>
          </View>
        </View>
      )}

      {/* 操作区 */}
      <View className="detail__actions">
        <View className="detail__action-row">
          <View className="detail__action-btn detail__action-btn--ghost" onClick={goEdit}>
            <Text className="detail__action-text detail__action-text--ghost">编辑</Text>
          </View>
          <Button className="detail__action-btn detail__action-btn--ghost food-detail__share-btn" openType="share">
            <Text className="detail__action-text detail__action-text--ghost">分享</Text>
          </Button>
          <View className="detail__action-btn detail__action-btn--ghost" onClick={handleDelete}>
            <Text className="detail__action-text detail__action-text--danger">删除</Text>
          </View>
        </View>
      </View>
    </View>
  )
}
