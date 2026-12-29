import { useEffect, useRef, useState } from 'react'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { View, Text, Textarea, Picker, Image } from '@tarojs/components'
import { fetchTrip, updateTrip } from '@/services/trip'
import { fetchUser } from '@/services/user'
import { fetchFamily } from '@/services/family'
import { deleteFiles, uploadFile } from '@/services/media'
import { DEFAULT_PROFILE, type DiaryItem, type Trip } from '@/services/types'
import { sync } from '@/utils/sync'
import { diffDays, todayStr, tripDays } from '@/utils/date'
import { uid } from '@/utils/format'
import Empty from '@/components/Empty'
import './index.less'

function dayLabel(trip: Trip | null, date?: string): string {
  if (!trip || !trip.startDate || !date) return ''
  const diff = diffDays(trip.startDate, date)
  if (diff < 0 || diff >= tripDays(trip.startDate, trip.endDate)) return ''
  return `第 ${diff + 1} 天`
}

export default function DiaryPage() {
  const router = useRouter()
  const tripId = router.params.tripId || ''
  const [trip, setTrip] = useState<Trip | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [date, setDate] = useState(todayStr())
  const [text, setText] = useState('')
  const [audio, setAudio] = useState<{ fileID: string; duration: number } | null>(null)
  const [recording, setRecording] = useState(false)
  const [recordSec, setRecordSec] = useState(0)
  const [playingId, setPlayingId] = useState('')

  const recorderRef = useRef<any>(null)
  const timerRef = useRef<any>(null)
  const audioCtxRef = useRef<any>(null)
  const authorRef = useRef({ name: DEFAULT_PROFILE.nickname, avatar: '', openid: '' })

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  const stopAudio = () => {
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.stop()
        audioCtxRef.current.destroy()
      } catch (e) {
        // 忽略停止失败
      }
      audioCtxRef.current = null
    }
    setPlayingId('')
  }

  const setupRecorder = () => {
    if (recorderRef.current) return recorderRef.current
    const manager = Taro.getRecorderManager()
    manager.onStart(() => {
      setRecording(true)
      setRecordSec(0)
      clearTimer()
      timerRef.current = setInterval(() => setRecordSec((s) => s + 1), 1000)
    })
    manager.onStop((res: any) => {
      clearTimer()
      setRecording(false)
      const duration = Math.max(1, Math.round((res.duration || 0) / 1000))
      sync(
        async () => {
          const fileID = await uploadFile(res.tempFilePath, 'trips/voice')
          return { fileID, duration }
        },
        { loading: '处理语音中' },
      ).then((result) => {
        if (result) setAudio(result)
      })
    })
    manager.onError(() => {
      clearTimer()
      setRecording(false)
      Taro.showToast({ title: '录音失败，请检查麦克风权限', icon: 'none' })
    })
    recorderRef.current = manager
    return manager
  }

  useEffect(() => {
    return () => {
      clearTimer()
      if (audioCtxRef.current) {
        try {
          audioCtxRef.current.destroy()
        } catch (e) {
          // 忽略销毁失败
        }
      }
      const manager = recorderRef.current
      if (manager) {
        // 先解绑回调再停止，避免卸载时触发 onStop/onError 弹提示
        if (typeof manager.offStop === 'function') manager.offStop()
        if (typeof manager.offError === 'function') manager.offError()
        if (typeof manager.offStart === 'function') manager.offStart()
        try {
          manager.stop()
        } catch (e) {
          // 页面卸载时停止录音
        }
      }
    }
  }, [])

  const load = (id: string) => {
    sync(async () => {
      const [tripData, profile, family] = await Promise.all([fetchTrip(id), fetchUser(), fetchFamily()])
      setTrip(tripData)
      const display = profile || DEFAULT_PROFILE
      authorRef.current = {
        name: display.nickname,
        avatar: display.avatarUrl || '',
        openid: family.openid,
      }
      setLoaded(true)
    })
  }

  useDidShow(() => {
    if (tripId) load(tripId)
    else setLoaded(true)
  })

  const startRecord = () => {
    if (recording) {
      recorderRef.current?.stop()
      return
    }
    if (audio) {
      // 重新录制前清掉旧语音
      if (audio.fileID) deleteFiles([audio.fileID]).catch(() => {})
      setAudio(null)
    }
    const manager = setupRecorder()
    try {
      manager.start({
        duration: 60000,
        format: 'mp3',
        sampleRate: 16000,
        numberOfChannels: 1,
        encodeBitRate: 48000,
      })
    } catch (e) {
      Taro.showToast({ title: '无法开始录音', icon: 'none' })
    }
  }

  const removeAudio = () => {
    if (recording) {
      recorderRef.current?.stop()
    }
    if (audio?.fileID) deleteFiles([audio.fileID]).catch(() => {})
    setAudio(null)
  }

  const togglePlay = (id: string, src?: string) => {
    if (!src) return
    if (playingId === id) {
      stopAudio()
      return
    }
    stopAudio()
    sync(
      async () => {
        if (src.startsWith('cloud://')) {
          const res = await Taro.cloud.getTempFileURL({ fileList: [src] })
          return res.fileList?.[0]?.tempFileURL || ''
        }
        return src
      },
      { loading: false },
    ).then((url) => {
      if (!url) {
        Taro.showToast({ title: '语音加载失败', icon: 'none' })
        return
      }
      const ctx = Taro.createInnerAudioContext()
      ctx.src = url
      ctx.onEnded(() => {
        setPlayingId('')
      })
      ctx.onError(() => {
        setPlayingId('')
        Taro.showToast({ title: '语音播放失败', icon: 'none' })
      })
      ctx.play()
      audioCtxRef.current = ctx
      setPlayingId(id)
    })
  }

  const handleSave = async () => {
    if (!trip) return
    const content = text.trim()
    if (!content && !audio) {
      Taro.showToast({ title: '写一句话或录段语音吧', icon: 'none' })
      return
    }
    const item: DiaryItem = {
      id: uid(),
      date: date || todayStr(),
      text: content || undefined,
      audio: audio?.fileID,
      duration: audio?.duration,
      authorOpenid: authorRef.current.openid,
      authorName: authorRef.current.name,
      authorAvatar: authorRef.current.avatar || undefined,
      createdAt: Date.now(),
    }
    const ok = await sync(
      async () => {
        const nextDiaries = [...(trip.diaries || []), item]
        await updateTrip(trip._id, { diaries: nextDiaries, updatedAt: Date.now() })
        setTrip({ ...trip, diaries: nextDiaries })
        return true
      },
      { loading: '保存中', successText: '已记下' },
    )
    if (ok) {
      setText('')
      setAudio(null)
      setDate(todayStr())
    }
  }

  const removeDiary = async (item: DiaryItem) => {
    if (!trip) return
    const res = await Taro.showModal({
      title: '删除这条日记',
      content: '删除后无法恢复，确定删除吗？',
      confirmText: '删除',
      confirmColor: '#D9574D',
      cancelText: '取消',
    })
    if (!res.confirm) return
    const nextDiaries = (trip.diaries || []).filter((d) => d.id !== item.id)
    const ok = await sync(
      async () => {
        await updateTrip(trip._id, { diaries: nextDiaries, updatedAt: Date.now() })
        if (item.audio) await deleteFiles([item.audio])
        setTrip({ ...trip, diaries: nextDiaries })
        return true
      },
      { loading: '删除中', successText: '已删除' },
    )
    if (ok && playingId === item.id) stopAudio()
  }

  const diaries = [...(trip?.diaries || [])].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))

  return (
    <View className="page diary">
      {loaded && !trip ? (
        <Empty title="没有找到这趟旅行" desc="可能已经被删除了" />
      ) : (
        <>
          <View className="card diary__composer">
            <Text className="diary__composer-title">写一句 / 录一段</Text>
            <Picker mode="date" value={date || todayStr()} onChange={(e) => setDate(e.detail.value)}>
              <View className="diary__date-row">
                <Text className="diary__date-label">日期</Text>
                <Text className="diary__date-value">
                  {date || todayStr()}
                  {dayLabel(trip, date) ? ` · ${dayLabel(trip, date)}` : ''}
                </Text>
                <Text className="diary__date-arrow">›</Text>
              </View>
            </Picker>
            <Textarea
              className="textarea diary__textarea"
              value={text}
              maxlength={200}
              placeholder="今天最想记下的一句话…"
              placeholderClass="textarea-placeholder"
              autoHeight
              onInput={(e) => setText(e.detail.value)}
            />

            <View className="diary__voice-row">
              <View
                className={`diary__voice-btn ${recording ? 'diary__voice-btn--recording' : ''}`}
                onClick={startRecord}
              >
                <Text className="diary__voice-btn-text">
                  {recording ? `● 录音中 ${recordSec}″ 点击停止` : audio ? `🎙 已录 ${audio.duration}″ · 点此重录` : '🎙 点击录一段语音（最长 60 秒）'}
                </Text>
              </View>
              {!!audio && !recording && (
                <Text className="diary__voice-remove" onClick={removeAudio}>
                  移除
                </Text>
              )}
            </View>

            <View className="diary__save" onClick={handleSave}>
              <Text className="diary__save-text">保存日记</Text>
            </View>
          </View>

          {diaries.length === 0 ? (
            loaded ? <Empty title="还没有日记" desc="每天一句，回去看时会想起当时的细节" /> : null
          ) : (
            <View className="diary__list">
              {diaries.map((item) => (
                <View className="card diary__item" key={item.id}>
                  <View className="diary__item-head">
                    {item.authorAvatar ? (
                      <Image className="diary__avatar" src={item.authorAvatar} mode="aspectFill" />
                    ) : (
                      <View className="diary__avatar diary__avatar--fallback">
                        <Text className="diary__avatar-emoji">🦌</Text>
                      </View>
                    )}
                    <Text className="diary__item-author">{item.authorName || '家人'}</Text>
                    <Text className="diary__item-date">
                      {item.date?.replace(/-/g, '.')}
                      {dayLabel(trip, item.date) ? ` · ${dayLabel(trip, item.date)}` : ''}
                    </Text>
                    <Text className="diary__item-del" onClick={() => removeDiary(item)}>
                      删除
                    </Text>
                  </View>
                  {!!item.text && <Text className="diary__item-text">{item.text}</Text>}
                  {!!item.audio && (
                    <View className="diary__audio-row" onClick={() => togglePlay(item.id, item.audio)}>
                      <View className="diary__audio-play">
                        <Text className="diary__audio-play-text">{playingId === item.id ? '❚❚' : '▶'}</Text>
                      </View>
                      <Text className="diary__audio-label">
                        {playingId === item.id ? '正在播放语音…' : `语音日记 · ${item.duration || 0}″`}
                      </Text>
                    </View>
                  )}
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </View>
  )
}
