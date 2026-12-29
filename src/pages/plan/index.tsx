import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { View, Text, Input } from '@tarojs/components'
import { fetchTrips } from '@/services/trip'
import type { Trip } from '@/services/types'
import { sync } from '@/utils/sync'
import { budgetTotals } from '@/utils/stats'
import { moneyText } from '@/utils/format'
import {
  PLAN_FILTERS,
  matchesKeyword,
  planCountdown,
  planDateText,
  planMatchesFilter,
  planStatusText,
  sortPlans,
  type PlanFilter,
} from '@/utils/trip-view'
import Cover from '@/components/Cover'
import Empty from '@/components/Empty'
import Fab from '@/components/Fab'
import './index.less'

export default function Plan() {
  const [trips, setTrips] = useState<Trip[] | null>(null)
  const [filter, setFilter] = useState<PlanFilter>('all')
  const [keyword, setKeyword] = useState('')

  const loadTrips = () => sync(async () => setTrips(await fetchTrips()))

  useDidShow(() => {
    Taro.eventCenter.trigger('tabBarSync', 'pages/plan/index')
    loadTrips()
  })

  const allPlans = sortPlans((trips || []).filter((t) => t.type === 'planned' || t.type === 'idea'))
  const visible = allPlans.filter((t) => planMatchesFilter(t, filter) && matchesKeyword(t, keyword))

  const goEdit = () => Taro.navigateTo({ url: '/pages/plan/edit' })
  const goDetail = (id: string) => Taro.navigateTo({ url: `/pages/plan/detail?id=${id}` })

  return (
    <View className="page page--tab page--with-fab plan">
      <View className="search-box plan__search">
        <Text className="search-box__icon">🔍</Text>
        <Input
          className="search-box__input"
          value={keyword}
          confirmType="search"
          placeholder="搜索目的地或规划"
          placeholderClass="plan__placeholder"
          onInput={(e) => setKeyword(e.detail.value)}
        />
      </View>

      <View className="chip-scroll">
        {PLAN_FILTERS.map((f) => (
          <View
            key={f.key}
            className={`filter-chip ${filter === f.key ? 'filter-chip--active' : ''}`}
            onClick={() => setFilter(f.key)}
          >
            <Text>{f.label}</Text>
          </View>
        ))}
      </View>

      {trips === null ? null : visible.length === 0 ? (
        <Empty
          title={allPlans.length === 0 ? '还没有规划' : '没有找到匹配的规划'}
          desc={allPlans.length === 0 ? '把想去的地方记下来，再排上日期' : '换个关键词或筛选条件试试'}
          actionText="新建规划"
          onAction={goEdit}
        />
      ) : (
        <View className="plan__list">
          {visible.map((trip) => {
            const totals = budgetTotals(trip.budget)
            const checklist = trip.checklist || []
            const done = checklist.filter((it) => it.done).length
            const budgetPct = totals.planned > 0 ? Math.min(100, Math.round((totals.actual / totals.planned) * 100)) : 0
            const checklistPct = checklist.length ? Math.round((done / checklist.length) * 100) : 0
            const countdown = planCountdown(trip)
            const badge = countdown && countdown !== '进行中' ? countdown : ''
            const status = planStatusText(trip)
            const isIdea = trip.type === 'idea'

            return (
              <View className="card plan__card" key={trip._id} onClick={() => goDetail(trip._id)}>
                <Cover src={trip.cover} className="plan__cover" />
                <View className={`plan__status ${isIdea ? 'plan__status--idea' : ''}`}>
                  <Text className="plan__status-text">{status}</Text>
                </View>
                {!!badge && (
                  <View className="plan__badge">
                    <Text className="plan__badge-text">{badge}</Text>
                  </View>
                )}
                <View className="plan__body">
                  <View className="plan__top">
                    <Text className="plan__title">{trip.title}</Text>
                    <Text className="plan__date">{planDateText(trip)}</Text>
                  </View>

                  {isIdea ? (
                    totals.planned > 0 && (
                      <View className="plan__idea-row">
                        <Text className="plan__spend-label">预算</Text>
                        <Text className="plan__spend-value">{moneyText(totals.planned)}</Text>
                      </View>
                    )
                  ) : (
                    (totals.planned > 0 || checklist.length > 0) && (
                      <View className="plan__metas">
                        {totals.planned > 0 && (
                          <View className="plan__meta">
                            <View className="plan__meta-row">
                              <Text className="plan__meta-label">预算</Text>
                              <Text className="plan__meta-value">
                                {moneyText(totals.actual)} <Text className="plan__meta-total">/ {moneyText(totals.planned)}</Text>
                              </Text>
                            </View>
                            <View className="progress">
                              <View className="progress__fill" style={{ width: `${budgetPct}%` }} />
                            </View>
                          </View>
                        )}
                        {checklist.length > 0 && (
                          <View className="plan__meta">
                            <View className="plan__meta-row">
                              <Text className="plan__meta-label">清单</Text>
                              <Text className="plan__meta-value">
                                {done} <Text className="plan__meta-total">/ {checklist.length}</Text>
                              </Text>
                            </View>
                            <View className="progress">
                              <View className="progress__fill" style={{ width: `${checklistPct}%` }} />
                            </View>
                          </View>
                        )}
                      </View>
                    )
                  )}

                  {!!(trip.tags || []).length && (
                    <View className="tag-row">
                      {(trip.tags || []).map((tag) => (
                        <Text className="tag" key={tag}>
                          {tag}
                        </Text>
                      ))}
                    </View>
                  )}
                </View>
              </View>
            )
          })}
        </View>
      )}

      <Fab text="新规划" raised onClick={goEdit} />
    </View>
  )
}
