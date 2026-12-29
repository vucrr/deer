import { useState } from 'react'
import Taro, { useLoad } from '@tarojs/taro'
import { View, Text, Input, Picker } from '@tarojs/components'
import { fetchTrip, updateTrip } from '@/services/trip'
import { foodCostForTrip } from '@/services/food'
import { BUDGET_CATEGORIES } from '@/utils/checklist-templates'
import type { ExpenseItem, Trip } from '@/services/types'
import { sync } from '@/utils/sync'
import { todayStr } from '@/utils/date'
import { toNumber, uid } from '@/utils/format'
import { mergeBudgetWithExpenses } from '@/utils/ledger'
import './edit.less'

/** 需要重新汇总的分类：记账前后出现过的分类都纳入，删光最后一笔时归零 */
function buildExtra(trip: Trip, nextExpenses: ExpenseItem[], foodCost: number): Record<string, number> {
  const extra: Record<string, number> = { 餐饮: foodCost }
  const managed = new Set<string>([
    ...(trip.expenses || []).map((e) => e.category),
    ...nextExpenses.map((e) => e.category),
  ])
  managed.forEach((category) => {
    if (!(category in extra)) extra[category] = 0
  })
  return extra
}

export default function LedgerEdit() {
  const [tripId, setTripId] = useState('')
  const [editingId, setEditingId] = useState('')
  const [trip, setTrip] = useState<Trip | null>(null)
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState('餐饮')
  const [date, setDate] = useState(todayStr())
  const [note, setNote] = useState('')

  const load = (pid: string, eid: string) => {
    sync(async () => {
      const data = await fetchTrip(pid)
      if (!data) return
      setTrip(data)
      if (eid) {
        const found = (data.expenses || []).find((e) => e.id === eid)
        if (found) {
          setAmount(found.amount ? String(found.amount) : '')
          setCategory(found.category || '餐饮')
          setDate(found.date || todayStr())
          setNote(found.note || '')
        }
      } else if (data.startDate) {
        setDate(todayStr() < data.startDate ? data.startDate : todayStr())
      }
    })
  }

  useLoad((options) => {
    const pid = options?.tripId || ''
    const eid = options?.id || ''
    setTripId(pid)
    setEditingId(eid)
    Taro.setNavigationBarTitle({ title: eid ? '编辑流水' : '记一笔' })
    if (pid) load(pid, eid)
  })

  const handleSave = async () => {
    const value = toNumber(amount)
    if (!value) {
      Taro.showToast({ title: '请填写金额', icon: 'none' })
      return
    }
    if (!tripId || !trip) return
    const now = Date.now()
    const nextExpenses: ExpenseItem[] = editingId
      ? (trip.expenses || []).map((e) =>
          e.id === editingId ? { ...e, amount: value, category, date: date || todayStr(), note: note.trim() } : e,
        )
      : [
          ...(trip.expenses || []),
          { id: uid(), amount: value, category, date: date || todayStr(), note: note.trim(), createdAt: now },
        ]

    const ok = await sync(
      async () => {
        const foodCost = await foodCostForTrip(tripId)
        const extra = buildExtra(trip, nextExpenses, foodCost)
        const budget = mergeBudgetWithExpenses(trip.budget?.items || [], nextExpenses, extra)
        await updateTrip(tripId, { expenses: nextExpenses, budget: { items: budget }, updatedAt: now })
        return true
      },
      { loading: '保存中', successText: '已保存' },
    )
    if (ok) Taro.navigateBack()
  }

  const handleDelete = async () => {
    if (!editingId || !trip) return
    const res = await Taro.showModal({
      title: '删除这笔流水',
      content: '删除后会重新汇总预算实际花费',
      confirmText: '删除',
      confirmColor: '#D9574D',
      cancelText: '取消',
    })
    if (!res.confirm) return
    const nextExpenses = (trip.expenses || []).filter((e) => e.id !== editingId)
    const ok = await sync(
      async () => {
        const foodCost = await foodCostForTrip(tripId)
        const extra = buildExtra(trip, nextExpenses, foodCost)
        const budget = mergeBudgetWithExpenses(trip.budget?.items || [], nextExpenses, extra)
        await updateTrip(tripId, { expenses: nextExpenses, budget: { items: budget }, updatedAt: Date.now() })
        return true
      },
      { loading: '删除中', successText: '已删除' },
    )
    if (ok) Taro.navigateBack()
  }

  return (
    <View className="page ledger-edit">
      <View className="card ledger-edit__amount-card">
        <Text className="ledger-edit__label">金额</Text>
        <View className="ledger-edit__amount-row">
          <Text className="ledger-edit__currency">¥</Text>
          <Input
            className="ledger-edit__amount-input"
            type="digit"
            maxlength={8}
            value={amount}
            placeholder="0"
            placeholderClass="ledger-edit__placeholder"
            onInput={(e) => setAmount(e.detail.value)}
          />
        </View>
      </View>

      <View className="form-card">
        <Text className="form-card__title">分类</Text>
        <View className="ledger-edit__cats">
          {BUDGET_CATEGORIES.map((c) => (
            <Text
              key={c}
              className={`ledger-edit__cat ${category === c ? 'ledger-edit__cat--on' : ''}`}
              onClick={() => setCategory(c)}
            >
              {c}
            </Text>
          ))}
        </View>
        <Picker mode="date" value={date} onChange={(e) => setDate(e.detail.value)}>
          <View className="form-row">
            <Text className="form-row__label">日期</Text>
            <Text className="form-row__value">{date}</Text>
            <Text className="form-row__arrow">›</Text>
          </View>
        </Picker>
        <View className="form-row">
          <Text className="form-row__label">备注</Text>
          <Input
            className="form-row__input"
            value={note}
            maxlength={30}
            placeholder="如：火锅晚餐"
            placeholderClass="form-placeholder"
            onInput={(e) => setNote(e.detail.value)}
          />
        </View>
      </View>

      <View className="save-bar">
        <View className="save-bar__btn" onClick={handleSave}>
          <Text>保存</Text>
        </View>
      </View>

      {!!editingId && (
        <View className="ledger-edit__delete" onClick={handleDelete}>
          <Text className="ledger-edit__delete-text">删除这笔流水</Text>
        </View>
      )}
    </View>
  )
}
