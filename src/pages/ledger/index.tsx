import { useState } from 'react'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import { fetchTrip } from '@/services/trip'
import type { ExpenseItem, Trip } from '@/services/types'
import { sync } from '@/utils/sync'
import { budgetTotals } from '@/utils/stats'
import { ledgerByCategory, ledgerTotal, sortExpenses } from '@/utils/ledger'
import { moneyText } from '@/utils/format'
import Empty from '@/components/Empty'
import Fab from '@/components/Fab'
import './index.less'

export default function Ledger() {
  const router = useRouter()
  const tripId = router.params.tripId || ''
  const [trip, setTrip] = useState<Trip | null>(null)
  const [loaded, setLoaded] = useState(false)

  const load = (id: string) => {
    sync(async () => {
      const data = await fetchTrip(id)
      setTrip(data)
      setLoaded(true)
    })
  }

  useDidShow(() => {
    if (tripId) load(tripId)
    else setLoaded(true)
  })

  const goEdit = (id?: string) => {
    Taro.navigateTo({ url: `/pages/ledger/edit?tripId=${tripId}${id ? `&id=${id}` : ''}` })
  }

  const expenses: ExpenseItem[] = trip?.expenses || []
  const total = ledgerTotal(expenses)
  const categories = ledgerByCategory(expenses)
  const totals = budgetTotals(trip?.budget)
  const budgetPct = totals.planned > 0 ? Math.min(100, Math.round((totals.actual / totals.planned) * 100)) : 0
  const sorted = sortExpenses(expenses)
  const dates = Array.from(new Set(sorted.map((e) => e.date))).sort((a, b) => b.localeCompare(a))

  return (
    <View className="page ledger">
      {loaded && !trip ? (
        <Empty title="没有找到这趟旅行" desc="可能已经被删除了" />
      ) : (
        <>
          <View className="card ledger__summary">
            <Text className="ledger__summary-label">{trip?.title ? `${trip.title} · 旅行记账` : '旅行记账'}</Text>
            <View className="ledger__summary-total-row">
              <Text className="ledger__summary-total">{moneyText(total)}</Text>
              <Text className="ledger__summary-count">共 {expenses.length} 笔</Text>
            </View>
            {totals.planned > 0 && (
              <View className="ledger__budget">
                <View className="ledger__budget-row">
                  <Text className="ledger__budget-label">预算进度</Text>
                  <Text className="ledger__budget-value">
                    {moneyText(totals.actual)} <Text className="ledger__budget-plan">/ {moneyText(totals.planned)}</Text>
                  </Text>
                </View>
                <View className="progress">
                  <View className="progress__fill" style={{ width: `${budgetPct}%` }} />
                </View>
              </View>
            )}
            {categories.length > 0 && (
              <View className="ledger__cats">
                {categories.map((c) => (
                  <View className="ledger__cat" key={c.category}>
                    <View className="ledger__cat-top">
                      <Text className="ledger__cat-name">{c.category}</Text>
                      <Text className="ledger__cat-num">{moneyText(c.amount)}</Text>
                    </View>
                    <View className="progress ledger__cat-bar">
                      <View
                        className="progress__fill"
                        style={{ width: `${total > 0 ? Math.round((c.amount / total) * 100) : 0}%` }}
                      />
                    </View>
                    <Text className="ledger__cat-count">{c.count} 笔</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {expenses.length === 0 ? (
            loaded ? (
              <Empty title="还没有记账" desc="吃住行每一笔都可以记下来，自动汇总进预算" actionText="记一笔" onAction={() => goEdit()} />
            ) : null
          ) : (
            dates.map((date) => (
              <View className="ledger__group" key={date}>
                <View className="ledger__date-row">
                  <Text className="ledger__date">{date.replace(/-/g, '.')}</Text>
                  <Text className="ledger__date-total">
                    {moneyText(
                      sorted
                        .filter((e) => e.date === date)
                        .reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
                    )}
                  </Text>
                </View>
                <View className="card ledger__list">
                  {sorted
                    .filter((e) => e.date === date)
                    .map((e) => (
                      <View className="ledger__item" key={e.id} onClick={() => goEdit(e.id)}>
                        <View className="ledger__item-cat">
                          <Text className="ledger__item-cat-text">{e.category}</Text>
                        </View>
                        <Text className="ledger__item-note">{e.note || e.category}</Text>
                        <Text className="ledger__item-amount">-{moneyText(e.amount)}</Text>
                      </View>
                    ))}
                </View>
              </View>
            ))
          )}
          {!!trip && <Fab text="记一笔" icon="✎" onClick={() => goEdit()} />}
        </>
      )}
    </View>
  )
}
