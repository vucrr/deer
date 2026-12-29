import Taro from '@tarojs/taro'
import { addDays, daysUntil, todayStr } from '@/utils/date'
import { seasonalTip } from '@/utils/destinations'

export interface WeatherDay {
  date: string
  text: string
  emoji: string
  tempMax: number
  tempMin: number
  rainProb: number
}

export interface WeatherInfo {
  days: WeatherDay[]
  tips: string[]
  source: 'forecast' | 'seasonal'
  seasonal: string
}

const GEO_CACHE_PREFIX = 'weather-geo:'

interface GeoResult {
  latitude: number
  longitude: number
}

const WMO_MAP: Record<number, { text: string; emoji: string }> = {
  0: { text: '晴', emoji: '☀️' },
  1: { text: '晴间多云', emoji: '🌤' },
  2: { text: '多云', emoji: '⛅' },
  3: { text: '阴', emoji: '☁️' },
  45: { text: '雾', emoji: '🌫' },
  48: { text: '雾凇', emoji: '🌫' },
  51: { text: '毛毛雨', emoji: '🌦' },
  53: { text: '小雨', emoji: '🌦' },
  55: { text: '中雨', emoji: '🌧' },
  61: { text: '小雨', emoji: '🌦' },
  63: { text: '中雨', emoji: '🌧' },
  65: { text: '大雨', emoji: '🌧' },
  71: { text: '小雪', emoji: '🌨' },
  73: { text: '中雪', emoji: '🌨' },
  75: { text: '大雪', emoji: '❄️' },
  80: { text: '阵雨', emoji: '🌦' },
  81: { text: '阵雨', emoji: '🌧' },
  82: { text: '强阵雨', emoji: '⛈' },
  95: { text: '雷雨', emoji: '⛈' },
  96: { text: '雷雨冰雹', emoji: '⛈' },
  99: { text: '雷雨冰雹', emoji: '⛈' },
}

function wmoInfo(code: number): { text: string; emoji: string } {
  return WMO_MAP[code] || { text: '多云', emoji: '⛅' }
}

async function geocode(city: string): Promise<GeoResult | null> {
  if (!city) return null
  try {
    const cache = Taro.getStorageSync(GEO_CACHE_PREFIX + city)
    if (cache && cache.latitude) return cache as GeoResult
  } catch (e) {
    // 忽略缓存读取失败
  }
  try {
    const res = await Taro.request({
      url: `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=zh&format=json`,
      method: 'GET',
    })
    const first = (res.data as any)?.results?.[0]
    if (!first) return null
    const geo: GeoResult = { latitude: first.latitude, longitude: first.longitude }
    try {
      Taro.setStorageSync(GEO_CACHE_PREFIX + city, geo)
    } catch (e) {
      // 忽略缓存写入失败
    }
    return geo
  } catch (e) {
    return null
  }
}

function buildTips(days: WeatherDay[]): string[] {
  const tips: string[] = []
  const rainy = days.filter((d) => d.rainProb >= 45 || /雨|雪|雷/.test(d.text))
  if (rainy.length) tips.push('有降雨天，记得带伞和防水鞋')
  const cold = days.some((d) => d.tempMin <= 5)
  const hot = days.some((d) => d.tempMax >= 30)
  if (cold) tips.push('早晚偏冷，带一件保暖外套')
  if (hot) tips.push('白天较热，注意防晒和补水')
  if (!tips.length) tips.push('天气整体不错，适合按计划出行')
  return tips
}

function seasonalInfo(city: string | undefined, startDate?: string): WeatherInfo {
  return {
    days: [],
    tips: [],
    source: 'seasonal',
    seasonal: seasonalTip(city, startDate),
  }
}

/**
 * 行程天气：出发日期在 15 天内时拉取逐日预报，否则/失败时返回季节提醒。
 * 任何网络错误都静默降级，不影响行程详情页加载。
 */
export async function fetchTripWeather(
  city: string | undefined,
  startDate?: string,
  endDate?: string,
): Promise<WeatherInfo> {
  const place = city || ''
  if (!place || !startDate) return seasonalInfo(city, startDate)
  const today = todayStr()
  const startOffset = daysUntil(startDate)
  const end = endDate && endDate >= startDate ? endDate : startDate
  // 只拉取今天起 15 天内的日期，已结束的行程直接走季节提醒
  if (startOffset !== null && startOffset > 15) return seasonalInfo(city, startDate)
  if (end < today) return seasonalInfo(city, startDate)

  const rangeStart = startDate < today ? today : startDate
  const maxDate = addDays(today, 15)
  const rangeEnd = end > maxDate ? maxDate : end

  const geo = await geocode(place)
  if (!geo) return seasonalInfo(city, startDate)
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${geo.latitude}&longitude=${geo.longitude}` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&timezone=Asia%2FShanghai&start_date=${rangeStart}&end_date=${rangeEnd}`
    const res = await Taro.request({ url, method: 'GET' })
    const daily = (res.data as any)?.daily
    if (!daily?.time?.length) return seasonalInfo(city, startDate)
    const days: WeatherDay[] = (daily.time as string[]).map((date, i) => {
      const info = wmoInfo(Number(daily.weather_code?.[i]))
      return {
        date,
        text: info.text,
        emoji: info.emoji,
        tempMax: Math.round(Number(daily.temperature_2m_max?.[i])),
        tempMin: Math.round(Number(daily.temperature_2m_min?.[i])),
        rainProb: Math.round(Number(daily.precipitation_probability_max?.[i]) || 0),
      }
    })
    return { days, tips: buildTips(days), source: 'forecast', seasonal: '' }
  } catch (e) {
    return seasonalInfo(city, startDate)
  }
}
