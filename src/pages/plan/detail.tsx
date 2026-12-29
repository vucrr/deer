import { useState } from 'react'
import Taro, { useDidShow, useRouter, useShareAppMessage } from '@tarojs/taro'
import { View, Text, Image } from '@tarojs/components'
import { fetchTrip, removeTrip, updateTrip } from '@/services/trip'
import { fetchFoods, syncTripFoodBudget, updateFood } from '@/services/food'
import { deleteFiles } from '@/services/media'
import { fetchTripWeather, type WeatherInfo } from '@/services/weather'
import type { FoodEntry, ItineraryItem, Trip } from '@/services/types'
import { sync } from '@/utils/sync'
import { MEMORY_MESSAGE_TEMPLATE_ID } from '@/config'
import { budgetTotals } from '@/utils/stats'
import { addDays, formatDot, formatMonth, isOngoingTrip, todayStr } from '@/utils/date'
import { moneyText } from '@/utils/format'
import { planCountdown, planDateText, planStatusText } from '@/utils/trip-view'
import { againLabel, foodPlaceText, isEaten, recommendForTrip } from '@/utils/food'
import { seasonalTip } from '@/utils/destinations'
import { ledgerTotal } from '@/utils/ledger'
import Cover from '@/components/Cover'
import Empty from '@/components/Empty'
import './detail.less'

export default function PlanDetail() {
  const router = useRouter()
  const tripId = router.params.id || ''
  const [trip, setTrip] = useState<Trip | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [foods, setFoods] = useState<FoodEntry[]>([])
  const [weather, setWeather] = useState<WeatherInfo | null>(null)

  const loadFoods = () => {
    sync(async () => setFoods(await fetchFoods()), { loading: false })
  }

  const loadWeather = (data: Trip) => {
    const place = data.city || data.province
    if (!place && !data.startDate) return
    sync(async () => setWeather(await fetchTripWeather(place, data.startDate, data.endDate)), { loading: false })
  }

  const loadTrip = (id: string) => {
    sync(async () => {
      const data = await fetchTrip(id)
      if (data && data.type === 'visited') {
        // 已归档成记录的规划，直接看记录详情
        Taro.redirectTo({ url: `/pages/record/detail?id=${id}` })
        return null
      }
      setTrip(data)
      setLoaded(true)
      return data
    }).then((data) => {
      if (!data) return
      loadFoods()
      loadWeather(data)
    })
  }

  useDidShow(() => {
    if (tripId) loadTrip(tripId)
  })

  useShareAppMessage(() => ({
    title: trip ? `${trip.title} · 我的旅行规划` : '旅行规划',
    path: `/pages/plan/detail?id=${tripId}`,
  }))

  if (!loaded) return <View className="page detail" />

  if (!trip) {
    return (
      <View className="page detail">
        <Empty title="没有找到这条规划" desc="可能已经被删除了" />
      </View>
    )
  }

  const status = planStatusText(trip)
  const countdown = planCountdown(trip)
  const ongoing = isOngoingTrip(trip.startDate, trip.endDate)
  const totals = budgetTotals(trip.budget)
  const budgetPct = totals.planned > 0 ? Math.min(100, Math.round((totals.actual / totals.planned) * 100)) : 0
  const checklist = trip.checklist || []
  const done = checklist.filter((it) => it.done).length
  const checklistPct = checklist.length ? Math.round((done / checklist.length) * 100) : 0
  const itinerary = trip.itinerary || []
  const isIdea = trip.type === 'idea'
  const placeName = trip.city || trip.province || ''

  // 美食相关：挂在这趟规划下的想吃清单 + 同城顺路推荐
  const linkedFoods = foods.filter((f) => f.tripId === trip._id)
  const wishFoods = linkedFoods.filter((f) => !isEaten(f))
  const recommendations = recommendForTrip(foods, trip)

  const expenses = trip.expenses || []
  const checkins = [...(trip.checkins || [])].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))

  const toggleCheck = (itemId: string) => {
    const next = checklist.map((it) => (it.id === itemId ? { ...it, done: !it.done } : it))
    setTrip({ ...trip, checklist: next })
    sync(() => updateTrip(trip._id, { checklist: next, updatedAt: Date.now() }), { loading: false })
  }

  const markWishEaten = (food: FoodEntry) => {
    const eatenDate = todayStr()
    setFoods((prev) =>
      prev.map((f) => (f._id === food._id ? { ...f, status: 'eaten', eatenDate } : f)),
    )
    sync(
      async () => {
        await updateFood(food._id, { status: 'eaten', eatenDate, updatedAt: Date.now() })
        await syncTripFoodBudget(trip._id)
        const updated = await fetchTrip(trip._id)
        if (updated) setTrip(updated)
        return true
      },
      { loading: false, successText: '已标记吃过' },
    )
  }

  const addRecommendation = (food: FoodEntry) => {
    setFoods((prev) => prev.map((f) => (f._id === food._id ? { ...f, tripId: trip._id } : f)))
    sync(
      async () => {
        await updateFood(food._id, { tripId: trip._id, updatedAt: Date.now() })
        return true
      },
      { loading: false, successText: '已加入想吃清单' },
    )
  }

  const openItineraryLocation = (item: ItineraryItem) => {
    if (!item.latitude || !item.longitude) return
    Taro.openLocation({
      latitude: item.latitude,
      longitude: item.longitude,
      name: item.text,
      address: item.address || '',
      scale: 16,
    })
  }

  const goEdit = () => Taro.navigateTo({ url: `/pages/plan/edit?id=${trip._id}` })

  const goDestinationGuide = () => {
    const query = [
      `province=${encodeURIComponent(trip.province || '')}`,
      `city=${encodeURIComponent(trip.city || '')}`,
      `tripId=${trip._id}`,
    ].join('&')
    Taro.navigateTo({ url: `/pages/destination/index?${query}` })
  }

  const goAddWish = () => {
    const query = [
      'status=wish',
      `tripId=${trip._id}`,
      `province=${encodeURIComponent(trip.province || '')}`,
      `city=${encodeURIComponent(trip.city || '')}`,
    ].join('&')
    Taro.navigateTo({ url: `/pages/food/edit?${query}` })
  }

  const goFoodDetail = (id: string) => Taro.navigateTo({ url: `/pages/food/detail?id=${id}` })

  const goLedger = () => Taro.navigateTo({ url: `/pages/ledger/index?tripId=${trip._id}` })
  const goCheckin = () => Taro.navigateTo({ url: `/pages/checkin/index?tripId=${trip._id}` })
  const goToday = () => Taro.navigateTo({ url: `/pages/today/index?tripId=${trip._id}` })

  const hotel = trip.hotel && trip.hotel.name ? trip.hotel : null
  const openHotel = () => {
    if (!hotel) return
    if (hotel.latitude && hotel.longitude) {
      Taro.openLocation({
        latitude: hotel.latitude,
        longitude: hotel.longitude,
        name: hotel.name,
        address: hotel.address || '',
        scale: 16,
      })
    }
  }

  const subscribeDeparture = () => {
    if (!trip.startDate) {
      Taro.showToast({ title: '先填写出发日期', icon: 'none' })
      return
    }
    const today = todayStr()
    if (trip.startDate <= today) {
      Taro.showToast({ title: '出发日期已到，不用再设提醒啦', icon: 'none' })
      return
    }
    if (!MEMORY_MESSAGE_TEMPLATE_ID) {
      Taro.showToast({ title: '订阅消息模板待配置', icon: 'none' })
      return
    }
    const sendDate = addDays(trip.startDate, -1)
    const title = `出发提醒 · ${trip.title}`
    const content = checklist.length
      ? `行前清单 ${done}/${checklist.length} 已准备`
      : '明天出发，行前准备做好了吗'
    sync(
      async () => {
        const res = await Taro.requestSubscribeMessage({
          tmplIds: [MEMORY_MESSAGE_TEMPLATE_ID],
        } as unknown as Parameters<typeof Taro.requestSubscribeMessage>[0])
        if (res[MEMORY_MESSAGE_TEMPLATE_ID] !== 'accept') return false
        const result = await Taro.cloud.callFunction({
          name: 'memoryPush',
          data: {
            action: 'subscribe',
            type: 'departure',
            sendDate,
            title,
            startDate: trip.startDate,
            destination: placeName || '目的地',
            content,
            page: `/pages/plan/detail?id=${trip._id}`,
          },
        })
        if (!(result.result as any)?.ok) throw new Error('subscribe task failed')
        return true
      },
      { loading: '保存提醒中' },
    ).then((accepted) => {
      if (accepted) Taro.showToast({ title: '已开启，出发前一天提醒你', icon: 'none' })
    })
  }

  const handleDelete = async () => {
    const res = await Taro.showModal({
      title: '删除规划',
      content: '删除后无法恢复，确定删除吗？',
      confirmText: '删除',
      confirmColor: '#D9574D',
      cancelText: '取消',
    })
    if (!res.confirm) return
    const ok = await sync(
      async () => {
        await removeTrip(trip._id)
        const files = [...(trip.cover ? [trip.cover] : []), ...(trip.media || []).map((m) => m.fileID)]
        if (files.length) await deleteFiles(files)
        return true
      },
      { loading: '删除中', successText: '已删除' },
    )
    if (ok) Taro.navigateBack()
  }

  const goFinish = () => Taro.navigateTo({ url: `/pages/record/edit?fromPlan=${trip._id}` })

  const weatherTips = weather?.source === 'forecast' ? weather.tips : []

  return (
    <View className="page detail">
      {/* 封面与标题 */}
      <View className="card detail__hero">
        <Cover src={trip.cover} className="detail__cover" />
        <View className={`detail__status ${isIdea ? 'detail__status--idea' : ''}`}>
          <Text className="detail__status-text">{status}</Text>
        </View>
        {!!countdown && countdown !== '进行中' && (
          <View className="detail__badge">
            <Text className="detail__badge-text">{countdown}</Text>
          </View>
        )}
        <View className="detail__summary">
          <Text className="detail__title">{trip.title}</Text>
          <View className="detail__meta-row">
            {(trip.province || trip.city) && (
              <Text className="detail__meta-item">
                📍 {trip.province === trip.city ? trip.province : `${trip.province || ''} ${trip.city || ''}`}
              </Text>
            )}
            <Text className="detail__meta-item">📅 {planDateText(trip)}</Text>
          </View>
          {!!(trip.tags || []).length && (
            <View className="tag-row">
              {(trip.tags || []).map((t) => (
                <Text className="tag" key={t}>
                  {t}
                </Text>
              ))}
            </View>
          )}
        </View>
      </View>

      {/* 倒计时 / 进行中 */}
      {(ongoing || countdown) && (
        <View className="card detail__countdown">
          <View className="detail__countdown-left">
            <Text className="detail__countdown-label">{ongoing ? '正在旅行中' : '距离出发'}</Text>
            <Text className="detail__countdown-num">
              {ongoing ? '玩得开心' : countdown.replace('还有 ', '').replace(' 天', ' 天')}
            </Text>
            {!ongoing && !!trip.startDate && (
              <Text className="plan-detail__remind" onClick={subscribeDeparture}>
                🔔 开启出发前一天提醒
              </Text>
            )}
          </View>
          <Text className="detail__countdown-emoji">{ongoing ? '🎒' : '⏳'}</Text>
        </View>
      )}

      {/* 天气与季节提醒 */}
      {(placeName || trip.startDate) && (
        <View className="card detail__section plan-detail__weather">
          <View className="detail__section-head">
            <Text className="detail__section-title">天气与提醒</Text>
            <Text className="detail__section-extra">{placeName || '目的地'}</Text>
          </View>
          {weather?.source === 'forecast' && weather.days.length > 0 ? (
            <View className="plan-detail__weather-days">
              {weather.days.slice(0, 7).map((d) => (
                <View className="plan-detail__weather-day" key={d.date}>
                  <Text className="plan-detail__weather-date">{d.date.slice(5)}</Text>
                  <Text className="plan-detail__weather-emoji">{d.emoji}</Text>
                  <Text className="plan-detail__weather-text">{d.text}</Text>
                  <Text className="plan-detail__weather-temp">
                    {d.tempMin}~{d.tempMax}°
                  </Text>
                  {d.rainProb > 0 && <Text className="plan-detail__weather-rain">💧{d.rainProb}%</Text>}
                </View>
              ))}
            </View>
          ) : (
            <Text className="plan-detail__seasonal">
              {weather?.seasonal || seasonalTip(trip.city || trip.province, trip.startDate || trip.planMonth)}
            </Text>
          )}
          {weatherTips.length > 0 && (
            <View className="plan-detail__weather-tips">
              {weatherTips.map((tip) => (
                <Text className="plan-detail__weather-tip" key={tip}>
                  · {tip}
                </Text>
              ))}
            </View>
          )}
          {weather?.source === 'forecast' && (
            <Text className="plan-detail__weather-source">天气数据来自 Open-Meteo，出发前请再确认</Text>
          )}
        </View>
      )}

      {/* 目的地攻略入口 */}
      {!!placeName && (
        <View className="card detail__section plan-detail__guide" onClick={goDestinationGuide}>
          <View className="plan-detail__guide-main">
            <Text className="plan-detail__guide-title">🗺 {placeName} 目的地攻略</Text>
            <Text className="plan-detail__guide-sub">精选 POI、当季提示和本地美食，可一键加入行程</Text>
          </View>
          <Text className="plan-detail__link">查看 ›</Text>
        </View>
      )}

      {/* 预算 */}
      {(totals.planned > 0 || totals.actual > 0) && (
        <View className="card detail__section">
          <View className="detail__section-head">
            <Text className="detail__section-title">预算拆分</Text>
            <Text className="detail__section-extra">
              已花 <Text className="detail__strong">{moneyText(totals.actual)}</Text>
              {totals.planned > 0 ? ` / ${moneyText(totals.planned)}` : ''}
            </Text>
          </View>
          {totals.planned > 0 && (
            <View className="progress detail__bar">
              <View className="progress__fill" style={{ width: `${budgetPct}%` }} />
            </View>
          )}
          <View className="detail__budget-list">
            {(trip.budget?.items || []).map((item) => (
              <View className="detail__budget-row" key={item.category}>
                <Text className="detail__budget-cat">{item.category}</Text>
                <Text className="detail__budget-num">
                  {item.actual ? moneyText(item.actual) : '—'}
                  {item.planned ? <Text className="detail__budget-plan"> / {moneyText(item.planned)}</Text> : null}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* 旅行记账入口 */}
      <View className="card detail__section plan-detail__row-card" onClick={goLedger}>
        <View className="detail__line">
          <Text className="detail__line-label">旅行记账</Text>
          <Text className="detail__line-value">
            {expenses.length > 0
              ? `已记 ${expenses.length} 笔 · ${moneyText(ledgerTotal(expenses))}`
              : '还没有记账，记一笔流水'}
          </Text>
          <Text className="plan-detail__link">明细 ›</Text>
        </View>
      </View>

      {/* 想吃清单 */}
      <View className="card detail__section">
        <View className="detail__section-head">
          <Text className="detail__section-title">想吃清单{wishFoods.length > 0 ? ` · ${wishFoods.length}` : ''}</Text>
          <Text className="plan-detail__link" onClick={goAddWish}>
            ＋ 添加想吃
          </Text>
        </View>
        {wishFoods.length === 0 ? (
          <Text className="plan-detail__empty-tip">
            {placeName ? `把${placeName}想吃的店先记下来，到了当地不纠结` : '把想吃的店先记下来，到了当地不纠结'}
          </Text>
        ) : (
          <View className="plan-detail__foods">
            {wishFoods.map((food) => (
              <View className="plan-detail__food" key={food._id}>
                <View
                  className="detail__check-box"
                  onClick={(e) => {
                    e.stopPropagation()
                    markWishEaten(food)
                  }}
                />
                <View className="plan-detail__food-main" onClick={() => goFoodDetail(food._id)}>
                  <Text className="plan-detail__food-name">{food.name}</Text>
                  <Text className="plan-detail__food-meta">
                    {foodPlaceText(food)}
                    {food.kind ? ` · ${food.kind}` : ''}
                    {food.avgPrice ? ` · 人均 ${moneyText(food.avgPrice)}` : ''}
                  </Text>
                </View>
                <Text className="plan-detail__food-action" onClick={() => goFoodDetail(food._id)}>
                  详情 ›
                </Text>
              </View>
            ))}
            <Text className="plan-detail__food-tip">点左侧圆圈可标记「已吃」，会同步进美食日记</Text>
          </View>
        )}

        {recommendations.length > 0 && (
          <View className="plan-detail__recommend">
            <Text className="plan-detail__recommend-title">顺路推荐 · {placeName}同城</Text>
            {recommendations.map((food) => (
              <View className="plan-detail__food" key={food._id}>
                <View className="plan-detail__food-main" onClick={() => goFoodDetail(food._id)}>
                  <Text className="plan-detail__food-name">{food.name}</Text>
                  <Text className="plan-detail__food-meta">
                    {isEaten(food)
                      ? `吃过 · ★ ${food.rating || '-'}${againLabel(food.wantAgain) ? ` · ${againLabel(food.wantAgain)}` : ''}`
                      : `想去 · ${food.kind || '美食'}${food.avgPrice ? ` · 人均 ${moneyText(food.avgPrice)}` : ''}`}
                  </Text>
                </View>
                <Text
                  className="plan-detail__food-add"
                  onClick={() => {
                    if (food.tripId) goFoodDetail(food._id)
                    else addRecommendation(food)
                  }}
                >
                  {food.tripId ? '查看' : '＋ 加入'}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* 行前清单 */}
      {checklist.length > 0 && (
        <View className="card detail__section">
          <View className="detail__section-head">
            <Text className="detail__section-title">行前清单</Text>
            <Text className="detail__section-extra">
              <Text className="detail__strong">{done}</Text> / {checklist.length}
            </Text>
          </View>
          <View className="progress detail__bar">
            <View className="progress__fill" style={{ width: `${checklistPct}%` }} />
          </View>
          <View className="detail__check-list">
            {checklist.map((item) => (
              <View className="detail__check-item" key={item.id} onClick={() => toggleCheck(item.id)}>
                <View className={`detail__check-box ${item.done ? 'detail__check-box--done' : ''}`}>
                  {item.done && <Text className="detail__check-icon">✓</Text>}
                </View>
                <Text className={`detail__check-text ${item.done ? 'detail__check-text--done' : ''}`}>{item.text}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* 每日行程 */}
      {itinerary.length > 0 && (
        <View className="card detail__section">
          <View className="detail__section-head">
            <Text className="detail__section-title">每日行程</Text>
            <Text className="plan-detail__link" onClick={goDestinationGuide}>
              找地点 ›
            </Text>
          </View>
          <View className="detail__itinerary">
            {itinerary.map((day, index) => {
              const date = trip.startDate ? addDays(trip.startDate, index) : undefined
              return (
                <View className="detail__day" key={index}>
                  <View className="detail__day-head">
                    <Text className="detail__day-title">第 {index + 1} 天</Text>
                    {date && <Text className="detail__day-date">{formatDot(date)}</Text>}
                  </View>
                  {day.items.length === 0 ? (
                    <Text className="detail__day-empty">暂无安排</Text>
                  ) : (
                    day.items.map((item) => (
                      <View
                        className={`detail__day-item ${item.latitude ? 'plan-detail__day-item--link' : ''}`}
                        key={item.id}
                        onClick={() => openItineraryLocation(item)}
                      >
                        <View className="detail__day-dot" />
                        <View className="plan-detail__day-main">
                          <Text className="detail__day-text">
                            {item.latitude ? '📍 ' : ''}
                            {item.text}
                          </Text>
                          {!!item.address && <Text className="plan-detail__day-address">{item.address}</Text>}
                        </View>
                        {!!item.latitude && <Text className="plan-detail__link">地图 ›</Text>}
                      </View>
                    ))
                  )}
                </View>
              )
            })}
          </View>
        </View>
      )}

      {/* 位置打卡 */}
      <View className="card detail__section">
        <View className="detail__section-head">
          <Text className="detail__section-title">位置打卡{checkins.length > 0 ? ` · ${checkins.length}` : ''}</Text>
          <Text className="plan-detail__link" onClick={goCheckin}>
            {checkins.length > 0 ? '全部打卡 ›' : '＋ 去打卡'}
          </Text>
        </View>
        {checkins.length === 0 ? (
          <Text className="plan-detail__empty-tip">到了地方打个卡，地图上会留下足迹</Text>
        ) : (
          <View className="plan-detail__checkins">
            {checkins.slice(0, 3).map((c) => (
              <View className="plan-detail__checkin" key={c.id} onClick={goCheckin}>
                {c.photo ? (
                  <Image className="plan-detail__checkin-photo" src={c.photo} mode="aspectFill" />
                ) : (
                  <View className="plan-detail__checkin-icon">
                    <Text className="plan-detail__checkin-emoji">📍</Text>
                  </View>
                )}
                <View className="plan-detail__checkin-main">
                  <Text className="plan-detail__checkin-name">{c.name}</Text>
                  {!!c.address && <Text className="plan-detail__checkin-address">{c.address}</Text>}
                  {!!c.note && <Text className="plan-detail__checkin-note">{c.note}</Text>}
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* 备注 / 同行人 / 住宿 */}
      {(trip.note || (trip.companions || []).length > 0 || hotel) && (
        <View className="card detail__section">
          {hotel && (
            <View className="detail__line" onClick={openHotel}>
              <Text className="detail__line-label">住宿</Text>
              <Text className="detail__line-value">
                {hotel.name}
                {hotel.address ? ` · ${hotel.address}` : ''}
              </Text>
              {!!(hotel.latitude && hotel.longitude) && <Text className="plan-detail__link">地图 ›</Text>}
            </View>
          )}
          {(trip.companions || []).length > 0 && (
            <View className="detail__line">
              <Text className="detail__line-label">同行人</Text>
              <Text className="detail__line-value">{(trip.companions || []).join('、')}</Text>
            </View>
          )}
          {!!trip.note && (
            <View className="detail__note-wrap">
              <Text className="detail__line-label">备注</Text>
              <Text className="detail__note">{trip.note}</Text>
            </View>
          )}
        </View>
      )}

      {!!trip.planMonth && isIdea && (
        <View className="detail__hint">
          <Text className="detail__hint-text">计划月份：{formatMonth(trip.planMonth)}</Text>
        </View>
      )}

      {/* 操作区 */}
      <View className="detail__actions">
        <View className="detail__action-btn detail__action-btn--primary" onClick={goFinish}>
          <Text className="detail__action-text">旅行结束，写记录</Text>
        </View>
        {!!trip.startDate && !isIdea && (
          <View className="detail__action-row">
            <View className="detail__action-btn detail__action-btn--ghost" onClick={goToday}>
              <Text className="detail__action-text detail__action-text--ghost">📅 打开今日模式</Text>
            </View>
          </View>
        )}
        <View className="detail__action-row">
          <View className="detail__action-btn detail__action-btn--ghost" onClick={goEdit}>
            <Text className="detail__action-text detail__action-text--ghost">编辑规划</Text>
          </View>
          <View className="detail__action-btn detail__action-btn--ghost" onClick={handleDelete}>
            <Text className="detail__action-text detail__action-text--danger">删除</Text>
          </View>
        </View>
      </View>
    </View>
  )
}
