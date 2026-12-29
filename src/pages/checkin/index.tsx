import { useState } from 'react'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { View, Text, Input, Map, Image } from '@tarojs/components'
import { fetchTrip, updateTrip } from '@/services/trip'
import { deleteFiles } from '@/services/media'
import type { CheckinItem, Trip } from '@/services/types'
import { sync } from '@/utils/sync'
import { uid } from '@/utils/format'
import CoverPicker from '@/components/CoverPicker'
import Empty from '@/components/Empty'
import './index.less'

function timeText(ts?: number): string {
  if (!ts) return ''
  const d = new Date(ts)
  const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function Checkin() {
  const router = useRouter()
  const tripId = router.params.tripId || ''
  const [trip, setTrip] = useState<Trip | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [place, setPlace] = useState<{ name: string; address: string; latitude: number; longitude: number } | null>(null)
  const [note, setNote] = useState('')
  const [photo, setPhoto] = useState('')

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

  const checkins = trip?.checkins || []

  const pickPlace = async () => {
    try {
      const res = await Taro.chooseLocation({})
      setPlace({
        name: res.name || '打卡点',
        address: res.address || '',
        latitude: res.latitude,
        longitude: res.longitude,
      })
    } catch (e) {
      // 用户取消选点
    }
  }

  const submit = async () => {
    if (!trip) return
    if (!place) {
      Taro.showToast({ title: '先选择一个打卡地点', icon: 'none' })
      return
    }
    const item: CheckinItem = {
      id: uid(),
      name: place.name,
      address: place.address,
      latitude: place.latitude,
      longitude: place.longitude,
      note: note.trim() || undefined,
      photo: photo || undefined,
      createdAt: Date.now(),
    }
    const next = [item, ...checkins]
    const ok = await sync(
      async () => {
        await updateTrip(trip._id, { checkins: next, updatedAt: Date.now() })
        setTrip({ ...trip, checkins: next })
        return true
      },
      { loading: '打卡中', successText: '打卡成功' },
    )
    if (ok) {
      setPlace(null)
      setNote('')
      setPhoto('')
      setFormOpen(false)
    }
  }

  const removeCheckin = async (item: CheckinItem) => {
    if (!trip) return
    const res = await Taro.showModal({
      title: '删除打卡',
      content: `确定删除「${item.name}」这条打卡吗？`,
      confirmText: '删除',
      confirmColor: '#D9574D',
      cancelText: '取消',
    })
    if (!res.confirm) return
    const next = checkins.filter((c) => c.id !== item.id)
    const ok = await sync(
      async () => {
        await updateTrip(trip._id, { checkins: next, updatedAt: Date.now() })
        if (item.photo) await deleteFiles([item.photo])
        setTrip({ ...trip, checkins: next })
        return true
      },
      { loading: '删除中', successText: '已删除' },
    )
    if (ok && !next.length) setFormOpen(false)
  }

  const openMap = (item: CheckinItem) => {
    Taro.openLocation({
      latitude: item.latitude,
      longitude: item.longitude,
      name: item.name,
      address: item.address || '',
      scale: 16,
    })
  }

  const mapItems = checkins.filter((c) => c.latitude && c.longitude)
  const center = mapItems[0]

  return (
    <View className="page checkin">
      {loaded && !trip ? (
        <Empty title="没有找到这趟旅行" desc="可能已经被删除了" />
      ) : (
        <>
          {mapItems.length > 0 && (
            <View className="card checkin__map-card">
              <Map
                className="checkin__map"
                latitude={center.latitude}
                longitude={center.longitude}
                scale={12}
                onError={() => {}}
                markers={
                  mapItems.map((c, i) => ({
                    id: i + 1,
                    latitude: c.latitude,
                    longitude: c.longitude,
                    title: c.name,
                    iconPath: '/assets/map-pin.png',
                    width: 26,
                    height: 26,
                    callout: { content: c.name, display: 'BYCLICK', padding: 6, borderRadius: 8, fontSize: 11 },
                  })) as any
                }
                onMarkerTap={(e) => {
                  const idx = Number((e as any).detail?.markerId) - 1
                  const item = mapItems[idx]
                  if (item) openMap(item)
                }}
              />
              <Text className="checkin__map-tip">已点亮 {mapItems.length} 个打卡点</Text>
            </View>
          )}

          {trip && (
            <View className="card checkin__add-card">
              {!formOpen ? (
                <View className="checkin__add-trigger" onClick={() => setFormOpen(true)}>
                  <Text className="checkin__add-trigger-text">📍 打个卡，记下此刻的位置</Text>
                  <Text className="checkin__add-trigger-arrow">＋</Text>
                </View>
              ) : (
                <View className="checkin__form">
                  <View className="checkin__form-head">
                    <Text className="checkin__form-title">新增位置打卡</Text>
                    <Text className="checkin__form-cancel" onClick={() => setFormOpen(false)}>
                      收起
                    </Text>
                  </View>
                  <View className="checkin__place" onClick={pickPlace}>
                    <Text className={`checkin__place-text ${place ? '' : 'checkin__place-text--placeholder'}`}>
                      {place ? `${place.name}${place.address ? ` · ${place.address}` : ''}` : '选择打卡地点（地图选点）'}
                    </Text>
                    <Text className="checkin__place-arrow">›</Text>
                  </View>
                  <Input
                    className="checkin__note-input"
                    value={note}
                    maxlength={60}
                    placeholder="写一句此刻的感受（可选）"
                    placeholderClass="checkin__placeholder"
                    onInput={(e) => setNote(e.detail.value)}
                  />
                  <View className="checkin__photo">
                    <CoverPicker value={photo || undefined} onChange={(id) => setPhoto(id || '')} />
                  </View>
                  <View className="checkin__submit" onClick={submit}>
                    <Text className="checkin__submit-text">完成打卡</Text>
                  </View>
                </View>
              )}
            </View>
          )}

          {checkins.length === 0 ? (
            loaded ? (
              <Empty title="还没有位置打卡" desc="到过的地方打个卡，地图上会留下一个个点" />
            ) : null
          ) : (
            <View className="checkin__list">
              {checkins.map((item) => (
                <View className="card checkin__item" key={item.id}>
                  {!!item.photo && (
                    <Image
                      className="checkin__photo-img"
                      src={item.photo}
                      mode="aspectFill"
                      onClick={() => Taro.previewImage({ urls: [item.photo!] })}
                    />
                  )}
                  <View className="checkin__item-body">
                    <View className="checkin__item-top">
                      <Text className="checkin__item-name">📍 {item.name}</Text>
                      <Text className="checkin__item-time">{timeText(item.createdAt)}</Text>
                    </View>
                    {!!item.address && (
                      <Text className="checkin__item-address" onClick={() => openMap(item)}>
                        {item.address}
                      </Text>
                    )}
                    {!!item.note && <Text className="checkin__item-note">{item.note}</Text>}
                    <View className="checkin__item-actions">
                      <Text className="checkin__item-action" onClick={() => openMap(item)}>
                        导航过去
                      </Text>
                      <Text className="checkin__item-action checkin__item-action--danger" onClick={() => removeCheckin(item)}>
                        删除
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </View>
  )
}
