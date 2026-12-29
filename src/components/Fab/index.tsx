import { View, Text } from '@tarojs/components'
import './index.less'

interface Props {
  text: string
  icon?: string
  raised?: boolean
  onClick: () => void
}

/** 悬浮新建按钮；tab 页传 raised 抬高到底部导航栏之上 */
export default function Fab({ text, icon = '＋', raised, onClick }: Props) {
  return (
    <View className={`fab ${raised ? 'fab--raised' : ''}`} onClick={onClick}>
      <Text className="fab__icon">{icon}</Text>
      <Text className="fab__text">{text}</Text>
    </View>
  )
}
