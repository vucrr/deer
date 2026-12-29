import { View, Text, Input } from '@tarojs/components'
import { BUDGET_CATEGORIES } from '@/utils/checklist-templates'
import { toNumber } from '@/utils/format'
import { moneyText } from '@/utils/format'
import { budgetTotals } from '@/utils/stats'
import type { BudgetItem } from '@/services/types'
import './index.less'

interface Props {
  value: BudgetItem[]
  onChange: (items: BudgetItem[]) => void
  /** 规划模式同时填写预算与已花；记录模式只填花费 */
  showPlanned?: boolean
}

export default function BudgetEditor({ value, onChange, showPlanned = false }: Props) {
  const totals = budgetTotals({ items: value })
  const available = BUDGET_CATEGORIES.filter((c) => !value.some((it) => it.category === c))

  const setField = (index: number, field: 'planned' | 'actual', raw: string) => {
    const next = value.map((it, i) => (i === index ? { ...it, [field]: toNumber(raw) } : it))
    onChange(next)
  }

  const remove = (index: number) => {
    onChange(value.filter((_, i) => i !== index))
  }

  const add = (category: string) => {
    onChange([...value, { category, planned: 0, actual: 0 }])
  }

  return (
    <View className="budget-editor">
      {value.map((item, index) => (
        <View className="budget-editor__row" key={item.category}>
          <Text className="budget-editor__cat">{item.category}</Text>
          {showPlanned && (
            <View className="budget-editor__field">
              <Text className="budget-editor__prefix">预算</Text>
              <Input
                className="budget-editor__input"
                type="number"
                maxlength={7}
                value={item.planned ? String(item.planned) : ''}
                placeholder="0"
                placeholderClass="budget-editor__placeholder"
                onInput={(e) => setField(index, 'planned', e.detail.value)}
              />
            </View>
          )}
          <View className="budget-editor__field">
            <Text className="budget-editor__prefix">{showPlanned ? '已花' : '花费'}</Text>
            <Input
              className="budget-editor__input"
              type="number"
              maxlength={7}
              value={item.actual ? String(item.actual) : ''}
              placeholder="0"
              placeholderClass="budget-editor__placeholder"
              onInput={(e) => setField(index, 'actual', e.detail.value)}
            />
          </View>
          <View className="budget-editor__remove" onClick={() => remove(index)}>
            <Text className="budget-editor__remove-icon">×</Text>
          </View>
        </View>
      ))}

      <View className="budget-editor__total">
        {showPlanned ? (
          <Text className="budget-editor__total-text">
            预算合计 <Text className="budget-editor__total-num">{moneyText(totals.planned)}</Text>
            {'  '}已花 <Text className="budget-editor__total-num">{moneyText(totals.actual)}</Text>
          </Text>
        ) : (
          <Text className="budget-editor__total-text">
            合计 <Text className="budget-editor__total-num">{moneyText(totals.actual)}</Text>
          </Text>
        )}
      </View>

      {available.length > 0 && (
        <View className="budget-editor__cats">
          {available.map((cat) => (
            <Text className="budget-editor__cat-chip" key={cat} onClick={() => add(cat)}>
              ＋ {cat}
            </Text>
          ))}
        </View>
      )}
    </View>
  )
}
