import { useRef, useState } from 'react'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { View, Text, Input, ScrollView } from '@tarojs/components'
import { fetchTrip, updateTrip } from '@/services/trip'
import { fetchFoods, syncTripFoodBudget, updateFood } from '@/services/food'
import { fetchUser } from '@/services/user'
import { fetchFamily } from '@/services/family'
import { fetchTripWeather, type WeatherInfo } from '@/services/weather'
import { DEFAULT_PROFILE, type DiaryItem, type FoodEntry, type Trip } from '@/services/types'
import { sync } from '@/utils/sync'
import { addDays, diffDays, formatDot, todayStr, tripDays } from '@/utils/date'
import { moneyText, uid } from '@/utils/format'
import { againLabel, foodPlaceText, isEaten, recommendForTrip } from '@/utils/food'
import Empty from '@/components/Empty'
import './index.less'

interface TodayCache {
  trip: Trip
  foods: FoodEntry[]
  weather: WeatherInfo
  savedAt: number
}

export default function Today() {
  const router = useRouter()
  const tripId = router.params.tripId || ''
  const cacheKey = `today-cache:${tripId}`

  const [trip, setTrip] = useState<Trip | null>(null)
  const [foods, setFoods] = useState<FoodEntry[]>([])
  const [weather, setWeather] = useState<WeatherInfo | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [offline, setOffline] = useState(false)
  const [savedAt, setSavedAt] = useState(0)
  const [activeDay, setActiveDay] = useState(0)
  const [diaryText, setDiaryText] = useState('')
  const initedRef = useRef(false)

  const applyData = (data: TodayCache, isOffline: boolean) => {
    setTrip(data.trip)
    setFoods(data.foods || [])
    setWeather(data.weather || null)
    setOffline(isOffline)
    setSavedAt(data.savedAt || 0)
    setLoaded(true)
    if (!initedRef.current) {
      initedRef.current = true
      const today = todayStr()
      const t = data.trip
      if (t.startDate && today >= t.startDate && (!t.endDate || today <= (t.endDate || t.startDate))) {
        setActiveDay(Math.max(0, diffDays(t.startDate, today)))
      } else if (t.startDate && today > (t.endDate || t.startDate)) {
        const total = Math.max(1, t.itinerary?.length || 0, tripDays(t.startDate, t.endDate))
        setActiveDay(total - 1)
      } else {
        setActiveDay(0)
      }
    }
  }

  const load = () => {
    if (!tripId) {
      setLoaded(true)
      return
    }
    sync(
      async () => {
        const [tripData, foodList] = await Promise.all([fetchTrip(tripId), fetchFoods()])
        if (!tripData) throw new Error('trip not found')
        const weatherData = await fetchTripWeather(
          tripData.city || tripData.province,
          tripData.startDate,
          tripData.endDate,
        )
        const data: TodayCache = { trip: tripData, foods: foodList, weather: weatherData, savedAt: Date.now() }
        try {
          Taro.setStorageSync(cacheKey, data)
        } catch (e) {
          // 缓存写入失败不影响正常展示
        }
        return data
      },
      { loading: false },
    ).then((data) => {
      if (data) {
        applyData(data, false)
        return
      }
      // 无网络/请求失败时回退到上次缓存的行中数据
      try {
        const cached = Taro.getStorageSync(cacheKey) as TodayCache | ''
        if (cached && cached.trip) {
          applyData(cached, true)
          return
        }
      } catch (e) {
        // 缓存读取失败
      }
      setLoaded(true)
    })
  }

  useDidShow(() => {
    load()
  })

  if (!loaded) return <View className="page today" />

  if (!trip) {
    return (
      <View className="page today">
        <Empty title="没有找到这趟旅行" desc="可能已经被删除了，或者被移出了家庭" />
      </View>
    )
  }

  const dayCount = Math.max(
    1,
    trip.itinerary?.length || 0,
    trip.startDate ? tripDays(trip.startDate, trip.endDate) : 1,
  )
  const day = Math.min(activeDay, dayCount - 1)
  const dayDate = trip.startDate ? addDays(trip.startDate, day) : ''
  const dayItems = trip.itinerary?.[day]?.items || []
  const hotel = trip.hotel
  const placeName = trip.city || trip.province || ''

  const weatherDay = weather?.days.find((d) => d.date === dayDate) || weather?.days[0]
  const weatherTips = weather?.source === 'forecast' ? weather.tips : []

  const linkedFoods = foods.filter((f) => f.tripId === trip._id && f.status !== 'eaten')
  const recommendations = recommendForTrip(foods, trip)

  const goPlanDetail = () => Taro.navigateTo({ url: `/pages/plan/detail?id=${trip._id}` })
  const goDestination = () => {
    const query = [
      `province=${encodeURIComponent(trip.province || '')}`,
      `city=${encodeURIComponent(trip.city || '')}`,
      `tripId=${trip._id}`,
      `day=${day}`,
    ].join('&')
    Taro.navigateTo({ url: `/pages/destination/index?${query}` })
  }
  const goFoodDetail = (id: string) => Taro.navigateTo({ url: `/pages/food/detail?id=${id}` })
  const goFoodEdit = () => Taro.navigateTo({ url: '/pages/food/edit?status=wish' })
  const goCheckin = () => Taro.navigateTo({ url: `/pages/checkin/index?tripId=${trip._id}` })
  const goLedgerEdit = () => Taro.navigateTo({ url: `/pages/ledger/edit?tripId=${trip._id}` })
  const goDiary = () => Taro.navigateTo({ url: `/pages/diary/index?tripId=${trip._id}` })

  const openLocation = (latitude?: number, longitude?: number, name?: string, address?: string) => {
    if (!latitude || !longitude) return
    Taro.openLocation({ latitude, longitude, name: name || '', address: address || '', scale: 16 })
  }

  const openHotel = () => {
    if (!hotel) return
    if (hotel.latitude && hotel.longitude) {
      openLocation(hotel.latitude, hotel.longitude, hotel.name, hotel.address)
    } else if (hotel.address) {
      Taro.setClipboardData({ data: `${hotel.name} ${hotel.address}` })
    } else {
      Taro.setClipboardData({ data: hotel.name })
    }
  }

  const markWishEaten = (food: FoodEntry) => {
    const eatenDate = todayStr()
    setFoods((prev) => prev.map((f) => (f._id === food._id ? { ...f, status: 'eaten', eatenDate } : f)))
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
      { loading: false, successText: '已加入这趟想吃清单' },
    )
  }

  const saveDiary = async () => {
    const text = diaryText.trim()
    if (!text) {
      Taro.showToast({ title: '写一句话再保存', icon: 'none' })
      return
    }
    await sync(
      async () => {
        const [profile, info] = await Promise.all([fetchUser(), fetchFamily()])
        const display = profile || DEFAULT_PROFILE
        const item: DiaryItem = {
          id: uid(),
          date: todayStr(),
          text,
          authorOpenid: info.openid,
          authorName: display.nickname,
          authorAvatar: display.avatarUrl || undefined,
          createdAt: Date.now(),
        }
        const nextDiaries = [...(trip.diaries || []), item]
        await updateTrip(trip._id, { diaries: nextDiaries, updatedAt: Date.now() })
        const nextTrip = { ...trip, diaries: nextDiaries }
        setTrip(nextTrip)
        try {
          const cached = Taro.getStorageSync(cacheKey) as TodayCache | ''
          if (cached && cached.trip) {
            Taro.setStorageSync(cacheKey, { ...cached, trip: nextTrip, savedAt: Date.now() })
          }
        } catch (e) {
          // 忽略缓存更新失败
        }
        setDiaryText('')
        return true
      },
      { loading: '保存中', successText: '已记下今日日记' },
    )
  }

  const recentDiary = [...(trip.diaries || [])].filter((d) => d.date === todayStr()).pop()
  const savedText = savedAt
    ? `${new Date(savedAt).getMonth() + 1}/${new Date(savedAt).getDate()} ${new Date(savedAt)
        .getHours()
        .toString()
        .padStart(2, '0')}:${new Date(savedAt).getMinutes().toString().padStart(2, '0')}`
    : ''

  return (
    <View className="page today">
      {offline && (
        <View className="today__offline">
          <Text className="today__offline-text">
            📴 当前为离线缓存 · {savedText ? `更新于 ${savedText}` : '上次同步数据'}
          </Text>
        </View>
      )}

      {/* 顶部：当前天 + 天气 */}
      <View className="card today__hero">
        <View className="today__hero-top" onClick={goPlanDetail}>
          <View className="today__hero-main">
            <Text className="today__hero-title">{trip.title}</Text>
            <Text className="today__hero-sub">
              第 {day + 1} 天 / 共 {dayCount} 天{dayDate ? ` · ${formatDot(dayDate)}` : ''}
              {placeName ? ` · ${placeName}` : ''}
            </Text>
          </View>
          <Text className="today__hero-more">规划 ›</Text>
        </View>

        <View className="today__weather">
          {weatherDay ? (
            <>
              <Text className="today__weather-emoji">{weatherDay.emoji}</Text>
              <View className="today__weather-main">
                <Text className="today__weather-main-text">
                  {weatherDay.text} {weatherDay.tempMin}~{weatherDay.tempMax}°
                  {weatherDay.rainProb > 0 ? ` · 降水 ${weatherDay.rainProb}%` : ''}
                </Text>
                {weatherTips.length > 0 && (
                  <Text className="today__weather-tip">{weatherTips.join(' · ')}</Text>
                )}
              </View>
            </>
          ) : (
            <Text className="today__weather-seasonal">
              {weather?.seasonal || '出发前记得看天气，带好雨具和外套'}
            </Text>
          )}
        </View>
      </View>

      {/* 天数切换 */}
      <View className="today__days">
        <Text
          className={`today__day-arrow ${day === 0 ? 'today__day-arrow--disabled' : ''}`}
          onClick={() => day > 0 && setActiveDay(day - 1)}
        >
          ‹
        </Text>
        <ScrollView scrollX className="today__day-scroll" enhanced showScrollbar={false}>
          {Array.from({ length: dayCount }).map((_, i) => {
            const date = trip.startDate ? addDays(trip.startDate, i) : ''
            const isToday = !!date && date === todayStr()
            return (
              <View
                key={i}
                className={`today__day-chip ${day === i ? 'today__day-chip--on' : ''}`}
                onClick={() => setActiveDay(i)}
              >
                <Text className="today__day-chip-title">
                  第 {i + 1} 天{isToday ? ' · 今天' : ''}
                </Text>
                {!!date && <Text className="today__day-chip-date">{date.slice(5)}</Text>}
              </View>
            )
          })}
        </ScrollView>
        <Text
          className={`today__day-arrow ${day >= dayCount - 1 ? 'today__day-arrow--disabled' : ''}`}
          onClick={() => day < dayCount - 1 && setActiveDay(day + 1)}
        >
          ›
        </Text>
      </View>

      {/* 今日行程 */}
      <View className="card today__section">
        <View className="today__section-head">
          <Text className="today__section-title">今日行程</Text>
          <Text className="today__section-more" onClick={goDestination}>
            找地点 ›
          </Text>
        </View>
        {dayItems.length === 0 ? (
          <Text className="today__empty-tip">这一天还没有安排，可以从目的地攻略里挑几个地点加入行程</Text>
        ) : (
          <View className="today__plan-list">
            {dayItems.map((item) => {
              const located = !!(item.latitude && item.longitude)
              return (
                <View
                  className={`today__plan-item ${located ? 'today__plan-item--link' : ''}`}
                  key={item.id}
                  onClick={() => located && openLocation(item.latitude, item.longitude, item.text, item.address)}
                >
                  <View className="today__plan-dot" />
                  <View className="today__plan-main">
                    <Text className="today__plan-text">
                      {located ? '📍 ' : ''}
                      {item.text}
                    </Text>
                    {!!item.address && <Text className="today__plan-address">{item.address}</Text>}
                  </View>
                  {located && <Text className="today__plan-nav">导航 ›</Text>}
                </View>
              )
            })}
          </View>
        )}
      </View>

      {/* 今日住宿 */}
      {!!hotel && (
        <View className="card today__section today__hotel" onClick={openHotel}>
          <View className="today__hotel-main">
            <Text className="today__section-title">今日住宿</Text>
            <Text className="today__hotel-name">{hotel.name}</Text>
            {!!hotel.address && <Text className="today__hotel-address">{hotel.address}</Text>}
          </View>
          <Text className="today__hotel-action">{hotel.latitude && hotel.longitude ? '导航 ›' : '复制 ›'}</Text>
        </View>
      )}

      {/* 顺路吃 */}
      <View className="card today__section">
        <View className="today__section-head">
          <Text className="today__section-title">顺路吃{placeName ? ` · ${placeName}` : ''}</Text>
          <Text className="today__section-more" onClick={goFoodEdit}>
            ＋ 记想吃
          </Text>
        </View>
        {linkedFoods.length === 0 && recommendations.length === 0 ? (
          <Text className="today__empty-tip">还没有这趟的想吃清单，把想吃的店先加进来</Text>
        ) : (
          <View className="today__food-list">
            {linkedFoods.map((food) => (
              <View className="today__food" key={food._id}>
                <View className="today__food-check" onClick={() => markWishEaten(food)}>
                  <Text className="today__food-check-text">✓</Text>
                </View>
                <View className="today__food-main" onClick={() => goFoodDetail(food._id)}>
                  <Text className="today__food-name">{food.name}</Text>
                  <Text className="today__food-meta">
                    {foodPlaceText(food)}
                    {food.kind ? ` · ${food.kind}` : ''}
                    {food.avgPrice ? ` · 人均 ${moneyText(food.avgPrice)}` : ''}
                  </Text>
                </View>
                <Text className="today__food-action" onClick={() => goFoodDetail(food._id)}>
                  详情 ›
                </Text>
              </View>
            ))}
            {recommendations.slice(0, 5).map((food) => (
              <View className="today__food" key={food._id}>
                <View className="today__food-main" onClick={() => goFoodDetail(food._id)}>
                  <Text className="today__food-name">{food.name}</Text>
                  <Text className="today__food-meta">
                    {isEaten(food)
                      ? `吃过 · ★ ${food.rating || '-'}${againLabel(food.wantAgain) ? ` · ${againLabel(food.wantAgain)}` : ''}`
                      : `想去 · ${food.kind || '美食'}${food.avgPrice ? ` · 人均 ${moneyText(food.avgPrice)}` : ''}`}
                  </Text>
                </View>
                <Text
                  className="today__food-add"
                  onClick={() => (food.tripId ? goFoodDetail(food._id) : addRecommendation(food))}
                >
                  {food.tripId ? '查看' : '＋ 加入'}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* 一句话日记 */}
      <View className="card today__section">
        <View className="today__section-head">
          <Text className="today__section-title">今日一句话日记</Text>
          <Text className="today__section-more" onClick={goDiary}>
            语音 / 全部 ›
          </Text>
        </View>
        {recentDiary && (
          <View className="today__diary-latest">
            <Text className="today__diary-latest-text">
              {recentDiary.authorName ? `${recentDiary.authorName}：` : ''}
              {recentDiary.text || (recentDiary.audio ? '🎙 语音日记' : '')}
            </Text>
          </View>
        )}
        <View className="today__diary-row">
          <Input
            className="today__diary-input"
            value={diaryText}
            maxlength={60}
            placeholder="此刻最想记下的一句话…"
            placeholderClass="today__placeholder"
            onInput={(e) => setDiaryText(e.detail.value)}
            onConfirm={saveDiary}
          />
          <View className="today__diary-save" onClick={saveDiary}>
            <Text className="today__diary-save-text">保存</Text>
          </View>
        </View>
      </View>

      {/* 快捷入口 */}
      <View className="today__actions">
        <View className="today__action" onClick={goCheckin}>
          <Text className="today__action-emoji">📍</Text>
          <Text className="today__action-text">位置打卡</Text>
        </View>
        <View className="today__action" onClick={goLedgerEdit}>
          <Text className="today__action-emoji">💰</Text>
          <Text className="today__action-text">记一笔</Text>
        </View>
        <View className="today__action" onClick={goDestination}>
          <Text className="today__action-emoji">🗺</Text>
          <Text className="today__action-text">目的地攻略</Text>
        </View>
        <View className="today__action" onClick={goDiary}>
          <Text className="today__action-emoji">🎙</Text>
          <Text className="today__action-text">语音日记</Text>
        </View>
      </View>
    </View>
  )
}
