import { useState } from 'react'
import Taro, { useLoad } from '@tarojs/taro'
import { View, Text, Input, Textarea, Picker, Switch } from '@tarojs/components'
import { fetchTrip, updateTrip, createTrip } from '@/services/trip'
import { deleteFiles } from '@/services/media'
import type { BudgetItem, TripDraft, TripMedia } from '@/services/types'
import { sync } from '@/utils/sync'
import { formatDot, todayStr, tripDays } from '@/utils/date'
import BudgetEditor from '@/components/BudgetEditor'
import CoverPicker from '@/components/CoverPicker'
import DestinationPicker from '@/components/DestinationPicker'
import MediaUploader from '@/components/MediaUploader'
import Rating from '@/components/Rating'
import TagPicker from '@/components/TagPicker'
import './edit.less'

interface RecordForm {
  title: string
  province: string
  city: string
  startDate: string
  endDate: string
  cover: string
  media: TripMedia[]
  content: string
  rating: number
  budget: BudgetItem[]
  tags: string[]
  companions: string
  favorite: boolean
}

export default function RecordEdit() {
  const [editingId, setEditingId] = useState('')
  const [fromPlanId, setFromPlanId] = useState('')
  const [form, setForm] = useState<RecordForm>({
    title: '',
    province: '',
    city: '',
    startDate: todayStr(),
    endDate: '',
    cover: '',
    media: [],
    content: '',
    rating: 0,
    budget: [],
    tags: [],
    companions: '',
    favorite: false,
  })
  const [removedFiles, setRemovedFiles] = useState<string[]>([])

  const patch = (partial: Partial<RecordForm>) => setForm((prev) => ({ ...prev, ...partial }))

  const loadTrip = (id: string) => {
    sync(async () => {
      const trip = await fetchTrip(id)
      if (!trip) return
      setForm({
        title: trip.title || '',
        province: trip.province || '',
        city: trip.city || '',
        startDate: trip.startDate || todayStr(),
        endDate: trip.endDate || '',
        cover: trip.cover || '',
        media: trip.media || [],
        content: trip.content || '',
        rating: trip.rating || 0,
        budget: trip.budget?.items || [],
        tags: trip.tags || [],
        companions: (trip.companions || []).join('、'),
        favorite: !!trip.favorite,
      })
    })
  }

  useLoad((options) => {
    const id = options?.id || ''
    const fromPlan = options?.fromPlan || ''
    if (id) {
      setEditingId(id)
      Taro.setNavigationBarTitle({ title: '编辑记录' })
      loadTrip(id)
    } else if (fromPlan) {
      setEditingId(fromPlan)
      setFromPlanId(fromPlan)
      Taro.setNavigationBarTitle({ title: '写记录' })
      loadTrip(fromPlan)
    }
  })

  const handleSave = async () => {
    const title = form.title.trim()
    if (!title) {
      Taro.showToast({ title: '请填写标题', icon: 'none' })
      return
    }
    if (!form.startDate) {
      Taro.showToast({ title: '请选择出行日期', icon: 'none' })
      return
    }
    if (form.endDate && form.endDate < form.startDate) {
      Taro.showToast({ title: '返程日期不能早于出发日期', icon: 'none' })
      return
    }

    const companions = form.companions
      .split(/[、,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    const cover = form.cover

    const payload: TripDraft = {
      type: 'visited',
      title,
      province: form.province,
      city: form.city,
      startDate: form.startDate,
      endDate: form.endDate,
      planMonth: '',
      cover,
      media: form.media,
      content: form.content.trim(),
      rating: form.rating,
      favorite: form.favorite,
      budget: { items: form.budget },
      tags: form.tags,
      companions,
      sourcePlanId: fromPlanId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }

    const ok = await sync(
      async () => {
        if (editingId) {
          // 编辑/由规划转记录时保留原来的创建时间
          const { createdAt: _drop, ...rest } = payload
          await updateTrip(editingId, rest)
          return editingId
        }
        return createTrip(payload)
      },
      { loading: '保存中', successText: '已保存' },
    )

    if (!ok) return
    if (removedFiles.length) deleteFiles(removedFiles).catch(() => {})
    // 由规划转来的记录返回后，规划详情会自动跳转到记录详情
    Taro.navigateBack()
  }

  const today = todayStr()

  return (
    <View className="page record-edit">
      {!!fromPlanId && (
        <View className="record-edit__banner">
          <Text className="record-edit__banner-text">
            正在把规划整理成旅行记录，补充照片和感受后保存，就会归档到「记录」里。
          </Text>
        </View>
      )}

      {/* 基本信息 */}
      <View className="form-card">
        <View className="form-row">
          <Text className="form-row__label">标题</Text>
          <Input
            className="form-row__input"
            value={form.title}
            maxlength={30}
            placeholder="给这次旅行起个名字"
            placeholderClass="form-placeholder"
            onInput={(e) => patch({ title: e.detail.value })}
          />
        </View>
        <DestinationPicker
          province={form.province}
          city={form.city}
          onChange={(province, city) => patch({ province, city })}
        />
        <Picker mode="date" value={form.startDate || today} onChange={(e) => patch({ startDate: e.detail.value })}>
          <View className="form-row">
            <Text className="form-row__label">出发日期</Text>
            <Text className={`form-row__value ${form.startDate ? '' : 'form-row__value--placeholder'}`}>
              {form.startDate ? formatDot(form.startDate) : '选择日期'}
            </Text>
            <Text className="form-row__arrow">›</Text>
          </View>
        </Picker>
        <Picker
          mode="date"
          value={form.endDate || form.startDate || today}
          start={form.startDate || today}
          onChange={(e) => patch({ endDate: e.detail.value })}
        >
          <View className="form-row">
            <Text className="form-row__label">返程日期</Text>
            <Text className={`form-row__value ${form.endDate ? '' : 'form-row__value--placeholder'}`}>
              {form.endDate
                ? `${formatDot(form.endDate)}${form.startDate ? ` · ${tripDays(form.startDate, form.endDate)}天` : ''}`
                : '可选'}
            </Text>
            <Text className="form-row__arrow">›</Text>
          </View>
        </Picker>
        <View className="form-row">
          <Text className="form-row__label">同行人</Text>
          <Input
            className="form-row__input"
            value={form.companions}
            maxlength={30}
            placeholder="用顿号或逗号分隔"
            placeholderClass="form-placeholder"
            onInput={(e) => patch({ companions: e.detail.value })}
          />
        </View>
      </View>

      {/* 封面 */}
      <View className="form-card">
        <Text className="form-card__title">封面</Text>
        <View className="form-card__body">
          <CoverPicker
            value={form.cover || undefined}
            onChange={(fileID) => patch({ cover: fileID || '' })}
            onRemoved={(id) => setRemovedFiles((prev) => [...prev, id])}
          />
        </View>
      </View>

      {/* 照片与视频 */}
      <View className="form-card">
        <Text className="form-card__title">照片与视频</Text>
        <View className="form-card__body">
          <MediaUploader
            value={form.media}
            onChange={(media, removed) => {
              patch({ media })
              if (removed?.length) setRemovedFiles((prev) => [...prev, ...removed])
            }}
          />
        </View>
      </View>

      {/* 游记正文 */}
      <View className="form-card">
        <Text className="form-card__title">游记</Text>
        <Textarea
          className="textarea"
          value={form.content}
          maxlength={2000}
          placeholder="记录这次旅行的故事、感受和小细节…"
          placeholderClass="textarea-placeholder"
          autoHeight
          onInput={(e) => patch({ content: e.detail.value })}
        />
      </View>

      {/* 评分 */}
      <View className="form-card">
        <Text className="form-card__title">评分</Text>
        <View className="record-edit__rating">
          <Rating value={form.rating} size="md" onChange={(rating) => patch({ rating })} />
          <Text className="record-edit__rating-text">{form.rating > 0 ? `${form.rating} 分` : '点击星星打分'}</Text>
        </View>
      </View>

      {/* 花费 */}
      <View className="form-card">
        <Text className="form-card__title">花费</Text>
        <Text className="form-card__tip">按分类记录这次旅行的花费</Text>
        <View className="form-card__body">
          <BudgetEditor value={form.budget} onChange={(items) => patch({ budget: items })} />
        </View>
      </View>

      {/* 标签与收藏 */}
      <View className="form-card">
        <Text className="form-card__title">标签</Text>
        <View className="form-card__body">
          <TagPicker value={form.tags} onChange={(tags) => patch({ tags })} />
        </View>
        <View className="form-row record-edit__fav-row">
          <Text className="form-row__label">设为最爱</Text>
          <Text className="record-edit__fav-tip">在记录页「♡ 收藏」里可筛出</Text>
          <Switch checked={form.favorite} color="#00C8C8" onChange={(e) => patch({ favorite: e.detail.value })} />
        </View>
      </View>

      <View className="save-bar">
        <View className="save-bar__btn" onClick={handleSave}>
          <Text>保存记录</Text>
        </View>
      </View>
    </View>
  )
}
