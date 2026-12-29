import { useState } from 'react'
import Taro, { useDidShow, useRouter, useShareAppMessage } from '@tarojs/taro'
import { View, Text, Image, Video, Button } from '@tarojs/components'
import { fetchTrip, removeTrip, updateTrip } from '@/services/trip'
import { fetchFoods } from '@/services/food'
import { fetchFamily } from '@/services/family'
import { deleteFiles } from '@/services/media'
import { MEMORY_MESSAGE_TEMPLATE_ID } from '@/config'
import type { DiaryItem, FoodEntry, Trip, TripContribution } from '@/services/types'
import { sync } from '@/utils/sync'
import { budgetTotals, tripCost } from '@/utils/stats'
import { addDays, dateRangeText, formatDot, todayStr } from '@/utils/date'
import { moneyText } from '@/utils/format'
import { foodPlaceText, isEaten, mustDishes } from '@/utils/food'
import { ledgerTotal } from '@/utils/ledger'
import Cover from '@/components/Cover'
import Empty from '@/components/Empty'
import Rating from '@/components/Rating'
import './detail.less'

function timeText(ts?: number): string {
  if (!ts) return ''
  const d = new Date(ts)
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
  return `${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function RecordDetail() {
  const router = useRouter()
  const tripId = router.params.id || ''
  const [trip, setTrip] = useState<Trip | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [foods, setFoods] = useState<FoodEntry[]>([])
  const [openid, setOpenid] = useState('')

  const loadFoods = () => {
    sync(
      async () => {
        const [foodList, family] = await Promise.all([fetchFoods(), fetchFamily()])
        setFoods(foodList)
        setOpenid(family.openid)
      },
      { loading: false },
    )
  }

  const loadTrip = (id: string) => {
    sync(async () => {
      const data = await fetchTrip(id)
      setTrip(data)
      setLoaded(true)
      return data
    }).then((data) => {
      if (data) loadFoods()
    })
  }

  useDidShow(() => {
    if (tripId) loadTrip(tripId)
  })

  useShareAppMessage(() => ({
    title: trip ? `${trip.title} · 旅行记录` : '旅行记录',
    path: `/pages/record/detail?id=${tripId}`,
  }))

  if (!loaded) return <View className="page detail" />

  if (!trip) {
    return (
      <View className="page detail">
        <Empty title="没有找到这条记录" desc="可能已经被删除了" />
      </View>
    )
  }

  const images = (trip.media || []).filter((m) => m.type === 'image')
  const videos = (trip.media || []).filter((m) => m.type === 'video')
  const cost = tripCost(trip)
  const budgetItems = (trip.budget?.items || []).filter((it) => (it.actual || 0) > 0 || (it.planned || 0) > 0)
  const totals = budgetTotals(trip.budget)
  const linkedFoods = foods.filter((f) => f.tripId === trip._id && isEaten(f))
  const expenses = trip.expenses || []
  const checkins = [...(trip.checkins || [])].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  const entries = trip.entries || []
  const diaries = [...(trip.diaries || [])].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  const entryDays = Array.from(new Set(entries.map((e) => e.day).filter((d): d is number => !!d))).sort(
    (a, b) => a - b,
  )
  const looseEntries = entries.filter((e) => !e.day)
  const entryGroups: { day?: number; items: TripContribution[] }[] = [
    ...entryDays.map((day) => ({ day, items: entries.filter((e) => e.day === day) })),
    ...(looseEntries.length ? [{ day: undefined, items: looseEntries }] : []),
  ]

  const goLedger = () => Taro.navigateTo({ url: `/pages/ledger/index?tripId=${trip._id}` })
  const goCheckin = () => Taro.navigateTo({ url: `/pages/checkin/index?tripId=${trip._id}` })
  const goEntryEdit = (day?: number) =>
    Taro.navigateTo({ url: `/pages/entry/edit?tripId=${trip._id}${day ? `&day=${day}` : ''}` })
  const goDiary = () => Taro.navigateTo({ url: `/pages/diary/index?tripId=${trip._id}` })

  const removeEntry = async (entry: TripContribution) => {
    const res = await Taro.showModal({
      title: '删除这条补充',
      content: '删除后无法恢复，确定删除吗？',
      confirmText: '删除',
      confirmColor: '#D9574D',
      cancelText: '取消',
    })
    if (!res.confirm) return
    const next = entries.filter((e) => e.id !== entry.id)
    const ok = await sync(
      async () => {
        await updateTrip(trip._id, { entries: next, updatedAt: Date.now() })
        const files = (entry.media || []).map((m) => m.fileID).filter(Boolean)
        if (files.length) await deleteFiles(files)
        setTrip({ ...trip, entries: next })
        return true
      },
      { loading: '删除中', successText: '已删除' },
    )
    return ok
  }

  const previewEntryImage = (entry: TripContribution, fileID: string) => {
    const urls = (entry.media || []).filter((m) => m.type === 'image').map((m) => m.fileID)
    Taro.previewImage({ urls, current: fileID })
  }

  const subscribeReturn = () => {
    const base = trip.endDate || trip.startDate || todayStr()
    const sendDate = addDays(base, 7)
    if (sendDate <= todayStr()) {
      Taro.showToast({ title: '这趟旅行已经过去一周以上啦', icon: 'none' })
      return
    }
    if (!MEMORY_MESSAGE_TEMPLATE_ID) {
      Taro.showToast({ title: '订阅消息模板待配置', icon: 'none' })
      return
    }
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
            type: 'memory',
            sendDate,
            title: `旅行回忆 · ${trip.title}`,
            startDate: trip.startDate || base,
            destination: trip.city || trip.province || '旅行回忆',
            content: '旅行结束一周了，来看看这趟回忆',
            page: `/pages/record/detail?id=${trip._id}`,
          },
        })
        if (!(result.result as any)?.ok) throw new Error('subscribe task failed')
        return true
      },
      { loading: '保存提醒中' },
    ).then((accepted) => {
      if (accepted) Taro.showToast({ title: '已开启，一周后提醒你来看这趟回忆', icon: 'none' })
    })
  }
  const goAddFood = () => {
    const query = [
      'status=eaten',
      `tripId=${trip._id}`,
      `province=${encodeURIComponent(trip.province || '')}`,
      `city=${encodeURIComponent(trip.city || '')}`,
    ].join('&')
    Taro.navigateTo({ url: `/pages/food/edit?${query}` })
  }
  const goPoster = () => Taro.navigateTo({ url: `/pages/poster/index?tripId=${trip._id}` })
  const goFoodDetail = (id: string) => Taro.navigateTo({ url: `/pages/food/detail?id=${id}` })

  const toggleFavorite = () => {
    const next = !trip.favorite
    setTrip({ ...trip, favorite: next })
    sync(() => updateTrip(trip._id, { favorite: next, updatedAt: Date.now() }), {
      loading: false,
      successText: next ? '已收藏' : undefined,
    })
  }

  const previewImage = (fileID: string) => {
    Taro.previewImage({ urls: images.map((m) => m.fileID), current: fileID })
  }

  const goEdit = () => Taro.navigateTo({ url: `/pages/record/edit?id=${trip._id}` })

  const handleDelete = async () => {
    const res = await Taro.showModal({
      title: '删除记录',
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

  return (
    <View className="page detail">
      {/* 封面与标题 */}
      <View className="card detail__hero">
        <Cover src={trip.cover} className="detail__cover" />
        <View className="detail__fav-btn" onClick={toggleFavorite}>
          <Text className={`detail__fav-icon ${trip.favorite ? 'detail__fav-icon--on' : ''}`}>
            {trip.favorite ? '♥' : '♡'}
          </Text>
        </View>
        <View className="detail__summary">
          <Text className="detail__title">{trip.title}</Text>
          <View className="detail__meta-row">
            {(trip.province || trip.city) && (
              <Text className="detail__meta-item">
                📍 {trip.province === trip.city ? trip.province : `${trip.province || ''} ${trip.city || ''}`}
              </Text>
            )}
            <Text className="detail__meta-item">📅 {dateRangeText(trip.startDate, trip.endDate) || '未填日期'}</Text>
          </View>
          <View className="detail__rating-row">
            {!!trip.rating && (
              <View className="detail__rating">
                <Rating value={trip.rating} />
                <Text className="detail__rating-num">{trip.rating} 分</Text>
              </View>
            )}
            {cost > 0 && <Text className="detail__cost-chip">花费 {moneyText(cost)}</Text>}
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

      {/* 花费明细 */}
      {budgetItems.length > 0 && (
        <View className="card detail__section">
          <View className="detail__section-head">
            <Text className="detail__section-title">花费明细</Text>
            <Text className="detail__section-extra">
              合计 <Text className="detail__strong">{moneyText(totals.actual > 0 ? totals.actual : totals.planned)}</Text>
            </Text>
          </View>
          <View className="detail__budget-list">
            {budgetItems.map((item) => (
              <View className="detail__budget-row" key={item.category}>
                <Text className="detail__budget-cat">{item.category}</Text>
                <Text className="detail__budget-num">{moneyText(item.actual || item.planned)}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* 旅行记账入口 */}
      <View className="card detail__section detail__row-card" onClick={goLedger}>
        <View className="detail__line">
          <Text className="detail__line-label">旅行记账</Text>
          <Text className="detail__line-value">
            {expenses.length > 0
              ? `已记 ${expenses.length} 笔 · ${moneyText(ledgerTotal(expenses))}`
              : '还没有记账，记一笔流水'}
          </Text>
          <Text className="detail__link">明细 ›</Text>
        </View>
      </View>

      {/* 吃了什么 */}
      <View className="card detail__section">
        <View className="detail__section-head">
          <Text className="detail__section-title">
            吃了什么{linkedFoods.length > 0 ? ` · ${linkedFoods.length}` : ''}
          </Text>
          <View className="detail__food-head-actions">
            {linkedFoods.length > 0 && (
              <Text className="detail__link" onClick={goPoster}>
                生成长图
              </Text>
            )}
            <Text className="detail__link" onClick={goAddFood}>
              ＋ 记一家
            </Text>
          </View>
        </View>
        {linkedFoods.length === 0 ? (
          <Text className="detail__empty-tip">把这趟吃到的好店记下来，会自动汇总进餐饮花费</Text>
        ) : (
          <View className="detail__foods">
            {linkedFoods.map((food) => {
              const musts = mustDishes(food)
              return (
                <View className="detail__food" key={food._id} onClick={() => goFoodDetail(food._id)}>
                  <Cover src={food.cover} className="detail__food-cover" emoji="🍜" />
                  <View className="detail__food-main">
                    <View className="detail__food-top">
                      <Text className="detail__food-name">{food.name}</Text>
                      {!!food.rating && <Text className="detail__food-rating">★ {food.rating}</Text>}
                    </View>
                    <Text className="detail__food-meta">
                      {foodPlaceText(food)}
                      {food.kind ? ` · ${food.kind}` : ''}
                      {food.avgPrice ? ` · 人均 ${moneyText(food.avgPrice)}` : ''}
                      {food.cost ? ` · 这顿 ${moneyText(food.cost)}` : ''}
                    </Text>
                    {musts.length > 0 && (
                      <Text className="detail__food-dish">必点：{musts.map((d) => d.name).join('、')}</Text>
                    )}
                  </View>
                  <Text className="detail__link">›</Text>
                </View>
              )
            })}
          </View>
        )}
      </View>

      {/* 家庭共建记录 */}
      <View className="card detail__section">
        <View className="detail__section-head">
          <Text className="detail__section-title">家庭共建{entries.length > 0 ? ` · ${entries.length}` : ''}</Text>
          <Text className="detail__link" onClick={() => goEntryEdit()}>
            ＋ 补一条
          </Text>
        </View>
        {entries.length === 0 ? (
          <Text className="detail__empty-tip">家人都可以补充照片和文字，按天归档进这趟旅行</Text>
        ) : (
          <View className="record-detail__entries">
            {entryGroups.map((group, gi) => (
              <View className="record-detail__entry-group" key={group.day ?? `loose-${gi}`}>
                <View className="record-detail__group-head">
                  <Text className="record-detail__group-title">
                    {group.day ? `第 ${group.day} 天` : '随手记'}
                    {group.day && trip.startDate && (
                      <Text className="record-detail__group-date">
                        {' '}
                        · {formatDot(addDays(trip.startDate, group.day - 1))}
                      </Text>
                    )}
                  </Text>
                  {!!group.day && (
                    <Text className="record-detail__group-add" onClick={() => goEntryEdit(group.day)}>
                      ＋ 补这天的
                    </Text>
                  )}
                </View>
                {group.items.map((entry) => {
                  const canDelete =
                    (!!entry.authorOpenid && entry.authorOpenid === openid) ||
                    (!!trip._openid && trip._openid === openid)
                  const entryImages = (entry.media || []).filter((m) => m.type === 'image')
                  const entryVideos = (entry.media || []).filter((m) => m.type === 'video')
                  return (
                    <View className="record-detail__entry" key={entry.id}>
                      <View className="record-detail__entry-head">
                        {entry.authorAvatar ? (
                          <Image className="record-detail__entry-avatar" src={entry.authorAvatar} mode="aspectFill" />
                        ) : (
                          <View className="record-detail__entry-avatar record-detail__entry-avatar--fallback">
                            <Text className="record-detail__entry-emoji">🦌</Text>
                          </View>
                        )}
                        <Text className="record-detail__entry-author">{entry.authorName || '家人'}</Text>
                        <Text className="record-detail__entry-time">{timeText(entry.createdAt)}</Text>
                        {canDelete && (
                          <Text className="record-detail__entry-del" onClick={() => removeEntry(entry)}>
                            删除
                          </Text>
                        )}
                      </View>
                      {!!entry.text && <Text className="record-detail__entry-text">{entry.text}</Text>}
                      {entryImages.length > 0 && (
                        <View className="record-detail__entry-media">
                          {entryImages.map((m) => (
                            <Image
                              key={m.fileID}
                              className="record-detail__entry-img"
                              src={m.fileID}
                              mode="aspectFill"
                              onClick={() => previewEntryImage(entry, m.fileID)}
                            />
                          ))}
                        </View>
                      )}
                      {entryVideos.map((m) => (
                        <Video key={m.fileID} className="record-detail__entry-video" src={m.fileID} controls objectFit="cover" />
                      ))}
                    </View>
                  )
                })}
              </View>
            ))}
          </View>
        )}
      </View>

      {/* 一句话日记 */}
      <View className="card detail__section">
        <View className="detail__section-head">
          <Text className="detail__section-title">一句话日记{diaries.length > 0 ? ` · ${diaries.length}` : ''}</Text>
          <Text className="detail__link" onClick={goDiary}>
            {diaries.length > 0 ? '全部 / 语音 ›' : '＋ 写一句'}
          </Text>
        </View>
        {diaries.length === 0 ? (
          <Text className="detail__empty-tip">旅行中的一句话或语音，都是以后回看的线索</Text>
        ) : (
          <View className="record-detail__diaries">
            {diaries.slice(0, 4).map((d: DiaryItem) => (
              <View className="record-detail__diary" key={d.id} onClick={goDiary}>
                <Text className="record-detail__diary-date">{d.date?.replace(/-/g, '.') || ''}</Text>
                <Text className="record-detail__diary-text">
                  {d.text || (d.audio ? `🎙 语音 ${d.duration || 0}″` : '')}
                </Text>
                {!!d.audio && <Text className="record-detail__diary-audio">🎙</Text>}
              </View>
            ))}
          </View>
        )}
      </View>

      {/* 游记 */}
      {!!trip.content && (
        <View className="card detail__section">
          <Text className="detail__section-title">游记</Text>
          <Text className="detail__content">{trip.content}</Text>
        </View>
      )}

      {/* 照片与视频 */}
      {(images.length > 0 || videos.length > 0) && (
        <View className="card detail__section">
          <Text className="detail__section-title">
            照片与视频{images.length + videos.length > 0 ? ` · ${images.length + videos.length}` : ''}
          </Text>
          {images.length > 0 && (
            <View className="detail__media-grid">
              {images.map((item) => (
                <Image
                  key={item.fileID}
                  className="detail__media-img"
                  src={item.fileID}
                  mode="aspectFill"
                  onClick={() => previewImage(item.fileID)}
                />
              ))}
            </View>
          )}
          {videos.map((item) => (
            <Video key={item.fileID} className="detail__video" src={item.fileID} controls objectFit="cover" />
          ))}
        </View>
      )}

      {/* 位置打卡 */}
      <View className="card detail__section">
        <View className="detail__section-head">
          <Text className="detail__section-title">位置打卡{checkins.length > 0 ? ` · ${checkins.length}` : ''}</Text>
          <Text className="detail__link" onClick={goCheckin}>
            {checkins.length > 0 ? '全部打卡 ›' : '＋ 去打卡'}
          </Text>
        </View>
        {checkins.length === 0 ? (
          <Text className="detail__empty-tip">把去过的地方打个卡，地图上会留下这趟的足迹</Text>
        ) : (
          <View className="detail__checkins">
            {checkins.slice(0, 3).map((c) => (
              <View className="detail__checkin" key={c.id} onClick={goCheckin}>
                {c.photo ? (
                  <Image className="detail__checkin-photo" src={c.photo} mode="aspectFill" />
                ) : (
                  <View className="detail__checkin-icon">
                    <Text className="detail__checkin-emoji">📍</Text>
                  </View>
                )}
                <View className="detail__checkin-main">
                  <Text className="detail__checkin-name">{c.name}</Text>
                  {!!c.address && <Text className="detail__checkin-address">{c.address}</Text>}
                  {!!c.note && <Text className="detail__checkin-note">{c.note}</Text>}
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* 同行人 */}
      {(trip.companions || []).length > 0 && (
        <View className="card detail__section">
          <View className="detail__line">
            <Text className="detail__line-label">同行人</Text>
            <Text className="detail__line-value">{(trip.companions || []).join('、')}</Text>
          </View>
        </View>
      )}

      {/* 操作区 */}
      <View className="detail__actions">
        <View className="detail__action-row">
          <View className="detail__action-btn detail__action-btn--ghost" onClick={subscribeReturn}>
            <Text className="detail__action-text detail__action-text--ghost">🔔 一周后提醒回忆</Text>
          </View>
          <View className="detail__action-btn detail__action-btn--ghost" onClick={goPoster}>
            <Text className="detail__action-text detail__action-text--ghost">🖼 生成分享长图</Text>
          </View>
        </View>
        <View className="detail__action-row">
          <View className="detail__action-btn detail__action-btn--ghost" onClick={goEdit}>
            <Text className="detail__action-text detail__action-text--ghost">编辑</Text>
          </View>
          <Button className="detail__action-btn detail__action-btn--ghost detail__share-btn" openType="share">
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
