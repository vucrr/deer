import { useState } from 'react'
import Taro, { useLoad } from '@tarojs/taro'
import { View, Text, Input, Textarea, Picker } from '@tarojs/components'
import { createTrip, fetchTrip, updateTrip } from '@/services/trip'
import { deleteFiles } from '@/services/media'
import type { BudgetItem, ChecklistItem, ItineraryDay, TripDraft } from '@/services/types'
import { sync } from '@/utils/sync'
import { formatDot, formatMonth, todayStr, tripDays } from '@/utils/date'
import BudgetEditor from '@/components/BudgetEditor'
import ChecklistEditor from '@/components/ChecklistEditor'
import CoverPicker from '@/components/CoverPicker'
import DestinationPicker from '@/components/DestinationPicker'
import ItineraryEditor from '@/components/ItineraryEditor'
import TagPicker from '@/components/TagPicker'
import './edit.less'

interface PlanForm {
  title: string
  province: string
  city: string
  kind: 'planned' | 'idea'
  startDate: string
  endDate: string
  planMonth: string
  cover: string
  budget: BudgetItem[]
  companions: string
  tags: string[]
  checklist: ChecklistItem[]
  itinerary: ItineraryDay[]
  hotelName: string
  hotelAddress: string
  hotelLatitude?: number
  hotelLongitude?: number
  note: string
}

const EMPTY_FORM: PlanForm = {
  title: '',
  province: '',
  city: '',
  kind: 'planned',
  startDate: '',
  endDate: '',
  planMonth: '',
  cover: '',
  budget: [],
  companions: '',
  tags: [],
  checklist: [],
  itinerary: [{ day: 1, items: [] }],
  hotelName: '',
  hotelAddress: '',
  note: '',
}

export default function PlanEdit() {
  const [editingId, setEditingId] = useState('')
  const [form, setForm] = useState<PlanForm>(EMPTY_FORM)
  const [removedFiles, setRemovedFiles] = useState<string[]>([])

  const patch = (partial: Partial<PlanForm>) => setForm((prev) => ({ ...prev, ...partial }))

  const loadTrip = (id: string) => {
    sync(async () => {
      const trip = await fetchTrip(id)
      if (!trip) return
      setForm({
        title: trip.title || '',
        province: trip.province || '',
        city: trip.city || '',
        kind: trip.type === 'idea' ? 'idea' : 'planned',
        startDate: trip.startDate || '',
        endDate: trip.endDate || '',
        planMonth: trip.planMonth || '',
        cover: trip.cover || '',
        budget: trip.budget?.items || [],
        companions: (trip.companions || []).join('、'),
        tags: trip.tags || [],
        checklist: trip.checklist || [],
        itinerary: trip.itinerary?.length ? trip.itinerary : [{ day: 1, items: [] }],
        hotelName: trip.hotel?.name || '',
        hotelAddress: trip.hotel?.address || '',
        hotelLatitude: trip.hotel?.latitude,
        hotelLongitude: trip.hotel?.longitude,
        note: trip.note || '',
      })
    })
  }

  useLoad((options) => {
    const id = options?.id || ''
    if (id) {
      setEditingId(id)
      Taro.setNavigationBarTitle({ title: '编辑规划' })
      loadTrip(id)
    } else {
      Taro.setNavigationBarTitle({ title: '新建规划' })
    }
  })

  const handleSave = async () => {
    const title = form.title.trim()
    if (!title) {
      Taro.showToast({ title: '请填写标题', icon: 'none' })
      return
    }
    if (form.kind === 'planned' && !form.startDate) {
      Taro.showToast({ title: '请选择出发日期', icon: 'none' })
      return
    }
    if (form.kind === 'planned' && form.endDate && form.endDate < form.startDate) {
      Taro.showToast({ title: '返程日期不能早于出发日期', icon: 'none' })
      return
    }

    const companions = form.companions
      .split(/[、,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    const itinerary = form.itinerary
      .filter((d) => d.items.length > 0)
      .map((d, i) => ({ day: i + 1, items: d.items }))

    const payload: TripDraft = {
      type: form.kind,
      title,
      province: form.province,
      city: form.city,
      startDate: form.kind === 'planned' ? form.startDate : '',
      endDate: form.kind === 'planned' ? form.endDate : '',
      planMonth: form.kind === 'idea' ? form.planMonth : '',
      cover: form.cover,
      budget: { items: form.budget },
      tags: form.tags,
      companions,
      checklist: form.checklist,
      itinerary,
      hotel:
        form.hotelName.trim() || form.hotelAddress.trim()
          ? {
              name: form.hotelName.trim() || '住宿',
              address: form.hotelAddress.trim() || undefined,
              latitude: form.hotelLatitude,
              longitude: form.hotelLongitude,
            }
          : null,
      note: form.note.trim(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }

    const ok = await sync(
      async () => {
        if (editingId) {
          // 编辑时不覆盖原来的创建时间
          const { createdAt: _drop, ...rest } = payload
          await updateTrip(editingId, rest)
          return true
        }
        await createTrip(payload)
        return true
      },
      { loading: '保存中', successText: '已保存' },
    )

    if (ok) {
      if (removedFiles.length) deleteFiles(removedFiles).catch(() => {})
      Taro.navigateBack()
    }
  }

  const today = todayStr()

  const pickHotel = async () => {
    try {
      const res = await Taro.chooseLocation({})
      patch({
        hotelName: form.hotelName.trim() || res.name || '住宿',
        hotelAddress: res.address || res.name || '',
        hotelLatitude: res.latitude,
        hotelLongitude: res.longitude,
      })
    } catch (e) {
      // 用户取消选点
    }
  }

  const goDestinationGuide = () => {
    const query = [
      `province=${encodeURIComponent(form.province)}`,
      `city=${encodeURIComponent(form.city)}`,
      editingId ? `tripId=${editingId}` : '',
    ]
      .filter(Boolean)
      .join('&')
    Taro.navigateTo({ url: `/pages/destination/index?${query}` })
  }

  return (
    <View className="page plan-edit">
      {/* 基本信息 */}
      <View className="form-card">
        <View className="form-row">
          <Text className="form-row__label">标题</Text>
          <Input
            className="form-row__input"
            value={form.title}
            maxlength={30}
            placeholder="给这趟旅程起个名字"
            placeholderClass="form-placeholder"
            onInput={(e) => patch({ title: e.detail.value })}
          />
        </View>
        <DestinationPicker
          province={form.province}
          city={form.city}
          onChange={(province, city) => patch({ province, city })}
        />
        {(form.province || form.city) && (
          <View className="plan-edit__guide" onClick={goDestinationGuide}>
            <Text className="plan-edit__guide-text">
              🗺 查看{form.city || form.province}目的地攻略与精选 POI
            </Text>
            <Text className="plan-edit__guide-arrow">›</Text>
          </View>
        )}
        <View className="plan-edit__seg-wrap">
          <Text className="plan-edit__seg-label">类型</Text>
          <View className="seg">
            <View
              className={`seg__item ${form.kind === 'idea' ? 'seg__item--active' : ''}`}
              onClick={() => patch({ kind: 'idea' })}
            >
              <Text>想法池</Text>
            </View>
            <View
              className={`seg__item ${form.kind === 'planned' ? 'seg__item--active' : ''}`}
              onClick={() => patch({ kind: 'planned' })}
            >
              <Text>计划中</Text>
            </View>
          </View>
          <Text className="form-card__tip">
            {form.kind === 'idea' ? '先收藏想去的地方，定下时间再改成计划中' : '填上出发日期，首页会显示倒计时'}
          </Text>
        </View>

        {form.kind === 'planned' ? (
          <>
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
          </>
        ) : (
          <Picker
            mode="date"
            fields="month"
            value={form.planMonth || today.slice(0, 7)}
            onChange={(e) => patch({ planMonth: e.detail.value })}
          >
            <View className="form-row">
              <Text className="form-row__label">大概月份</Text>
              <Text className={`form-row__value ${form.planMonth ? '' : 'form-row__value--placeholder'}`}>
                {form.planMonth ? formatMonth(form.planMonth) : '可选'}
              </Text>
              <Text className="form-row__arrow">›</Text>
            </View>
          </Picker>
        )}
      </View>

      {/* 住宿 */}
      <View className="form-card">
        <Text className="form-card__title">住宿</Text>
        <Text className="form-card__tip">填好后「今日模式」可以一键导航到酒店</Text>
        <View className="form-row">
          <Text className="form-row__label">酒店 / 民宿</Text>
          <Input
            className="form-row__input"
            value={form.hotelName}
            maxlength={30}
            placeholder="如：xx 酒店"
            placeholderClass="form-placeholder"
            onInput={(e) => patch({ hotelName: e.detail.value })}
          />
        </View>
        <View className="form-row">
          <Text className="form-row__label">地址</Text>
          <Input
            className="form-row__input"
            value={form.hotelAddress}
            maxlength={60}
            placeholder="可手填或地图选点"
            placeholderClass="form-placeholder"
            onInput={(e) =>
              patch({ hotelAddress: e.detail.value, hotelLatitude: undefined, hotelLongitude: undefined })
            }
          />
          <Text className="plan-edit__map-pick" onClick={pickHotel}>
            地图
          </Text>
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

      {/* 预算拆分 */}
      <View className="form-card">
        <Text className="form-card__title">预算拆分</Text>
        <Text className="form-card__tip">按分类填预算和已花，卡片与详情会显示进度</Text>
        <View className="form-card__body">
          <BudgetEditor value={form.budget} showPlanned onChange={(items) => patch({ budget: items })} />
        </View>
      </View>

      {/* 同行人与标签 */}
      <View className="form-card">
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
        <Text className="form-card__title">标签</Text>
        <View className="form-card__body">
          <TagPicker value={form.tags} onChange={(tags) => patch({ tags })} />
        </View>
      </View>

      {/* 行前清单 */}
      <View className="form-card">
        <Text className="form-card__title">行前清单</Text>
        <Text className="form-card__tip">点模板一键套用，再自己增减</Text>
        <View className="form-card__body">
          <ChecklistEditor value={form.checklist} onChange={(checklist) => patch({ checklist })} />
        </View>
      </View>

      {/* 每日行程 */}
      <View className="form-card">
        <Text className="form-card__title">每日行程</Text>
        <Text className="form-card__tip">按天记下想去的景点和安排</Text>
        <View className="form-card__body">
          <ItineraryEditor
            value={form.itinerary}
            startDate={form.kind === 'planned' ? form.startDate : undefined}
            onChange={(itinerary) => patch({ itinerary })}
          />
        </View>
      </View>

      {/* 备注 */}
      <View className="form-card">
        <Text className="form-card__title">备注</Text>
        <Textarea
          className="textarea"
          value={form.note}
          maxlength={500}
          placeholder="其他想记下的信息，比如酒店、航班…"
          placeholderClass="textarea-placeholder"
          autoHeight
          onInput={(e) => patch({ note: e.detail.value })}
        />
      </View>

      <View className="save-bar">
        <View className="save-bar__btn" onClick={handleSave}>
          <Text>保存规划</Text>
        </View>
      </View>
    </View>
  )
}
