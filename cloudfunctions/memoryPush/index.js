const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const db = cloud.database()
const _ = db.command
const TASKS = 'memory_push_tasks'
let ensured = false

/** 集合不存在时自动补建，已存在时忽略报错 */
async function ensureTasks() {
  if (ensured) return
  try {
    await db.createCollection(TASKS)
  } catch (e) {
    // 已存在或无权限时交给后续读写处理
  }
  ensured = true
}

// 与前端 src/config.ts 保持一致：日程提醒模板（编号 571）
const TEMPLATE_ID = '__RPObH0vgTgpDGLCCkXCPbalW06yKBkuLSBGQPKKGk'
// 开发调试阶段可改成 'developer'，体验版 'trial'，正式上线用 'formal'
const MINIPROGRAM_STATE = process.env.MINIPROGRAM_STATE || 'formal'

function clip(value, max) {
  const chars = Array.from(String(value || '').trim())
  if (chars.length <= max) return chars.join('')
  return `${chars.slice(0, max - 1).join('')}…`
}

function pad(n) {
  return n < 10 ? `0${n}` : `${n}`
}

function todayStr() {
  const now = new Date()
  // 云函数运行在 UTC，这里转成北京时间（UTC+8）
  const bj = new Date(now.getTime() + 8 * 60 * 60 * 1000)
  return `${bj.getUTCFullYear()}-${pad(bj.getUTCMonth() + 1)}-${pad(bj.getUTCDate())}`
}

function formatTime(dateStr, hhmm) {
  const raw = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : todayStr()
  const [y, m, d] = raw.split('-').map(Number)
  return `${y}年${m}月${d}日 ${hhmm}`
}

function normalizePage(page) {
  const raw = String(page || '').replace(/^\/+/, '')
  return raw || 'pages/home/index'
}

async function subscribe(event) {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return { ok: false, error: 'missing openid' }
  const sendDate = /^\d{4}-\d{2}-\d{2}$/.test(event.sendDate || '') ? event.sendDate : todayStr()
  const page = normalizePage(event.page)
  const record = {
    _openid: OPENID,
    type: event.type === 'departure' ? 'departure' : 'memory',
    sendDate,
    title: clip(event.title || '旅行提醒', 20),
    startDate: /^\d{4}-\d{2}-\d{2}$/.test(event.startDate || '') ? event.startDate : sendDate,
    destination: clip(event.destination || '旅行回忆', 20),
    content: clip(event.content || '来看一眼你的旅行记录吧', 20),
    page,
    sent: false,
    createdAt: Date.now(),
  }

  await ensureTasks()
  // 同一用户同一日期同一页面只保留一条待发送任务，重复点提醒不会重复推
  const existed = await db
    .collection(TASKS)
    .where({ _openid: OPENID, sendDate, page, sent: false })
    .limit(1)
    .get()
  if (existed.data && existed.data.length) {
    await db.collection(TASKS).doc(existed.data[0]._id).update({ data: record })
    return { ok: true, updated: true }
  }
  await db.collection(TASKS).add({ data: record })
  return { ok: true }
}

async function sendDue() {
  await ensureTasks()
  const today = todayStr()
  const res = await db
    .collection(TASKS)
    .where({ sent: false, sendDate: _.lte(today) })
    .limit(100)
    .get()
  const tasks = res.data || []
  let success = 0
  let failed = 0

  for (const task of tasks) {
    try {
      await cloud.openapi.subscribeMessage.send({
        touser: task._openid,
        templateId: TEMPLATE_ID,
        page: normalizePage(task.page),
        miniprogramState: MINIPROGRAM_STATE,
        data: {
          thing5: { value: clip(task.title, 20) },
          time6: { value: formatTime(task.startDate, '09:00') },
          thing61: { value: clip(task.destination, 20) },
          thing2: { value: clip(task.content, 20) },
          time3: { value: formatTime(task.sendDate, '09:00') },
        },
      })
      success += 1
      await db
        .collection(TASKS)
        .doc(task._id)
        .update({ data: { sent: true, sentAt: Date.now() } })
    } catch (err) {
      failed += 1
      // 一次性订阅已过期/用户拒收（43101）等内容错误同样标记为已处理，避免每天重复失败
      await db
        .collection(TASKS)
        .doc(task._id)
        .update({
          data: {
            sent: true,
            sentAt: Date.now(),
            errCode: err && err.errCode ? err.errCode : -1,
            error: String((err && err.errMsg) || err || 'send failed').slice(0, 200),
          },
        })
    }
  }
  return { ok: true, total: tasks.length, success, failed }
}

exports.main = async (event = {}) => {
  if (event.action === 'subscribe') return subscribe(event)
  // 定时触发器触发时没有 action，走每日检查发送
  return sendDue()
}
