import { useState } from 'react'
import { View, Text, Input } from '@tarojs/components'
import { CHECKLIST_TEMPLATES } from '@/utils/checklist-templates'
import { uid } from '@/utils/format'
import type { ChecklistItem } from '@/services/types'
import './index.less'

interface Props {
  value: ChecklistItem[]
  onChange: (items: ChecklistItem[]) => void
}

/** 行前清单：支持套用模板、勾选、增删自定义条目 */
export default function ChecklistEditor({ value, onChange }: Props) {
  const [draft, setDraft] = useState('')

  const applyTemplate = (key: string) => {
    const tpl = CHECKLIST_TEMPLATES.find((t) => t.key === key)
    if (!tpl) return
    const next = [...value]
    tpl.items.forEach((text) => {
      if (!next.some((it) => it.text === text)) {
        next.push({ id: uid(), text, done: false })
      }
    })
    onChange(next)
  }

  const toggle = (id: string) => {
    onChange(value.map((it) => (it.id === id ? { ...it, done: !it.done } : it)))
  }

  const remove = (id: string) => {
    onChange(value.filter((it) => it.id !== id))
  }

  const add = () => {
    const text = draft.trim()
    if (!text) return
    onChange([...value, { id: uid(), text, done: false }])
    setDraft('')
  }

  const doneCount = value.filter((it) => it.done).length

  return (
    <View className="checklist-editor">
      <View className="checklist-editor__templates">
        {CHECKLIST_TEMPLATES.map((tpl) => (
          <Text className="checklist-editor__tpl" key={tpl.key} onClick={() => applyTemplate(tpl.key)}>
            {tpl.name}
          </Text>
        ))}
      </View>

      {value.length > 0 && (
        <View className="checklist-editor__summary">
          <Text className="checklist-editor__summary-text">
            已准备 {doneCount}/{value.length}
          </Text>
        </View>
      )}

      {value.map((item) => (
        <View className="checklist-editor__item" key={item.id}>
          <View
            className={`checklist-editor__box ${item.done ? 'checklist-editor__box--done' : ''}`}
            onClick={() => toggle(item.id)}
          >
            {item.done && <Text className="checklist-editor__check">✓</Text>}
          </View>
          <Text
            className={`checklist-editor__text ${item.done ? 'checklist-editor__text--done' : ''}`}
            onClick={() => toggle(item.id)}
          >
            {item.text}
          </Text>
          <View className="checklist-editor__remove" onClick={() => remove(item.id)}>
            <Text className="checklist-editor__remove-icon">×</Text>
          </View>
        </View>
      ))}

      <View className="checklist-editor__add">
        <Input
          className="checklist-editor__input"
          value={draft}
          maxlength={24}
          placeholder="添加清单项"
          placeholderClass="checklist-editor__placeholder"
          onInput={(e) => setDraft(e.detail.value)}
          onConfirm={add}
        />
        <View className="checklist-editor__add-btn" onClick={add}>
          <Text className="checklist-editor__add-text">添加</Text>
        </View>
      </View>
    </View>
  )
}
