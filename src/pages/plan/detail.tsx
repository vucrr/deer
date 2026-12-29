import { useState } from 'react'
import Taro, { useDidShow, useRouter, useShareAppMessage } from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import { fetchTrip, removeTrip, updateTrip } from '@/services/trip'
import { deleteFiles } from '@/services/media'
import type { Trip } from '@/services/types'
import { sync } from '@/utils/sync'
import { budgetTotals } from '@/utils/stats'
import { addDays, formatDot, formatMonth, isOngoingTrip } from '@/utils/date'
import { moneyText } from '@/utils/format'
import { planCountdown, planDateText, planStatusText } from '@/utils/trip-view'
import Cover from '@/components/Cover'
import Empty from '@/components/Empty'
import './detail.less'

export default function PlanDetail() {
  const router = useRouter()
  const tripId = router.params.id || ''
  const [trip, setTrip] = useState<Trip | null>(null)
  const [loaded, setLoaded] = useState(false)

  const loadTrip = (id: string) => {
    sync(async () => {
      const data = await fetchTrip(id)
      if (data && data.type === 'visited') {
        // 已归档成记录的规划，直接看记录详情
        Taro.redirectTo({ url: `/pages/record/detail?id=${id}` })
        return
      }
      setTrip(data)
      setLoaded(true)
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

  const toggleCheck = (itemId: string) => {
    const next = checklist.map((it) => (it.id === itemId ? { ...it, done: !it.done } : it))
    setTrip({ ...trip, checklist: next })
    sync(() => updateTrip(trip._id, { checklist: next, updatedAt: Date.now() }), { loading: false })
  }

  const goEdit = () => Taro.navigateTo({ url: `/pages/plan/edit?id=${trip._id}` })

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
          </View>
          <Text className="detail__countdown-emoji">{ongoing ? '🎒' : '⏳'}</Text>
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
          <Text className="detail__section-title">每日行程</Text>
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
                      <View className="detail__day-item" key={item.id}>
                        <View className="detail__day-dot" />
                        <Text className="detail__day-text">{item.text}</Text>
                      </View>
                    ))
                  )}
                </View>
              )
            })}
          </View>
        </View>
      )}

      {/* 备注 / 同行人 */}
      {(trip.note || (trip.companions || []).length > 0) && (
        <View className="card detail__section">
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
