import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { View, Text, Image } from '@tarojs/components'
import './index.less'

const TABS = [
  {
    pagePath: 'pages/home/index',
    url: '/pages/home/index',
    text: '首页',
    icon: '/assets/tabbar/home.png',
    activeIcon: '/assets/tabbar/home-select.png',
  },
  {
    pagePath: 'pages/plan/index',
    url: '/pages/plan/index',
    text: '规划',
    icon: '/assets/tabbar/plan.png',
    activeIcon: '/assets/tabbar/plan-select.png',
  },
  {
    pagePath: 'pages/record/index',
    url: '/pages/record/index',
    text: '记录',
    icon: '/assets/tabbar/record.png',
    activeIcon: '/assets/tabbar/record-select.png',
  },
  {
    pagePath: 'pages/food/index',
    url: '/pages/food/index',
    text: '美食',
    icon: '/assets/tabbar/food.png',
    activeIcon: '/assets/tabbar/food-select.png',
  },
]

function routeIndexOf(route?: string): number {
  if (route) {
    const idx = TABS.findIndex((t) => t.pagePath === route)
    if (idx >= 0) return idx
  }
  try {
    const pages = Taro.getCurrentPages()
    const current = pages[pages.length - 1] as any
    const path = String(current?.route || current?.__route__ || '').replace(/^\//, '')
    const idx = TABS.findIndex((t) => t.pagePath === path)
    return idx >= 0 ? idx : 0
  } catch (e) {
    return 0
  }
}

/** 自定义底部导航：图标 18px、文字 12px，原生 tabBar 无法调整字号所以改用自定义组件 */
export default function CustomTabBar() {
  const [selected, setSelected] = useState(() => routeIndexOf())

  useEffect(() => {
    const onSync = (route?: string) => {
      setSelected(routeIndexOf(route))
    }
    Taro.eventCenter.on('tabBarSync', onSync)
    // 首次挂载时再读一次当前路由，避免页面 useDidShow 早于组件挂载导致高亮丢失
    setSelected(routeIndexOf())
    return () => {
      Taro.eventCenter.off('tabBarSync', onSync)
    }
  }, [])

  const handleSwitch = (index: number) => {
    if (index === selected) return
    setSelected(index)
    Taro.switchTab({ url: TABS[index].url })
  }

  return (
    <View className="custom-tab">
      <View className="custom-tab__bar">
        {TABS.map((tab, index) => {
          const active = selected === index
          return (
            <View
              key={tab.pagePath}
              className={`custom-tab__item ${active ? 'custom-tab__item--active' : ''}`}
              onClick={() => handleSwitch(index)}
            >
              <View className="custom-tab__icon-wrap">
                <Image
                  className="custom-tab__icon"
                  src={active ? tab.activeIcon : tab.icon}
                  mode="aspectFit"
                />
              </View>
              <Text className="custom-tab__text">{tab.text}</Text>
            </View>
          )
        })}
      </View>
    </View>
  )
}
