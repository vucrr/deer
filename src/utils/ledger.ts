import type { BudgetItem, ExpenseItem } from '@/services/types'
import { BUDGET_CATEGORIES } from './checklist-templates'

export function ledgerTotal(expenses: ExpenseItem[]): number {
  return expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
}

export function ledgerByCategory(expenses: ExpenseItem[]): { category: string; amount: number; count: number }[] {
  return BUDGET_CATEGORIES.map((category) => {
    const list = expenses.filter((e) => e.category === category)
    return {
      category,
      amount: list.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
      count: list.length,
    }
  }).filter((it) => it.count > 0)
}

export function sortExpenses(expenses: ExpenseItem[]): ExpenseItem[] {
  return [...expenses].sort((a, b) => {
    if (a.date !== b.date) return (b.date || '').localeCompare(a.date || '')
    return (b.createdAt || 0) - (a.createdAt || 0)
  })
}

/**
 * 把流水按分类汇总进预算的「实际」列：有流水的分类以流水合计为准，
 * 没有流水的分类保留原来手填的 actual；预算 planned 原样保留。
 */
export function mergeBudgetWithExpenses(
  items: BudgetItem[],
  expenses: ExpenseItem[],
  extraByCategory: Record<string, number> = {},
): BudgetItem[] {
  const sums = new Map<string, number>()
  expenses.forEach((e) => {
    const category = e.category || '其他'
    sums.set(category, (sums.get(category) || 0) + (Number(e.amount) || 0))
  })
  Object.keys(extraByCategory).forEach((category) => {
    const extra = Number(extraByCategory[category]) || 0
    // 即使额外金额为 0 也纳入汇总（如删光某分类最后一笔流水后把 actual 归零）
    if (category in extraByCategory || sums.has(category)) {
      sums.set(category, (sums.get(category) || 0) + extra)
    }
  })
  const next = items.map((it) =>
    sums.has(it.category) ? { ...it, actual: sums.get(it.category) || 0 } : { ...it },
  )
  sums.forEach((amount, category) => {
    if (!next.some((it) => it.category === category)) {
      next.push({ category, planned: 0, actual: amount })
    }
  })
  return next
}
