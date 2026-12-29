import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { View, Text, Input } from '@tarojs/components'
import { fetchTrips } from '@/services/trip'
import type { Trip } from '@/services/types'
import { sync } from '@/utils/sync'
import { tripCost } from '@/utils/stats'
import { dateRangeText, yearOf } from '@/utils/date'
import { moneyText } from '@/utils/format'
import { matchesKeyword, sortRecords } from '@/utils/trip-view'
import Cover from '@/components/Cover'
import Empty from '@/components/Empty'
import Fab from '@/components/Fab'
import Rating from '@/components/Rating'
import './index.less'

type ViewMode = 'card' | 'timeline'

export default function Record() {
  const [trips, setTrips] = useState<Trip[] | null>(null)
  const [keyword, setKeyword] = useState('')
  const [year, setYear] = useState('all')
  const [tag, setTag] = useState('all')
  const [viewMode, setViewMode] = useState<ViewMode>('card')

  const loadTrips = () => sync(async () => setTrips(await fetchTrips()))

  useDidShow(() => {
    Taro.eventCenter.trigger('tabBarSync', 'pages/record/index')
    loadTrips()
  })

  const allRecords = sortRecords((trips || []).filter((t) => t.type === 'visited'))
  const years = Array.from(new Set(allRecords.map((t) => yearOf(t.startDate)).filter(Boolean)))
  const allTags = Array.from(new Set(allRecords.flatMap((t) => t.tags || [])))

  const visible = allRecords.filter((t) => {
    if (year !== 'all' && yearOf(t.startDate) !== year) return false
    if (tag === 'fav' && !t.favorite) return false
    if (tag !== 'all' && tag !== 'fav' && !(t.tags || []).includes(tag)) return false
    return matchesKeyword(t, keyword)
  })

  const grouped = years
    .map((y) => ({ year: y, items: visible.filter((t) => yearOf(t.startDate) === y) }))
    .filter((g) => g.items.length > 0)
  const undated = visible.filter((t) => !yearOf(t.startDate))

  const goEdit = () => Taro.navigateTo({ url: '/pages/record/edit' })
  const goDetail = (id: string) => Taro.navigateTo({ url: `/pages/record/detail?id=${id}` })

  return (
    <View className="page page--tab page--with-fab record">
      <View className="search-box record__search">
        <Text className="search-box__icon">🔍</Text>
        <Input
          className="search-box__input"
          value={keyword}
          confirmType="search"
          placeholder="搜索标题、城市、标签"
          placeholderClass="record__placeholder"
          onInput={(e) => setKeyword(e.detail.value)}
        />
      </View>

      <View className="record__toolbar">
        <View className="record__years">
          <View className={`record__year ${year === 'all' ? 'record__year--active' : ''}`} onClick={() => setYear('all')}>
            <Text>全部年份</Text>
          </View>
          {years.map((y) => (
            <View
              key={y}
              className={`record__year ${year === y ? 'record__year--active' : ''}`}
              onClick={() => setYear(y)}
            >
              <Text>{y}</Text>
            </View>
          ))}
        </View>
        <View className="record__viewtog">
          <View
            className={`record__viewtog-item ${viewMode === 'card' ? 'record__viewtog-item--active' : ''}`}
            onClick={() => setViewMode('card')}
          >
            <Text>卡片</Text>
          </View>
          <View
            className={`record__viewtog-item ${viewMode === 'timeline' ? 'record__viewtog-item--active' : ''}`}
            onClick={() => setViewMode('timeline')}
          >
            <Text>时间轴</Text>
          </View>
        </View>
      </View>

      <View className="chip-scroll record__tags">
        <View
          className={`record__tag filter-chip ${tag === 'all' ? 'filter-chip--active' : ''}`}
          onClick={() => setTag('all')}
        >
          <Text>全部标签</Text>
        </View>
        {allTags.map((t) => (
          <View
            key={t}
            className={`record__tag filter-chip ${tag === t ? 'filter-chip--active' : ''}`}
            onClick={() => setTag(t)}
          >
            <Text>{t}</Text>
          </View>
        ))}
        <View
          className={`record__tag record__tag--fav filter-chip ${tag === 'fav' ? 'record__tag--fav-active' : ''}`}
          onClick={() => setTag(tag === 'fav' ? 'all' : 'fav')}
        >
          <Text>♡ 收藏</Text>
        </View>
      </View>

      {trips === null ? null : visible.length === 0 ? (
        <Empty
          title={allRecords.length === 0 ? '还没有旅行记录' : '没有找到匹配的记录'}
          desc={allRecords.length === 0 ? '去过的每个地方都值得记下来' : '换个关键词或筛选条件试试'}
          actionText="写记录"
          onAction={goEdit}
        />
      ) : viewMode === 'card' ? (
        <View className="record__list">
          {visible.map((trip) => {
            const photos = (trip.media || []).filter((m) => m.type === 'image').length
            const cost = tripCost(trip)
            return (
              <View className="card record__card" key={trip._id} onClick={() => goDetail(trip._id)}>
                <Cover src={trip.cover} className="record__cover" />
                {photos > 0 && (
                  <View className="record__photo-n">
                    <Text className="record__photo-n-text">📷 {photos}</Text>
                  </View>
                )}
                <View className="record__body">
                  <View className="record__top">
                    <Text className="record__title">{trip.title}</Text>
                  </View>
                  <View className="record__sub">
                    <Text className="record__date">{dateRangeText(trip.startDate, trip.endDate) || '未填日期'}</Text>
                    {!!trip.rating && (
                      <View className="record__rating">
                        <Rating value={trip.rating} />
                        <Text className="record__rating-num">{trip.rating}</Text>
                      </View>
                    )}
                  </View>
                  {(cost > 0 || (trip.tags || []).length > 0) && (
                    <View className="tag-row">
                      {cost > 0 && <Text className="record__cost">花费 {moneyText(cost)}</Text>}
                      {(trip.tags || []).map((t) => (
                        <Text className="tag" key={t}>
                          {t}
                        </Text>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            )
          })}
        </View>
      ) : (
        <View className="record__timeline">
          {grouped.map((group) => (
            <View className="record__tl-group" key={group.year}>
              <View className="record__tl-year-row">
                <View className="record__tl-year-dot" />
                <Text className="record__tl-year">{group.year}</Text>
                <Text className="record__tl-year-count">{group.items.length} 次旅行</Text>
              </View>
              {group.items.map((trip) => {
                const cost = tripCost(trip)
                const photos = (trip.media || []).filter((m) => m.type === 'image').length
                return (
                  <View className="record__tl-entry" key={trip._id} onClick={() => goDetail(trip._id)}>
                    <View className="record__tl-dot" />
                    <View className="record__tl-card">
                      <Cover src={trip.cover} className="record__tl-cover" />
                      <View className="record__tl-main">
                        <Text className="record__tl-title">{trip.title}</Text>
                        <Text className="record__tl-meta">
                          {dateRangeText(trip.startDate, trip.endDate)}
                          {trip.city ? ` · ${trip.city}` : ''}
                        </Text>
                        <View className="record__tl-chips">
                          {!!trip.rating && <Text className="record__tl-rating">★ {trip.rating}</Text>}
                          {cost > 0 && <Text className="record__tl-cost">{moneyText(cost)}</Text>}
                          {photos > 0 && <Text className="record__tl-photo">📷 {photos}</Text>}
                        </View>
                      </View>
                    </View>
                  </View>
                )
              })}
            </View>
          ))}
          {undated.length > 0 && (
            <View className="record__tl-group">
              <View className="record__tl-year-row">
                <View className="record__tl-year-dot" />
                <Text className="record__tl-year">未填日期</Text>
              </View>
              {undated.map((trip) => (
                <View className="record__tl-entry" key={trip._id} onClick={() => goDetail(trip._id)}>
                  <View className="record__tl-dot" />
                  <View className="record__tl-card">
                    <Cover src={trip.cover} className="record__tl-cover" />
                    <View className="record__tl-main">
                      <Text className="record__tl-title">{trip.title}</Text>
                      <Text className="record__tl-meta">{trip.city || '未填目的地'}</Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      )}

      <Fab text="写记录" icon="✎" raised onClick={goEdit} />
    </View>
  )
}
