import { useState } from 'react'
import Taro, { useLoad } from '@tarojs/taro'
import { View, Text, Textarea } from '@tarojs/components'
import { fetchTrip, updateTrip } from '@/services/trip'
import { fetchUser } from '@/services/user'
import { fetchFamily } from '@/services/family'
import { deleteFiles } from '@/services/media'
import { DEFAULT_PROFILE, type Trip, type TripContribution, type TripMedia } from '@/services/types'
import { sync } from '@/utils/sync'
import { addDays, formatDot, tripDays } from '@/utils/date'
import { uid } from '@/utils/format'
import MediaUploader from '@/components/MediaUploader'
import './edit.less'

export default function EntryEdit() {
  const [tripId, setTripId] = useState('')
  const [trip, setTrip] = useState<Trip | null>(null)
  const [authorName, setAuthorName] = useState(DEFAULT_PROFILE.nickname)
  const [authorAvatar, setAuthorAvatar] = useState('')
  const [openid, setOpenid] = useState('')
  const [day, setDay] = useState(0)
  const [text, setText] = useState('')
  const [media, setMedia] = useState<TripMedia[]>([])

  const load = (id: string) => {
    sync(async () => {
      const [tripData, profile, family] = await Promise.all([fetchTrip(id), fetchUser(), fetchFamily()])
      setTrip(tripData)
      const display = profile || DEFAULT_PROFILE
      setAuthorName(display.nickname)
      setAuthorAvatar(display.avatarUrl || '')
      setOpenid(family.openid)
    })
  }

  useLoad((options) => {
    const id = options?.tripId || ''
    const initialDay = Math.max(0, Number(options?.day) || 0)
    setTripId(id)
    setDay(initialDay)
    if (id) load(id)
  })

  const dayCount = Math.max(
    1,
    trip?.itinerary?.length || 0,
    trip?.startDate ? tripDays(trip.startDate, trip.endDate) : 1,
  )

  const handleSave = async () => {
    if (!trip || !tripId) return
    const content = text.trim()
    if (!content && !media.length) {
      Taro.showToast({ title: '写点什么或加张照片吧', icon: 'none' })
      return
    }
    const entry: TripContribution = {
      id: uid(),
      authorOpenid: openid,
      authorName: authorName || DEFAULT_PROFILE.nickname,
      authorAvatar: authorAvatar || undefined,
      day: day > 0 ? day : undefined,
      text: content || undefined,
      media,
      createdAt: Date.now(),
    }
    const ok = await sync(
      async () => {
        await updateTrip(tripId, {
          entries: [...(trip.entries || []), entry],
          updatedAt: Date.now(),
        })
        return true
      },
      { loading: '保存中', successText: '已补充' },
    )
    if (ok) Taro.navigateBack()
  }

  return (
    <View className="page entry-edit">
      <View className="card entry-edit__who">
        <Text className="entry-edit__who-text">以「{authorName}」的身份补充这趟旅行的照片和故事</Text>
      </View>

      <View className="form-card">
        <Text className="form-card__title">第几天</Text>
        <View className="entry-edit__days">
          <Text
            className={`entry-edit__day ${day === 0 ? 'entry-edit__day--on' : ''}`}
            onClick={() => setDay(0)}
          >
            不指定
          </Text>
          {Array.from({ length: dayCount }).map((_, i) => {
            const d = i + 1
            const date = trip?.startDate ? addDays(trip.startDate, i) : ''
            return (
              <Text
                key={d}
                className={`entry-edit__day ${day === d ? 'entry-edit__day--on' : ''}`}
                onClick={() => setDay(d)}
              >
                第 {d} 天{date ? ` · ${formatDot(date).slice(5)}` : ''}
              </Text>
            )
          })}
        </View>
      </View>

      <View className="form-card">
        <Text className="form-card__title">想说的话</Text>
        <Textarea
          className="textarea"
          value={text}
          maxlength={1000}
          placeholder="补充当时的感受、家人的小故事、照片说明…"
          placeholderClass="textarea-placeholder"
          autoHeight
          onInput={(e) => setText(e.detail.value)}
        />
      </View>

      <View className="form-card">
        <Text className="form-card__title">照片</Text>
        <Text className="form-card__tip">最多 6 张，大家都能在家庭共享的旅行记录里看到</Text>
        <View className="form-card__body">
          <MediaUploader
            value={media}
            maxImages={6}
            maxVideos={0}
            onChange={(next, removed) => {
              setMedia(next)
              if (removed?.length) deleteFiles(removed).catch(() => {})
            }}
          />
        </View>
      </View>

      <View className="save-bar">
        <View className="save-bar__btn" onClick={handleSave}>
          <Text>保存补充</Text>
        </View>
      </View>
    </View>
  )
}
