import { useEffect, useRef, useState } from 'react'
import Taro, { useLoad, useShareAppMessage } from '@tarojs/taro'
import { View, Text, Canvas, Button } from '@tarojs/components'
import { fetchFoods } from '@/services/food'
import { fetchTrip } from '@/services/trip'
import type { FoodEntry, Trip } from '@/services/types'
import { sync } from '@/utils/sync'
import { dateRangeText } from '@/utils/date'
import { flavorProfile, getFoodStats, isEaten, mustDishes, sortFoods } from '@/utils/food'
import { moneyText } from '@/utils/format'
import './index.less'

interface PosterShop {
  name: string
  meta: string
  note: string
}

interface PosterData {
  title: string
  subtitle: string
  stats: { label: string; value: string }[]
  tags: string[]
  shops: PosterShop[]
  footer: string
}

const CANVAS_W = 335
const CANVAS_H = 540

function roundRect(ctx: any, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function fitText(ctx: any, text: string, maxWidth: number): string {
  let out = text || ''
  while (ctx.measureText(out).width > maxWidth && out.length > 1) {
    out = out.slice(0, -1)
  }
  if (out !== text) out = `${out.slice(0, -1)}…`
  return out
}

function clipText(ctx: any, text: string, x: number, y: number, maxWidth: number) {
  if (!text) return
  ctx.fillText(fitText(ctx, text, maxWidth), x, y)
}

function buildTripData(trip: Trip, foods: FoodEntry[]): PosterData {
  const linked = foods.filter((f) => f.tripId === trip._id && isEaten(f))
  const ordered = sortFoods(linked)
  const stats = getFoodStats(linked)
  const photos = (trip.media || []).filter((m) => m.type === 'image').length
  const cost = linked.reduce((sum, f) => sum + (Number(f.cost) || Number(f.avgPrice) || 0), 0)
  const profile = flavorProfile(linked)
  return {
    title: trip.title,
    subtitle: `${dateRangeText(trip.startDate, trip.endDate) || '未填日期'} · ${trip.city || trip.province || '在路上'}`,
    stats: [
      { label: '美食', value: `${stats.shopCount} 家` },
      { label: '菜品', value: `${stats.dishCount} 道` },
      { label: '餐饮花费', value: moneyText(cost) },
      { label: '照片', value: `${photos} 张` },
    ],
    tags: profile.tags.map((t) => `${t.name} ×${t.count}`),
    shops: ordered.slice(0, 5).map((f) => ({
      name: f.name,
      meta: [f.city, f.rating ? `★ ${f.rating}` : '', Number(f.avgPrice) ? `人均 ${moneyText(f.avgPrice)}` : '']
        .filter(Boolean)
        .join(' · '),
      note: mustDishes(f)
        .map((d) => d.name)
        .join('、'),
    })),
    footer: 'deer · 我的旅行手账',
  }
}

function buildFoodData(foods: FoodEntry[]): PosterData {
  const eaten = foods.filter(isEaten)
  const stats = getFoodStats(foods)
  const profile = flavorProfile(foods)
  const ordered = sortFoods(eaten)
  return {
    title: '我的美食日记',
    subtitle: `吃过 ${stats.shopCount} 家店 · 走过 ${stats.cityCount} 座城市`,
    stats: [
      { label: '吃过店铺', value: `${stats.shopCount}` },
      { label: '美食城市', value: `${stats.cityCount}` },
      { label: '吃过的菜', value: `${stats.dishCount}` },
      { label: '想吃清单', value: `${stats.wishCount}` },
    ],
    tags: profile.tags.map((t) => `${t.name} ×${t.count}`),
    shops: ordered.slice(0, 5).map((f) => ({
      name: f.name,
      meta: [f.city, f.rating ? `★ ${f.rating}` : '', Number(f.avgPrice) ? `人均 ${moneyText(f.avgPrice)}` : '']
        .filter(Boolean)
        .join(' · '),
      note: mustDishes(f)
        .map((d) => d.name)
        .join('、'),
    })),
    footer: 'deer · 我的旅行手账',
  }
}

export default function Poster() {
  const canvasRef = useRef<any>(null)
  const [data, setData] = useState<PosterData | null>(null)
  const [tripId, setTripId] = useState('')

  const load = (id: string) => {
    sync(async () => {
      const foods = await fetchFoods()
      if (id) {
        const trip = await fetchTrip(id)
        if (!trip) {
          setData(buildFoodData(foods))
          return
        }
        setData(buildTripData(trip, foods))
      } else {
        setData(buildFoodData(foods))
      }
    })
  }

  useLoad((options) => {
    const id = options?.tripId || ''
    setTripId(id)
    Taro.setNavigationBarTitle({ title: options?.scope === 'food' || !id ? '美食长图' : '旅行战报' })
    load(id)
  })

  useShareAppMessage(() => ({
    title: data ? data.title : '我的旅行手账',
    path: tripId ? `/pages/record/detail?id=${tripId}` : '/pages/food/index',
  }))

  const drawPoster = (poster: PosterData) => {
    const query = Taro.createSelectorQuery()
    query
      .select('#poster-canvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        const target = res?.[0]
        const node = target?.node
        if (!node) return
        const dpr = Taro.getSystemInfoSync().pixelRatio || 2
        // 设计稿宽度 335 对应的实际渲染宽度随屏幕变化，按比例放大画布保证清晰度
        const cssW = Number(target?.width) || CANVAS_W
        const ratio = cssW / CANVAS_W
        node.width = Math.round(cssW * dpr)
        node.height = Math.round(CANVAS_H * ratio * dpr)
        const ctx = node.getContext('2d')
        ctx.scale(dpr * ratio, dpr * ratio)
        canvasRef.current = node

        // 头部渐变
        const grad = ctx.createLinearGradient(0, 0, CANVAS_W, 150)
        grad.addColorStop(0, '#00E5E5')
        grad.addColorStop(1, '#A6FBFB')
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, CANVAS_W, 150)

        // 白色卡片底
        ctx.fillStyle = '#F2FDFD'
        ctx.fillRect(0, 150, CANVAS_W, CANVAS_H - 150)
        ctx.fillStyle = '#FFFFFF'
        roundRect(ctx, 16, 116, CANVAS_W - 32, CANVAS_H - 148, 18)
        ctx.fill()

        // 标题
        ctx.fillStyle = '#003B3B'
        ctx.font = 'bold 22px sans-serif'
        clipText(ctx, poster.title, 20, 56, CANVAS_W - 40)
        ctx.fillStyle = 'rgba(0,59,59,0.78)'
        ctx.font = '12px sans-serif'
        clipText(ctx, poster.subtitle, 20, 80, CANVAS_W - 40)

        // 数据四宫格
        const statTop = 136
        const cellW = (CANVAS_W - 32 - 24) / 4
        poster.stats.forEach((st, i) => {
          const x = 24 + i * (cellW + 8)
          ctx.fillStyle = '#E6FFFF'
          roundRect(ctx, x, statTop, cellW, 56, 12)
          ctx.fill()
          ctx.fillStyle = '#007575'
          ctx.font = 'bold 15px sans-serif'
          ctx.textAlign = 'center'
          ctx.fillText(st.value, x + cellW / 2, statTop + 26)
          ctx.fillStyle = '#5C7A7A'
          ctx.font = '10px sans-serif'
          ctx.fillText(st.label, x + cellW / 2, statTop + 43)
          ctx.textAlign = 'left'
        })

        // 口味标签
        if (poster.tags.length) {
          ctx.fillStyle = '#5C7A7A'
          ctx.font = '11px sans-serif'
          clipText(ctx, `口味画像  ${poster.tags.join('  ')}`, 24, 218, CANVAS_W - 48)
        }

        // 店铺列表
        let y = 244
        ctx.fillStyle = '#0F2626'
        ctx.font = 'bold 14px sans-serif'
        ctx.fillText(poster.shops.length ? '这次吃了什么' : '还没有美食记录', 24, y)
        y += 20
        poster.shops.slice(0, 5).forEach((shop, idx) => {
          ctx.fillStyle = '#F2FDFD'
          roundRect(ctx, 22, y - 14, CANVAS_W - 44, 42, 10)
          ctx.fill()
          ctx.fillStyle = '#00C8C8'
          ctx.font = 'bold 12px sans-serif'
          ctx.fillText(`${idx + 1}`, 32, y + 11)
          ctx.fillStyle = '#0F2626'
          ctx.font = 'bold 13px sans-serif'
          clipText(ctx, shop.name, 48, y + 2, 150)
          ctx.fillStyle = '#5C7A7A'
          ctx.font = '10px sans-serif'
          clipText(ctx, shop.meta, 48, y + 18, 220)
          if (shop.note) {
            ctx.fillStyle = '#007575'
            ctx.font = '10px sans-serif'
            ctx.textAlign = 'right'
            ctx.fillText(fitText(ctx, shop.note, 90), CANVAS_W - 30, y + 12)
            ctx.textAlign = 'left'
          }
          y += 48
        })

        // 页脚
        ctx.fillStyle = '#93ADAD'
        ctx.font = '10px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(poster.footer, CANVAS_W / 2, CANVAS_H - 18)
        ctx.textAlign = 'left'
      })
  }

  useEffect(() => {
    if (!data) return
    // 等 Canvas 节点渲染完成再绘制
    const timer = setTimeout(() => drawPoster(data), 80)
    return () => clearTimeout(timer)
  }, [data])

  const handleSave = () => {
    const node = canvasRef.current
    if (!node) {
      Taro.showToast({ title: '长图还在生成，请稍候', icon: 'none' })
      return
    }
    sync(
      async () => {
        const res = await new Promise<any>((resolve, reject) => {
          Taro.canvasToTempFilePath({
            canvas: node,
            fileType: 'png',
            quality: 1,
            success: resolve,
            fail: reject,
          } as any)
        })
        await Taro.saveImageToPhotosAlbum({ filePath: res.tempFilePath })
        return true
      },
      { loading: '生成中', successText: '已保存到相册' },
    )
  }

  return (
    <View className="page poster">
      <View className="poster__canvas-wrap">
        <Canvas type="2d" id="poster-canvas" className="poster__canvas" />
      </View>
      <View className="poster__actions">
        <View className="poster__btn poster__btn--primary" onClick={handleSave}>
          <Text className="poster__btn-text">保存到相册</Text>
        </View>
        <Button className="poster__btn poster__btn--ghost poster__share-btn" openType="share">
          <Text className="poster__btn-text poster__btn-text--ghost">分享给朋友</Text>
        </Button>
      </View>
      <Text className="poster__tip">长图会自动汇总这次旅行的美食、花费和必点菜</Text>
    </View>
  )
}
