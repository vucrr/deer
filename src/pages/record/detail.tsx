import { useState } from 'react'
import Taro, { useDidShow, useRouter, useShareAppMessage } from '@tarojs/taro'
import { View, Text, Image, Video, Button } from '@tarojs/components'
import { fetchTrip, removeTrip, updateTrip } from '@/services/trip'
import { deleteFiles } from '@/services/media'
import type { Trip } from '@/services/types'
import { sync } from '@/utils/sync'
import { budgetTotals, tripCost } from '@/utils/stats'
import { dateRangeText } from '@/utils/date'
import { moneyText } from '@/utils/format'
import Cover from '@/components/Cover'
import Empty from '@/components/Empty'
import Rating from '@/components/Rating'
import './detail.less'

export default function RecordDetail() {
  const router = useRouter()
  const tripId = router.params.id || ''
  const [trip, setTrip] = useState<Trip | null>(null)
  const [loaded, setLoaded] = useState(false)

  const loadTrip = (id: string) => {
    sync(async () => {
      const data = await fetchTrip(id)
      setTrip(data)
      setLoaded(true)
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
