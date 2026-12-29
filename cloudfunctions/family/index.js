const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()
const _ = db.command
// 集合在云开发控制台手动创建；不在函数里逐个 createCollection，避免冷启动时多出多次网络请求（免费版执行超时 3 秒）

async function queryAll(collection, where, orderField) {
  const list = []
  const pageSize = 100
  for (let skip = 0; ; skip += pageSize) {
    // 不在数据库层 orderBy，避免 where + orderBy 组合触发索引要求；取回后在内存里排序
    const res = await db.collection(collection).where(where).skip(skip).limit(pageSize).get()
    const page = res.data || []
    list.push(...page)
    if (page.length < pageSize) break
  }
  if (orderField) {
    list.sort((a, b) => (Number(b[orderField]) || 0) - (Number(a[orderField]) || 0))
  }
  return list
}

async function getMember(openid) {
  const res = await db.collection('family_members').where({ _openid: openid }).limit(1).get()
  return (res.data || [])[0] || null
}

async function getDoc(collection, id) {
  if (!id) return null
  try {
    const res = await db.collection(collection).doc(id).get()
    return res.data || null
  } catch (e) {
    return null
  }
}

async function familyPayload(openid) {
  const member = await getMember(openid)
  if (!member) return { openid, family: null, members: [], role: '' }
  const [family, members] = await Promise.all([
    getDoc('families', member.familyId),
    queryAll('family_members', { familyId: member.familyId }, null),
  ])
  members.sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0))
  return {
    openid,
    family: family
      ? {
          _id: family._id,
          name: family.name,
          inviteCode: family.inviteCode,
          ownerOpenid: family.ownerOpenid,
          createdAt: family.createdAt,
        }
      : null,
    members: members.map((m) => ({
      _id: m._id,
      openid: m._openid,
      role: m.role,
      nickname: m.nickname || '家庭成员',
      avatarUrl: m.avatarUrl || '',
      joinedAt: m.joinedAt || 0,
    })),
    role: member.role,
  }
}

async function generateInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  for (let attempt = 0; attempt < 8; attempt++) {
    let code = ''
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)]
    }
    const existed = await db.collection('families').where({ inviteCode: code }).limit(1).get()
    if (!(existed.data || []).length) return code
  }
  return `${Date.now().toString(36).slice(-4).toUpperCase()}XY`
}

/** 把用户之前没有 familyId 的个人数据并进家庭，保证老数据不丢 */
async function migrateOwnDocs(openid, familyId) {
  for (const coll of ['trips', 'foods']) {
    const docs = await queryAll(coll, { _openid: openid }, null)
    for (const doc of docs) {
      if (!doc.familyId) {
        await db.collection(coll).doc(doc._id).update({ data: { familyId } })
      }
    }
  }
}

function canReadDoc(doc, openid, member) {
  if (!doc) return false
  if (member && doc.familyId === member.familyId) return true
  if (doc._openid === openid && !doc.familyId) return true
  return false
}

function canWriteDoc(doc, openid, member) {
  if (!doc) return false
  if (member) {
    if (!doc.familyId) return doc._openid === openid
    if (doc.familyId !== member.familyId) return false
    return member.role === 'owner' || member.role === 'editor'
  }
  return doc._openid === openid
}

function cleanData(data) {
  const next = { ...(data || {}) }
  delete next._id
  delete next._openid
  delete next.familyId
  return next
}

async function listDocs(coll, openid) {
  const member = await getMember(openid)
  if (member) {
    return queryAll(coll, { familyId: member.familyId }, 'createdAt')
  }
  const own = await queryAll(coll, { _openid: openid }, 'createdAt')
  return own.filter((d) => !d.familyId)
}

async function getOne(coll, event, openid) {
  const member = await getMember(openid)
  const doc = await getDoc(coll, event.id)
  if (!doc || !canReadDoc(doc, openid, member)) return null
  return doc
}

async function createOne(coll, event, openid) {
  const member = await getMember(openid)
  if (member && member.role === 'viewer') throw new Error('只读成员不能新增内容')
  const data = cleanData(event.data)
  const now = Date.now()
  data._openid = openid
  data.familyId = member ? member.familyId : ''
  if (!data.createdAt) data.createdAt = now
  data.updatedAt = now
  const res = await db.collection(coll).add({ data })
  return String(res._id)
}

async function updateOne(coll, event, openid) {
  const member = await getMember(openid)
  const doc = await getDoc(coll, event.id)
  if (!doc) throw new Error('内容不存在')
  if (!canWriteDoc(doc, openid, member)) {
    throw new Error(member && member.role === 'viewer' ? '只读成员不能修改内容' : '无权修改这条内容')
  }
  const data = cleanData(event.data)
  data.updatedAt = Date.now()
  await db.collection(coll).doc(event.id).update({ data })
  return true
}

async function removeOne(coll, event, openid) {
  const member = await getMember(openid)
  const doc = await getDoc(coll, event.id)
  if (!doc) return true
  if (!canWriteDoc(doc, openid, member)) {
    throw new Error(member && member.role === 'viewer' ? '只读成员不能删除内容' : '无权删除这条内容')
  }
  try {
    await db.collection(coll).doc(event.id).remove()
  } catch (e) {
    // 加删除个别文档失败时吞掉，和原 client remove 行为一致
  }
  return true
}

async function createFamily(event, openid) {
  const existed = await getMember(openid)
  if (existed) throw new Error('你已经在一个家庭里了')
  const name = String(event.name || '').trim().slice(0, 20)
  if (!name) throw new Error('请填写家庭名称')
  const inviteCode = await generateInviteCode()
  const now = Date.now()
  const familyRes = await db.collection('families').add({
    data: { name, ownerOpenid: openid, inviteCode, createdAt: now },
  })
  const familyId = String(familyRes._id)
  const profile = event.profile || {}
  await db.collection('family_members').add({
    data: {
      _openid: openid,
      familyId,
      role: 'owner',
      nickname: String(profile.nickname || '群主').slice(0, 16),
      avatarUrl: String(profile.avatarUrl || ''),
      joinedAt: now,
    },
  })
  await migrateOwnDocs(openid, familyId)
  return familyPayload(openid)
}

async function joinFamily(event, openid) {
  const code = String(event.inviteCode || '').trim().toUpperCase()
  if (!code) throw new Error('请输入邀请码')
  const familyRes = await db.collection('families').where({ inviteCode: code }).limit(1).get()
  const family = (familyRes.data || [])[0]
  if (!family) throw new Error('邀请码不存在，请核对后再试')
  const existed = await getMember(openid)
  if (existed) {
    if (existed.familyId === family._id) return familyPayload(openid)
    throw new Error('你已经在一个家庭里了，先退出再加入')
  }
  const profile = event.profile || {}
  await db.collection('family_members').add({
    data: {
      _openid: openid,
      familyId: family._id,
      role: 'editor',
      nickname: String(profile.nickname || '家庭成员').slice(0, 16),
      avatarUrl: String(profile.avatarUrl || ''),
      joinedAt: Date.now(),
    },
  })
  await migrateOwnDocs(openid, family._id)
  return familyPayload(openid)
}

async function leaveFamily(openid) {
  const member = await getMember(openid)
  if (!member) return familyPayload(openid)
  if (member.role === 'owner') throw new Error('家庭创建者不能直接退出，可以把其他成员移出')
  await db.collection('family_members').doc(member._id).remove()
  return familyPayload(openid)
}

async function requireOwner(openid) {
  const member = await getMember(openid)
  if (!member) throw new Error('你还没有加入家庭')
  if (member.role !== 'owner') throw new Error('只有家庭创建者可以操作')
  return member
}

async function removeMember(event, openid) {
  const caller = await requireOwner(openid)
  const targetRes = await db.collection('family_members').where({ _openid: event.memberOpenid }).limit(1).get()
  const target = (targetRes.data || [])[0]
  if (!target || target.familyId !== caller.familyId) throw new Error('成员不存在')
  if (target.role === 'owner') throw new Error('不能移除家庭创建者')
  await db.collection('family_members').doc(target._id).remove()
  return familyPayload(openid)
}

async function setMemberRole(event, openid) {
  const caller = await requireOwner(openid)
  const role = event.role === 'viewer' ? 'viewer' : 'editor'
  const targetRes = await db.collection('family_members').where({ _openid: event.memberOpenid }).limit(1).get()
  const target = (targetRes.data || [])[0]
  if (!target || target.familyId !== caller.familyId) throw new Error('成员不存在')
  if (target.role === 'owner') throw new Error('不能修改创建者角色')
  await db.collection('family_members').doc(target._id).update({ data: { role } })
  return familyPayload(openid)
}

async function regenerateInvite(openid) {
  const caller = await requireOwner(openid)
  const inviteCode = await generateInviteCode()
  await db.collection('families').doc(caller.familyId).update({ data: { inviteCode } })
  return familyPayload(openid)
}

async function renameFamily(event, openid) {
  const caller = await requireOwner(openid)
  const name = String(event.name || '').trim().slice(0, 20)
  if (!name) throw new Error('请填写家庭名称')
  await db.collection('families').doc(caller.familyId).update({ data: { name } })
  return familyPayload(openid)
}

async function updateMemberProfile(event, openid) {
  const member = await getMember(openid)
  if (!member) return { ok: true }
  const profile = event.profile || {}
  await db
    .collection('family_members')
    .doc(member._id)
    .update({
      data: {
        nickname: String(profile.nickname || member.nickname || '家庭成员').slice(0, 16),
        avatarUrl: String(profile.avatarUrl || ''),
      },
    })
  return { ok: true }
}

async function route(event) {
  const { OPENID } = cloud.getWXContext()
  const action = event.action
  if (!OPENID && action !== 'ping') throw new Error('未获取到微信身份')

  switch (action) {
    case 'ping':
      return { pong: true }
    case 'getFamily':
      return familyPayload(OPENID)
    case 'createFamily':
      return createFamily(event, OPENID)
    case 'joinFamily':
      return joinFamily(event, OPENID)
    case 'leaveFamily':
      return leaveFamily(OPENID)
    case 'removeMember':
      return removeMember(event, OPENID)
    case 'setMemberRole':
      return setMemberRole(event, OPENID)
    case 'regenerateInvite':
      return regenerateInvite(OPENID)
    case 'renameFamily':
      return renameFamily(event, OPENID)
    case 'updateMemberProfile':
      return updateMemberProfile(event, OPENID)
    case 'listTrips':
      return listDocs('trips', OPENID)
    case 'getTrip':
      return getOne('trips', event, OPENID)
    case 'createTrip':
      return createOne('trips', event, OPENID)
    case 'updateTrip':
      return updateOne('trips', event, OPENID)
    case 'removeTrip':
      return removeOne('trips', event, OPENID)
    case 'listFoods':
      return listDocs('foods', OPENID)
    case 'getFood':
      return getOne('foods', event, OPENID)
    case 'createFood':
      return createOne('foods', event, OPENID)
    case 'updateFood':
      return updateOne('foods', event, OPENID)
    case 'removeFood':
      return removeOne('foods', event, OPENID)
    default:
      throw new Error(`unknown action: ${action}`)
  }
}

exports.main = async (event = {}) => {
  try {
    const data = await route(event)
    return { ok: true, data }
  } catch (e) {
    return { ok: false, error: (e && e.message) || String(e) }
  }
}
