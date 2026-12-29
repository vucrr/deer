import { useState } from 'react'
import Taro, { useLoad } from '@tarojs/taro'
import { View, Text, Input, Textarea, Picker, Switch } from '@tarojs/components'
import { createFood, fetchFood, syncTripFoodBudget, updateFood } from '@/services/food'
import { fetchTrips } from '@/services/trip'
import { deleteFiles } from '@/services/media'
import type { FoodAgain, FoodDish, FoodDishVerdict, FoodDraft, FoodStatus, Trip } from '@/services/types'
import { sync } from '@/utils/sync'
import { todayStr } from '@/utils/date'
import { toNumber, uid } from '@/utils/format'
import { AGAIN_OPTIONS, FLAVOR_TAGS, FOOD_KINDS } from '@/utils/food'
import CoverPicker from '@/components/CoverPicker'
import DestinationPicker from '@/components/DestinationPicker'
import Rating from '@/components/Rating'
import TagPicker from '@/components/TagPicker'
import './edit.less'

interface FoodForm {
  name: string
  province: string
  city: string
  status: FoodStatus
  kind: string
  cover: string
  rating: number
  wantAgain: FoodAgain | ''
  avgPrice: string
  cost: string
  dishes: FoodDish[]
  flavors: string[]
  address: string
  latitude?: number
  longitude?: number
  openHours: string
  queueMinutes: string
  needReserve: boolean
  sourceUrl: string
  note: string
  eatenDate: string
  tripId: string
}

const EMPTY_FORM: FoodForm = {
  name: '',
  province: '',
  city: '',
  status: 'eaten',
  kind: '正餐',
  cover: '',
  rating: 0,
  wantAgain: '',
  avgPrice: '',
  cost: '',
  dishes: [],
  flavors: [],
  address: '',
  openHours: '',
  queueMinutes: '',
  needReserve: false,
  sourceUrl: '',
  note: '',
  eatenDate: todayStr(),
  tripId: '',
}

const VERDICTS: { key: FoodDishVerdict; label: string }[] = [
  { key: 'must', label: '必点' },
  { key: 'avoid', label: '避雷' },
  { key: 'normal', label: '一般' },
]

export default function FoodEdit() {
  const [editingId, setEditingId] = useState('')
  const [originTripId, setOriginTripId] = useState('')
  const [form, setForm] = useState<FoodForm>(EMPTY_FORM)
  const [trips, setTrips] = useState<Trip[]>([])
  const [removedFiles, setRemovedFiles] = useState<string[]>([])
  const [dishDraft, setDishDraft] = useState('')

  const patch = (partial: Partial<FoodForm>) => setForm((prev) => ({ ...prev, ...partial }))

  const loadTrips = () => {
    sync(async () => setTrips(await fetchTrips()), { loading: false })
  }

  const loadFood = (id: string) => {
    sync(async () => {
      const food = await fetchFood(id)
      if (!food) return
      setForm({
        name: food.name || '',
        province: food.province || '',
        city: food.city || '',
        status: food.status === 'wish' ? 'wish' : 'eaten',
        kind: food.kind || '正餐',
        cover: food.cover || '',
        rating: food.rating || 0,
        wantAgain: food.wantAgain || '',
        avgPrice: food.avgPrice ? String(food.avgPrice) : '',
        cost: food.cost ? String(food.cost) : '',
        dishes: food.dishes || [],
        flavors: food.flavors || [],
        address: food.address || '',
        latitude: food.latitude,
        longitude: food.longitude,
        openHours: food.openHours || '',
        queueMinutes: food.queueMinutes ? String(food.queueMinutes) : '',
        needReserve: !!food.needReserve,
        sourceUrl: food.sourceUrl || '',
        note: food.note || '',
        eatenDate: food.eatenDate || todayStr(),
        tripId: food.tripId || '',
      })
      setOriginTripId(food.tripId || '')
    })
  }

  useLoad((options) => {
    const id = options?.id || ''
    loadTrips()
    if (id) {
      setEditingId(id)
      Taro.setNavigationBarTitle({ title: '编辑美食' })
      loadFood(id)
      return
    }
    Taro.setNavigationBarTitle({ title: options?.status === 'wish' ? '添加想吃' : '记一家店' })
    patch({
      status: options?.status === 'wish' ? 'wish' : 'eaten',
      province: options?.province ? decodeURIComponent(options.province) : '',
      city: options?.city ? decodeURIComponent(options.city) : '',
      name: options?.name ? decodeURIComponent(options.name) : '',
      tripId: options?.tripId || '',
    })
  })

  const pickPlace = async () => {
    try {
      const res = await Taro.chooseLocation({})
      patch({
        address: res.address || res.name || '',
        latitude: res.latitude,
        longitude: res.longitude,
        name: form.name || res.name || '',
      })
    } catch (e) {
      // 用户取消选点
    }
  }

  const addDish = () => {
    const name = dishDraft.trim()
    if (!name) return
    patch({ dishes: [...form.dishes, { id: uid(), name, verdict: 'must' }] })
    setDishDraft('')
  }

  const updateDish = (id: string, partial: Partial<FoodDish>) => {
    patch({ dishes: form.dishes.map((d) => (d.id === id ? { ...d, ...partial } : d)) })
  }

  const removeDish = (id: string) => {
    patch({ dishes: form.dishes.filter((d) => d.id !== id) })
  }

  const tripOptions = ['不关联旅行', ...trips.map((t) => `${t.type === 'visited' ? '记录' : '规划'} · ${t.title}`)]
  const tripIndex = form.tripId ? trips.findIndex((t) => t._id === form.tripId) + 1 : 0

  const handleSave = async () => {
    const name = form.name.trim()
    if (!name) {
      Taro.showToast({ title: '请填写店名', icon: 'none' })
      return
    }
    if (!form.province && !form.city) {
      Taro.showToast({ title: '请选择所在城市', icon: 'none' })
      return
    }
    const eaten = form.status === 'eaten'
    const dishes = form.dishes
      .map((d) => ({ ...d, name: d.name.trim() }))
      .filter((d) => d.name)

    const payload: FoodDraft = {
      name,
      province: form.province,
      city: form.city,
      status: form.status,
      kind: form.kind,
      cover: form.cover,
      rating: eaten ? form.rating : 0,
      wantAgain: eaten ? form.wantAgain || undefined : undefined,
      avgPrice: toNumber(form.avgPrice) || undefined,
      cost: eaten ? toNumber(form.cost) || undefined : undefined,
      dishes,
      flavors: form.flavors,
      address: form.address.trim() || undefined,
      latitude: form.latitude,
      longitude: form.longitude,
      openHours: form.openHours.trim() || undefined,
      queueMinutes: toNumber(form.queueMinutes) || undefined,
      needReserve: form.needReserve,
      sourceUrl: form.sourceUrl.trim() || undefined,
      note: form.note.trim() || undefined,
      eatenDate: eaten ? form.eatenDate || todayStr() : undefined,
      tripId: form.tripId || '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }

    const ok = await sync(
      async () => {
        if (editingId) {
          // 编辑时不覆盖创建时间
          const { createdAt: _drop, ...rest } = payload
          await updateFood(editingId, rest)
        } else {
          await createFood(payload)
        }
        // 只有已吃打卡才需要回写餐饮花费；想吃清单不改预算
        const affectedTrips = new Set<string>()
        if (payload.status === 'eaten' && payload.tripId) affectedTrips.add(payload.tripId)
        if (editingId && originTripId) affectedTrips.add(originTripId)
        for (const id of Array.from(affectedTrips)) {
          await syncTripFoodBudget(id)
        }
        return true
      },
      { loading: '保存中', successText: '已保存' },
    )

    if (!ok) return
    if (removedFiles.length) deleteFiles(removedFiles).catch(() => {})
    Taro.navigateBack()
  }

  const eaten = form.status === 'eaten'

  return (
    <View className="page food-edit">
      {/* 基本信息 */}
      <View className="form-card">
        <View className="form-row">
          <Text className="form-row__label">店名</Text>
          <Input
            className="form-row__input"
            value={form.name}
            maxlength={30}
            placeholder="店名 / 摊位名"
            placeholderClass="form-placeholder"
            onInput={(e) => patch({ name: e.detail.value })}
          />
        </View>
        <DestinationPicker
          province={form.province}
          city={form.city}
          onChange={(province, city) => patch({ province, city })}
        />
        <View className="food-edit__seg-wrap">
          <Text className="food-edit__seg-label">状态</Text>
          <View className="seg">
            <View
              className={`seg__item ${eaten ? 'seg__item--active' : ''}`}
              onClick={() => patch({ status: 'eaten' })}
            >
              <Text>已吃打卡</Text>
            </View>
            <View
              className={`seg__item ${form.status === 'wish' ? 'seg__item--active' : ''}`}
              onClick={() => patch({ status: 'wish' })}
            >
              <Text>想吃清单</Text>
            </View>
          </View>
        </View>
        <View className="food-edit__kinds">
          {FOOD_KINDS.map((k) => (
            <Text
              key={k}
              className={`food-edit__kind ${form.kind === k ? 'food-edit__kind--on' : ''}`}
              onClick={() => patch({ kind: k })}
            >
              {k}
            </Text>
          ))}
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

      {/* 已吃信息 */}
      {eaten && (
        <View className="form-card">
          <Text className="form-card__title">吃后感</Text>
          <View className="food-edit__rating">
            <Rating value={form.rating} size="md" onChange={(rating) => patch({ rating })} />
            <Text className="food-edit__rating-text">{form.rating > 0 ? `${form.rating} 分` : '点击星星打分'}</Text>
          </View>
          <View className="food-edit__again">
            {AGAIN_OPTIONS.map((opt) => (
              <Text
                key={opt.key}
                className={`food-edit__again-item ${form.wantAgain === opt.key ? 'food-edit__again-item--on' : ''}`}
                onClick={() => patch({ wantAgain: form.wantAgain === opt.key ? '' : opt.key })}
              >
                {opt.label}
              </Text>
            ))}
          </View>
          <View className="form-row">
            <Text className="form-row__label">人均</Text>
            <Input
              className="form-row__input"
              type="number"
              maxlength={7}
              value={form.avgPrice}
              placeholder="0"
              placeholderClass="form-placeholder"
              onInput={(e) => patch({ avgPrice: e.detail.value })}
            />
            <Text className="food-edit__unit">元</Text>
          </View>
          <View className="form-row">
            <Text className="form-row__label">这顿花了</Text>
            <Input
              className="form-row__input"
              type="number"
              maxlength={7}
              value={form.cost}
              placeholder="可不填"
              placeholderClass="form-placeholder"
              onInput={(e) => patch({ cost: e.detail.value })}
            />
            <Text className="food-edit__unit">元</Text>
          </View>
          <View className="food-edit__tip-row">
            <Text className="food-edit__tip">关联记录时，实付金额会汇总进餐饮花费</Text>
          </View>
          <Picker mode="date" value={form.eatenDate || todayStr()} onChange={(e) => patch({ eatenDate: e.detail.value })}>
            <View className="form-row">
              <Text className="form-row__label">打卡日期</Text>
              <Text className="form-row__value">{form.eatenDate || todayStr()}</Text>
              <Text className="form-row__arrow">›</Text>
            </View>
          </Picker>
        </View>
      )}

      {/* 菜品与点菜笔记 */}
      <View className="form-card">
        <Text className="form-card__title">{eaten ? '菜品打卡' : '必吃菜'}</Text>
        <Text className="form-card__tip">标记必点 / 避雷，二刷时直接看这一份</Text>
        <View className="form-card__body">
          {form.dishes.map((dish) => (
            <View className="food-edit__dish" key={dish.id}>
              <Input
                className="food-edit__dish-input"
                value={dish.name}
                maxlength={20}
                placeholder="菜名"
                placeholderClass="form-placeholder"
                onInput={(e) => updateDish(dish.id, { name: e.detail.value })}
              />
              <View className="food-edit__dish-verdicts">
                {VERDICTS.map((v) => (
                  <Text
                    key={v.key}
                    className={`food-edit__verdict ${dish.verdict === v.key ? 'food-edit__verdict--on' : ''}`}
                    onClick={() => updateDish(dish.id, { verdict: v.key })}
                  >
                    {v.label}
                  </Text>
                ))}
              </View>
              <View className="food-edit__dish-remove" onClick={() => removeDish(dish.id)}>
                <Text className="food-edit__dish-remove-icon">×</Text>
              </View>
            </View>
          ))}
          <View className="food-edit__dish-add">
            <Input
              className="food-edit__dish-draft"
              value={dishDraft}
              maxlength={20}
              placeholder="添加菜名，如：招牌牛肉面"
              placeholderClass="form-placeholder"
              onInput={(e) => setDishDraft(e.detail.value)}
              onConfirm={addDish}
            />
            <View className="food-edit__dish-add-btn" onClick={addDish}>
              <Text className="food-edit__dish-add-text">添加</Text>
            </View>
          </View>
        </View>
      </View>

      {/* 口味标签 */}
      <View className="form-card">
        <Text className="form-card__title">口味标签</Text>
        <Text className="form-card__tip">会汇总成你的口味画像</Text>
        <View className="form-card__body">
          <TagPicker value={form.flavors} presets={FLAVOR_TAGS} onChange={(flavors) => patch({ flavors })} />
        </View>
      </View>

      {/* 点菜笔记 */}
      <View className="form-card">
        <Text className="form-card__title">点菜笔记</Text>
        <View className="form-row">
          <Text className="form-row__label">营业时间</Text>
          <Input
            className="form-row__input"
            value={form.openHours}
            maxlength={30}
            placeholder="如 11:00-14:00 / 17:00-22:00"
            placeholderClass="form-placeholder"
            onInput={(e) => patch({ openHours: e.detail.value })}
          />
        </View>
        <View className="form-row">
          <Text className="form-row__label">排队分钟</Text>
          <Input
            className="form-row__input"
            type="number"
            maxlength={4}
            value={form.queueMinutes}
            placeholder="可不填"
            placeholderClass="form-placeholder"
            onInput={(e) => patch({ queueMinutes: e.detail.value })}
          />
        </View>
        <View className="form-row">
          <Text className="form-row__label">需要预约</Text>
          <Text className="food-edit__row-tip">部分老店 / 热门店建议提前订位</Text>
          <Switch checked={form.needReserve} color="#00C8C8" onChange={(e) => patch({ needReserve: e.detail.value })} />
        </View>
        <View className="form-row">
          <Text className="form-row__label">地址</Text>
          <Input
            className="form-row__input"
            value={form.address}
            maxlength={60}
            placeholder="可手填或地图选点"
            placeholderClass="form-placeholder"
            onInput={(e) => patch({ address: e.detail.value, latitude: undefined, longitude: undefined })}
          />
          <Text className="food-edit__pick" onClick={pickPlace}>
            地图
          </Text>
        </View>
        <View className="form-row">
          <Text className="form-row__label">来源链接</Text>
          <Input
            className="form-row__input"
            value={form.sourceUrl}
            maxlength={200}
            placeholder="小红书 / 点评链接，可选"
            placeholderClass="form-placeholder"
            onInput={(e) => patch({ sourceUrl: e.detail.value })}
          />
        </View>
      </View>

      {/* 关联旅行 */}
      <View className="form-card">
        <Text className="form-card__title">关联旅行</Text>
        <Text className="form-card__tip">关联后，美食会出现在这趟旅行详情里，方便一起回看</Text>
        <Picker
          mode="selector"
          range={tripOptions}
          value={Math.max(0, tripIndex)}
          onChange={(e) => {
            const idx = Number(e.detail.value)
            patch({ tripId: idx > 0 ? trips[idx - 1]?._id || '' : '' })
          }}
        >
          <View className="form-row">
            <Text className="form-row__label">选择旅行</Text>
            <Text className={`form-row__value ${form.tripId ? '' : 'form-row__value--placeholder'}`}>
              {form.tripId ? tripOptions[tripIndex] || '不关联旅行' : '不关联旅行'}
            </Text>
            <Text className="form-row__arrow">›</Text>
          </View>
        </Picker>
      </View>

      {/* 备注 */}
      <View className="form-card">
        <Text className="form-card__title">备注</Text>
        <Textarea
          className="textarea"
          value={form.note}
          maxlength={500}
          placeholder="记下当时的味道、环境、避坑提醒…"
          placeholderClass="textarea-placeholder"
          autoHeight
          onInput={(e) => patch({ note: e.detail.value })}
        />
      </View>

      <View className="save-bar">
        <View className="save-bar__btn" onClick={handleSave}>
          <Text>{editingId ? '保存修改' : '保存美食'}</Text>
        </View>
      </View>
    </View>
  )
}
