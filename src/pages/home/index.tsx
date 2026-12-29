import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { View, Text, Image, Input, Button, ScrollView } from '@tarojs/components'
import { fetchTrips } from '@/services/trip'
import { fetchUser, saveUser } from '@/services/user'
import { fetchFoods } from '@/services/food'
import { fetchFamily, updateMemberProfile, type FamilyInfo } from '@/services/family'
import { uploadFile } from '@/services/media'
import { MEMORY_MESSAGE_TEMPLATE_ID } from '@/config'
import { DEFAULT_PROFILE, type FoodEntry, type Trip, type UserProfile } from '@/services/types'
import { sync } from '@/utils/sync'
import { PROVINCE_TOTAL, budgetTotals, getStats } from '@/utils/stats'
import { isOngoingTrip, todayStr, tripDays } from '@/utils/date'
import { moneyText } from '@/utils/format'
import { getFoodStats } from '@/utils/food'
import { nextAnniversary, todayMemory } from '@/utils/memory'
import { planCountdown, planDateText, sortPlans, sortRecords } from '@/utils/trip-view'
import Cover from '@/components/Cover'
import Empty from '@/components/Empty'
import './index.less'

interface ProfileDraft {
  avatarUrl: string
  nickname: string
  motto: string
}

export default function Home() {
  const [trips, setTrips] = useState<Trip[] | null>(null)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [foods, setFoods] = useState<FoodEntry[]>([])
  const [familyInfo, setFamilyInfo] = useState<FamilyInfo | null>(null)
  const [viewMode, setViewMode] = useState<'family' | 'mine'>('family')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [draft, setDraft] = useState<ProfileDraft>({ avatarUrl: '', nickname: '', motto: '' })

  const loadTrips = () => sync(async () => setTrips(await fetchTrips()))
  const loadProfile = () => sync(async () => setProfile(await fetchUser()))
  const loadFoods = () => sync(async () => setFoods(await fetchFoods()), { loading: false })
  const loadFamily = () => sync(async () => setFamilyInfo(await fetchFamily()), { loading: false })

  useDidShow(() => {
    Taro.eventCenter.trigger('tabBarSync', 'pages/home/index')
    loadTrips()
    loadProfile()
    loadFoods()
    loadFamily()
  })

  const family = familyInfo?.family || null
  const openid = familyInfo?.openid || ''
  const effectiveView = family ? viewMode : 'family'
  const allTrips = trips || []
  const list = effectiveView === 'mine' ? allTrips.filter((t) => t._openid === openid) : allTrips
  const viewFoods = effectiveView === 'mine' ? foods.filter((f) => f._openid === openid) : foods
  const stats = getStats(list)
  const foodStats = getFoodStats(viewFoods)
  const memory = todayMemory(list, viewFoods)
  const display = profile || DEFAULT_PROFILE
  const displayName = display.nickname?.trim() || DEFAULT_PROFILE.nickname
  const displayMotto = display.motto?.trim() || DEFAULT_PROFILE.motto

  const plannedTrips = sortPlans(list.filter((t) => t.type === 'planned'))
  const today = todayStr()
  const nextTrip =
    plannedTrips.find((t) => isOngoingTrip(t.startDate, t.endDate) || (t.startDate || '') >= today) || plannedTrips[0]
  const nextCountdown = nextTrip ? planCountdown(nextTrip) : ''
  const nextBudget = budgetTotals(nextTrip?.budget)
  const nextBudgetPct = nextBudget.planned > 0 ? Math.min(100, Math.round((nextBudget.actual / nextBudget.planned) * 100)) : 0
  const nextChecklist = nextTrip?.checklist || []
  const nextChecklistDone = nextChecklist.filter((it) => it.done).length
  const nextChecklistPct = nextChecklist.length ? Math.round((nextChecklistDone / nextChecklist.length) * 100) : 0

  const recent = sortRecords(list.filter((t) => t.type === 'visited')).slice(0, 3)

  const openSheet = () => {
    setDraft({
      avatarUrl: display.avatarUrl || '',
      nickname: display.nickname || '',
      motto: display.motto || '',
    })
    setSheetOpen(true)
  }

  const handleWechatProfile = () => {
    // 点击头像走微信资料授权，一次拿到昵称和头像；用户取消时保留原内容，仍可手动填写/选头像
    Taro.getUserProfile({ desc: '用于展示你的昵称和头像' })
      .then((res) => {
        const info = res.userInfo || ({} as any)
        const wxNickname = String(info.nickName || '').trim()
        const wxAvatar = String(info.avatarUrl || '').trim()
        setDraft((prev) => ({
          ...prev,
          // 新版微信可能返回默认的“微信用户”，这时不覆盖已经填写的昵称
          nickname: wxNickname && wxNickname !== '微信用户' ? wxNickname : prev.nickname,
          avatarUrl: wxAvatar || prev.avatarUrl,
        }))
      })
      .catch(() => {
        Taro.showToast({ title: '未获取到微信资料，可手动填写或选头像', icon: 'none' })
      })
  }

  const saveProfile = async () => {
    const nickname = draft.nickname.trim() || DEFAULT_PROFILE.nickname
    const motto = draft.motto.trim() || DEFAULT_PROFILE.motto
    const ok = await sync(
      async () => {
        let avatarUrl = draft.avatarUrl
        if (avatarUrl && !avatarUrl.startsWith('cloud://') && !avatarUrl.startsWith('http')) {
          avatarUrl = await uploadFile(avatarUrl, 'user/avatar')
        }
        const next: UserProfile = { _id: profile?._id, nickname, motto, avatarUrl }
        await saveUser(next)
        // 同步更新家庭里的成员昵称/头像，未加入家庭时云函数直接返回成功
        await updateMemberProfile({ nickname, avatarUrl })
        setProfile(next)
        return true
      },
      { loading: '保存中', successText: '已保存' },
    )
    if (ok) setSheetOpen(false)
  }

  const openFootprint = () => Taro.navigateTo({ url: '/pages/footprint/index' })

  const openMemory = () => {
    if (!memory) return
    if (memory.kind === 'food') Taro.navigateTo({ url: `/pages/food/detail?id=${memory.id}` })
    else Taro.navigateTo({ url: `/pages/record/detail?id=${memory.id}` })
  }

  const subscribeMemory = () => {
    if (!memory) return
    if (!MEMORY_MESSAGE_TEMPLATE_ID) {
      Taro.showToast({ title: '订阅消息模板待配置，先在「那年今日」里看回忆', icon: 'none' })
      return
    }
    sync(
      async () => {
        // Taro 4 的类型把订阅消息选项声明成 entityIds，微信端实际参数是 tmplIds
        const res = await Taro.requestSubscribeMessage({
          tmplIds: [MEMORY_MESSAGE_TEMPLATE_ID],
        } as unknown as Parameters<typeof Taro.requestSubscribeMessage>[0])
        if (res[MEMORY_MESSAGE_TEMPLATE_ID] !== 'accept') return false
        // 授权通过后把待推送任务交给云函数，到下一个纪念日当天发送
        const result = await Taro.cloud.callFunction({
          name: 'memoryPush',
          data: {
            action: 'subscribe',
            type: 'memory',
            sendDate: nextAnniversary(memory.date),
            title: `那年今日 · ${memory.title}`,
            startDate: memory.date,
            destination: memory.place,
            content: memory.content,
            page: memory.page,
          },
        })
        if (!(result.result as any)?.ok) throw new Error('subscribe task failed')
        return true
      },
      { loading: '保存提醒中' },
    ).then((accepted) => {
      if (accepted) Taro.showToast({ title: '已开启，纪念日当天提醒你', icon: 'none' })
    })
  }

  const goPlanDetail = (id: string) => Taro.navigateTo({ url: `/pages/plan/detail?id=${id}` })
  const goRecordDetail = (id: string) => Taro.navigateTo({ url: `/pages/record/detail?id=${id}` })
  const goPlanEdit = () => Taro.navigateTo({ url: '/pages/plan/edit' })
  const goRecordEdit = () => Taro.navigateTo({ url: '/pages/record/edit' })
  const goPlanTab = () => Taro.switchTab({ url: '/pages/plan/index' })
  const goRecordTab = () => Taro.switchTab({ url: '/pages/record/index' })
  const goFoodTab = () => Taro.switchTab({ url: '/pages/food/index' })
  const goFoodEdit = () => Taro.navigateTo({ url: '/pages/food/edit' })
  const goFamily = () => Taro.navigateTo({ url: '/pages/family/index' })
  const goReport = () => Taro.navigateTo({ url: '/pages/report/index' })
  const goToday = (id: string) => Taro.navigateTo({ url: `/pages/today/index?tripId=${id}` })

  return (
    <View className="page page--tab home">
      {/* 个人信息 */}
      <View className="home__profile">
        <View className="home__avatar-trigger" onClick={openSheet}>
          {display.avatarUrl ? (
            <Image className="home__avatar" src={display.avatarUrl} mode="aspectFill" />
          ) : (
            <View className="home__avatar home__avatar--fallback">
              <Text className="home__avatar-emoji">🦌</Text>
            </View>
          )}
        </View>
        <View className="home__who" onClick={openSheet}>
          <Text className="home__name">{displayName}</Text>
          <Text className="home__motto">{displayMotto}</Text>
        </View>
        <View className="home__setting" onClick={openSheet}>
          <Text className="home__setting-icon">⚙️</Text>
        </View>
      </View>

      {/* 家庭空间入口 + 全家/我的切换 */}
      {family ? (
        <View className="card home__family">
          <View className="home__family-main" onClick={goFamily}>
            <Text className="home__family-icon">🏡</Text>
            <View className="home__family-text">
              <Text className="home__family-name">{family.name}</Text>
              <Text className="home__family-sub">{(familyInfo?.members || []).length} 位成员 · 管理家庭 ›</Text>
            </View>
          </View>
          <View className="home__scope">
            <Text
              className={`home__scope-item ${effectiveView === 'family' ? 'home__scope-item--on' : ''}`}
              onClick={() => setViewMode('family')}
            >
              全家
            </Text>
            <Text
              className={`home__scope-item ${effectiveView === 'mine' ? 'home__scope-item--on' : ''}`}
              onClick={() => setViewMode('mine')}
            >
              我的
            </Text>
          </View>
        </View>
      ) : (
        <View className="card home__family home__family--empty" onClick={goFamily}>
          <Text className="home__family-icon">👨‍👩‍👧</Text>
          <View className="home__family-text">
            <Text className="home__family-name">创建 / 加入家庭</Text>
            <Text className="home__family-sub">和家人一起规划、记录、回忆旅途</Text>
          </View>
          <Text className="home__family-arrow">›</Text>
        </View>
      )}

      {/* 统计面板 */}
      <View className="card home__stats">
        <View className="home__stat">
          <Text className="home__stat-num">{stats.cityCount}</Text>
          <Text className="home__stat-label">去过城市</Text>
        </View>
        <View className="home__stat">
          <Text className="home__stat-num">
            {stats.provinceCount}
            <Text className="home__stat-unit">/{PROVINCE_TOTAL}</Text>
          </Text>
          <Text className="home__stat-label">点亮省份</Text>
        </View>
        <View className="home__stat">
          <Text className="home__stat-num">{stats.recordCount}</Text>
          <Text className="home__stat-label">旅行记录</Text>
        </View>
        <View className="home__stat">
          <Text className="home__stat-num">{stats.tripDays}</Text>
          <Text className="home__stat-label">旅行天数</Text>
        </View>
      </View>

      {/* 那年今日 · 回忆 */}
      {memory && (
        <View className="card home__memory" onClick={openMemory}>
          <Cover src={memory.cover} className="home__memory-cover" emoji="💌" />
          <View className="home__memory-main">
            <Text className="home__memory-label">💌 {memory.label}</Text>
            <Text className="home__memory-title">{memory.title}</Text>
            {!!memory.meta && <Text className="home__memory-meta">{memory.meta}</Text>}
          </View>
          <Text className="home__memory-subscribe" onClick={(e) => {
            e.stopPropagation()
            subscribeMemory()
          }}>
            提醒
          </Text>
        </View>
      )}

      {/* 美食日记 */}
      <View className="card home__food" onClick={goFoodTab}>
        <View className="home__food-icon">
          <Text className="home__food-emoji">🍜</Text>
        </View>
        <View className="home__food-main">
          <Text className="home__food-title">我的美食日记</Text>
          <Text className="home__food-sub">
            {foodStats.shopCount > 0 || foodStats.wishCount > 0
              ? `吃过 ${foodStats.shopCount} 家 · ${foodStats.cityCount} 城 · 想吃 ${foodStats.wishCount} 家`
              : '吃过的、想吃的都记下来，攒成自己的美食地图'}
          </Text>
        </View>
        <Text className="home__food-more" onClick={(e) => {
          e.stopPropagation()
          goFoodEdit()
        }}>
          ＋记
        </Text>
      </View>

      {/* 足迹地图 */}
      <View className="card home__map" onClick={openFootprint}>
        <View className="home__map-thumb">
          <Image className="home__map-img" src="/assets/china-map.png" mode="aspectFit" />
        </View>
        <View className="home__map-info">
          <Text className="home__map-title">足迹地图</Text>
          <View className="home__map-num-row">
            <Text className="home__map-num">{stats.provinceCount}</Text>
            <Text className="home__map-total"> / {PROVINCE_TOTAL} 个省级行政区</Text>
          </View>
          <Text className="home__map-sub">下一站，再点亮一块</Text>
          <View className="progress home__map-bar">
            <View
              className="progress__fill"
              style={{ width: `${Math.round((stats.provinceCount / PROVINCE_TOTAL) * 100)}%` }}
            />
          </View>
        </View>
      </View>

      {/* 下一趟旅程 */}
      {nextTrip ? (
        <View className="card home__journey" onClick={() => goPlanDetail(nextTrip._id)}>
          <Cover src={nextTrip.cover} className="home__journey-cover" />
          {nextCountdown && (
            <View className="home__journey-badge">
              <Text className="home__journey-badge-text">{nextCountdown}</Text>
            </View>
          )}
          <View className="home__journey-body">
            <View className="home__journey-top">
              <Text className="home__journey-title">{nextTrip.title}</Text>
              <Text className="home__journey-date">{planDateText(nextTrip)}</Text>
              {!!nextTrip.startDate && (
                <Text
                  className="home__journey-today"
                  onClick={(e) => {
                    e.stopPropagation()
                    goToday(nextTrip._id)
                  }}
                >
                  今日模式 ›
                </Text>
              )}
            </View>
            {(nextBudget.planned > 0 || nextChecklist.length > 0) && (
              <View className="home__metas">
                {nextBudget.planned > 0 && (
                  <View className="home__meta">
                    <View className="home__meta-row">
                      <Text className="home__meta-label">预算</Text>
                      <Text className="home__meta-value">
                        {moneyText(nextBudget.actual)} <Text className="home__meta-total">/ {moneyText(nextBudget.planned)}</Text>
                      </Text>
                    </View>
                    <View className="progress">
                      <View className="progress__fill" style={{ width: `${nextBudgetPct}%` }} />
                    </View>
                  </View>
                )}
                {nextChecklist.length > 0 && (
                  <View className="home__meta">
                    <View className="home__meta-row">
                      <Text className="home__meta-label">清单</Text>
                      <Text className="home__meta-value">
                        {nextChecklistDone} <Text className="home__meta-total">/ {nextChecklist.length}</Text>
                      </Text>
                    </View>
                    <View className="progress">
                      <View className="progress__fill" style={{ width: `${nextChecklistPct}%` }} />
                    </View>
                  </View>
                )}
              </View>
            )}
          </View>
        </View>
      ) : (
        <View className="card home__empty-plan" onClick={goPlanEdit}>
          <Text className="home__empty-plan-text">还没有出行计划，去规划下一趟旅程吧</Text>
          <Text className="home__empty-plan-arrow">›</Text>
        </View>
      )}

      {/* 最近旅行 */}
      <View className="sec-head">
        <Text className="sec-head__title">最近旅行</Text>
        <Text className="sec-head__more" onClick={goRecordTab}>
          全部 ›
        </Text>
      </View>
      {recent.length > 0 ? (
        <ScrollView scrollX className="home__recent" enhanced showScrollbar={false}>
          {recent.map((trip) => {
            const photos = (trip.media || []).filter((m) => m.type === 'image').length
            return (
              <View className="card home__mini" key={trip._id} onClick={() => goRecordDetail(trip._id)}>
                <Cover src={trip.cover} className="home__mini-cover" />
                <View className="home__mini-body">
                  <View className="home__mini-top">
                    <Text className="home__mini-title">{trip.title}</Text>
                    {!!trip.rating && <Text className="home__mini-star">★ {trip.rating}</Text>}
                  </View>
                  <View className="home__mini-meta">
                    <Text className="home__mini-date">
                      {trip.startDate ? `${trip.startDate.replace(/-/g, '.').slice(0, 7)} · ${tripDays(trip.startDate, trip.endDate)}天` : '未填日期'}
                    </Text>
                    {photos > 0 && <Text className="home__mini-photo">📷 {photos}</Text>}
                  </View>
                </View>
              </View>
            )
          })}
        </ScrollView>
      ) : (
        <View className="card home__empty-recent">
          <Empty title="还没有旅行记录" desc="去过的每个地方都值得记下来" actionText="写第一条记录" onAction={goRecordEdit} />
        </View>
      )}

      {/* 快捷操作 */}
      <View className="home__cta">
        <View className="home__cta-btn home__cta-btn--primary" onClick={goRecordEdit}>
          <Text className="home__cta-text">✏️ 写记录</Text>
        </View>
        <View className="home__cta-btn home__cta-btn--ghost" onClick={goPlanEdit}>
          <Text className="home__cta-text home__cta-text--ghost">＋ 建规划</Text>
        </View>
      </View>

      <View className="home__links">
        <Text className="home__link" onClick={goPlanTab}>
          全部规划 ›
        </Text>
        <Text className="home__link" onClick={goRecordTab}>
          全部记录 ›
        </Text>
        <Text className="home__link" onClick={goReport}>
          年度报告 ›
        </Text>
      </View>

      {/* 编辑个人信息 */}
      {sheetOpen && (
        <View className="home__sheet">
          <View className="home__sheet-mask" onClick={() => setSheetOpen(false)} />
          <View className="home__sheet-panel">
            <Text className="home__sheet-title">编辑个人信息</Text>
            <View className="home__sheet-row">
              <Text className="home__sheet-label">头像</Text>
              <View className="home__sheet-avatar-wrap">
                <View className="home__sheet-avatar-trigger" onClick={handleWechatProfile}>
                  {draft.avatarUrl ? (
                    <Image className="home__sheet-avatar" src={draft.avatarUrl} mode="aspectFill" />
                  ) : (
                    <View className="home__sheet-avatar-placeholder">
                      <Text className="home__sheet-avatar-hint">点击获取微信头像</Text>
                    </View>
                  )}
                </View>
                <Button
                  className="home__sheet-avatar-pick"
                  openType="chooseAvatar"
                  onChooseAvatar={(e) => setDraft({ ...draft, avatarUrl: e.detail.avatarUrl })}
                >
                  <Text className="home__sheet-avatar-pick-text">选头像</Text>
                </Button>
              </View>
            </View>
            <View className="home__sheet-row">
              <Text className="home__sheet-label">昵称</Text>
              <Input
                className="home__sheet-input"
                type="nickname"
                value={draft.nickname}
                maxlength={12}
                placeholder={DEFAULT_PROFILE.nickname}
                placeholderClass="home__sheet-placeholder"
                onInput={(e) => setDraft({ ...draft, nickname: e.detail.value })}
                onBlur={(e) => setDraft({ ...draft, nickname: e.detail.value })}
              />
            </View>
            <View className="home__sheet-row">
              <Text className="home__sheet-label">宣言</Text>
              <Input
                className="home__sheet-input"
                value={draft.motto}
                maxlength={20}
                placeholder="一句旅行宣言"
                placeholderClass="home__sheet-placeholder"
                onInput={(e) => setDraft({ ...draft, motto: e.detail.value })}
              />
            </View>
            <View className="home__sheet-actions">
              <View className="home__sheet-cancel" onClick={() => setSheetOpen(false)}>
                <Text className="home__sheet-cancel-text">取消</Text>
              </View>
              <View className="home__sheet-save" onClick={saveProfile}>
                <Text className="home__sheet-save-text">保存</Text>
              </View>
            </View>
          </View>
        </View>
      )}
    </View>
  )
}
