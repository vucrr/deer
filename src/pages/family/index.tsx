import { useState } from 'react'
import Taro, { useDidShow, useLoad, useShareAppMessage } from '@tarojs/taro'
import { View, Text, Input, Image, Button } from '@tarojs/components'
import { fetchUser } from '@/services/user'
import {
  createFamily,
  fetchFamily,
  joinFamily,
  leaveFamily,
  regenerateFamilyInvite,
  removeFamilyMember,
  setFamilyMemberRole,
  type FamilyInfo,
  type FamilyRole,
} from '@/services/family'
import { DEFAULT_PROFILE } from '@/services/types'
import { sync } from '@/utils/sync'
import './index.less'

const ROLE_LABEL: Record<FamilyRole, string> = {
  owner: '创建者',
  editor: '可编辑',
  viewer: '只读',
}

export default function FamilyPage() {
  const [info, setInfo] = useState<FamilyInfo | null>(null)
  const [name, setName] = useState('')
  const [joinCode, setJoinCode] = useState('')

  const load = () => {
    sync(async () => setInfo(await fetchFamily()), { loading: false })
  }

  useDidShow(() => {
    load()
  })

  useLoad((options) => {
    if (options?.code) setJoinCode(decodeURIComponent(options.code).toUpperCase())
  })

  const family = info?.family || null
  const role = info?.role || ''
  const isOwner = role === 'owner'
  const members = info?.members || []
  const myOpenid = info?.openid || ''

  useShareAppMessage(() => ({
    title: family ? `邀请你加入「${family.name}」一起记录旅行` : '一起记录全家的旅行',
    path: family && family.inviteCode ? `/pages/family/index?code=${family.inviteCode}` : '/pages/family/index',
  }))

  const getProfile = async () => {
    const profile = await fetchUser()
    const display = profile || DEFAULT_PROFILE
    return { nickname: display.nickname, avatarUrl: display.avatarUrl || '' }
  }

  const handleCreate = async () => {
    const familyName = name.trim()
    if (!familyName) {
      Taro.showToast({ title: '先给家庭起个名字', icon: 'none' })
      return
    }
    const ok = await sync(
      async () => {
        const profile = await getProfile()
        const next = await createFamily(familyName, profile)
        setInfo(next)
        setName('')
        return true
      },
      { loading: '创建中', successText: '家庭已创建' },
    )
    if (ok) load()
  }

  const handleJoin = async () => {
    const code = joinCode.trim().toUpperCase()
    if (!code) {
      Taro.showToast({ title: '请输入邀请码', icon: 'none' })
      return
    }
    const ok = await sync(
      async () => {
        const profile = await getProfile()
        const next = await joinFamily(code, profile)
        setInfo(next)
        return true
      },
      { loading: '加入中', successText: '已加入家庭' },
    )
    if (ok) load()
  }

  const copyInvite = () => {
    if (!family) return
    Taro.setClipboardData({ data: family.inviteCode })
  }

  const handleRegenerate = async () => {
    const res = await Taro.showModal({
      title: '重置邀请码',
      content: '重置后旧邀请码立即失效，已加入的成员不受影响。',
      confirmText: '重置',
      cancelText: '取消',
    })
    if (!res.confirm) return
    const ok = await sync(
      async () => {
        const next = await regenerateFamilyInvite()
        setInfo(next)
        return true
      },
      { loading: '重置中', successText: '邀请码已更新' },
    )
    if (ok) load()
  }

  const handleRole = async (memberOpenid: string, current: FamilyRole) => {
    const nextRole = current === 'viewer' ? 'editor' : 'viewer'
    const ok = await sync(
      async () => {
        const next = await setFamilyMemberRole(memberOpenid, nextRole)
        setInfo(next)
        return true
      },
      { loading: false, successText: nextRole === 'viewer' ? '已设为只读' : '已设为可编辑' },
    )
    if (ok) load()
  }

  const handleRemove = async (memberOpenid: string, nickname: string) => {
    const res = await Taro.showModal({
      title: '移出家庭',
      content: `确定把「${nickname}」移出家庭吗？对方将看不到家庭里的旅行记录。`,
      confirmText: '移出',
      confirmColor: '#D9574D',
      cancelText: '取消',
    })
    if (!res.confirm) return
    const ok = await sync(
      async () => {
        const next = await removeFamilyMember(memberOpenid)
        setInfo(next)
        return true
      },
      { loading: '处理中', successText: '已移出' },
    )
    if (ok) load()
  }

  const handleLeave = async () => {
    const res = await Taro.showModal({
      title: '退出家庭',
      content: '退出后将看不到家庭的共享旅行数据，你自己之前创建的内容会保留在家庭里。',
      confirmText: '退出',
      confirmColor: '#D9574D',
      cancelText: '取消',
    })
    if (!res.confirm) return
    const ok = await sync(
      async () => {
        const next = await leaveFamily()
        setInfo(next)
        return true
      },
      { loading: '退出中', successText: '已退出家庭' },
    )
    if (ok) load()
  }

  const goReport = () => Taro.navigateTo({ url: '/pages/report/index' })

  if (!info) {
    return <View className="page family" />
  }

  if (!family) {
    return (
      <View className="page family">
        <View className="card family__intro">
          <Text className="family__intro-emoji">👨‍👩‍👧‍👦</Text>
          <Text className="family__intro-title">全家的旅行空间</Text>
          <Text className="family__intro-desc">
            创建或加入家庭后，所有成员共享同一份规划、旅行记录、美食日记和记账，一起补照片、写回忆。
          </Text>
        </View>

        <View className="card family__form">
          <Text className="family__form-title">创建家庭</Text>
          <Text className="family__form-tip">创建后你原来的个人规划和记录会自动并入家庭</Text>
          <View className="family__form-row">
            <Input
              className="family__input"
              value={name}
              maxlength={20}
              placeholder="给家庭起个名字，如：小鹿一家"
              placeholderClass="family__placeholder"
              onInput={(e) => setName(e.detail.value)}
            />
            <View className="family__btn" onClick={handleCreate}>
              <Text className="family__btn-text">创建</Text>
            </View>
          </View>
        </View>

        <View className="card family__form">
          <Text className="family__form-title">加入家庭</Text>
          <Text className="family__form-tip">
            {joinCode ? '已带入邀请码，确认后即可加入；你之前的个人数据也会并入家庭' : '输入家人分享给你的 6 位邀请码'}
          </Text>
          <View className="family__form-row">
            <Input
              className="family__input family__input--code"
              value={joinCode}
              maxlength={8}
              placeholder="输入邀请码"
              placeholderClass="family__placeholder"
              onInput={(e) => setJoinCode(e.detail.value.toUpperCase())}
            />
            <View className="family__btn" onClick={handleJoin}>
              <Text className="family__btn-text">加入</Text>
            </View>
          </View>
        </View>
      </View>
    )
  }

  return (
    <View className="page family">
      <View className="card family__hero">
        <View className="family__hero-top">
          <View className="family__hero-main">
            <Text className="family__hero-label">家庭空间</Text>
            <Text className="family__hero-name">{family.name}</Text>
            <Text className="family__hero-sub">
              {members.length} 位成员 · 我的身份：{ROLE_LABEL[role as FamilyRole] || '成员'}
            </Text>
          </View>
          <Text className="family__hero-emoji">🏡</Text>
        </View>

        <View className="family__invite">
          <View className="family__invite-main">
            <Text className="family__invite-label">邀请码</Text>
            <Text className="family__invite-code">{family.inviteCode}</Text>
          </View>
          <Text className="family__invite-action" onClick={copyInvite}>
            复制
          </Text>
          <Button className="family__invite-share" openType="share">
            <Text className="family__invite-share-text">分享给家人</Text>
          </Button>
        </View>
        {isOwner && (
          <Text className="family__regenerate" onClick={handleRegenerate}>
            重置邀请码
          </Text>
        )}
      </View>

      <View className="card family__section">
        <View className="family__section-head">
          <Text className="family__section-title">家庭成员</Text>
          <Text className="family__section-sub">{members.length} 人</Text>
        </View>
        <View className="family__members">
          {members.map((m) => {
            const isMe = m.openid === myOpenid
            return (
              <View className="family__member" key={m.openid}>
                {m.avatarUrl ? (
                  <Image className="family__avatar" src={m.avatarUrl} mode="aspectFill" />
                ) : (
                  <View className="family__avatar family__avatar--fallback">
                    <Text className="family__avatar-emoji">🦌</Text>
                  </View>
                )}
                <View className="family__member-main">
                  <View className="family__member-top">
                    <Text className="family__member-name">
                      {m.nickname}
                      {isMe ? '（我）' : ''}
                    </Text>
                    <Text className={`family__role family__role--${m.role}`}>{ROLE_LABEL[m.role]}</Text>
                  </View>
                  {isOwner && m.role !== 'owner' && (
                    <View className="family__member-actions">
                      <Text className="family__member-action" onClick={() => handleRole(m.openid, m.role)}>
                        {m.role === 'viewer' ? '设为可编辑' : '设为只读'}
                      </Text>
                      <Text
                        className="family__member-action family__member-action--danger"
                        onClick={() => handleRemove(m.openid, m.nickname)}
                      >
                        移出
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            )
          })}
        </View>
        {role === 'viewer' && (
          <Text className="family__readonly-tip">你当前是只读成员，可以查看全家内容，不能新增或修改</Text>
        )}
      </View>

      <View className="card family__links">
        <View className="family__link-row" onClick={goReport}>
          <Text className="family__link-title">📊 家庭年度报告</Text>
          <Text className="family__link-arrow">›</Text>
        </View>
      </View>

      {role !== 'owner' && (
        <View className="family__leave" onClick={handleLeave}>
          <Text className="family__leave-text">退出家庭</Text>
        </View>
      )}
      {isOwner && (
        <Text className="family__owner-tip">你是家庭创建者，可管理成员；创建者不能直接退出家庭</Text>
      )}
    </View>
  )
}
