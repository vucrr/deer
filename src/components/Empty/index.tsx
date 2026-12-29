import { View, Text } from '@tarojs/components'
import './index.less'

interface Props {
  title: string
  desc?: string
  actionText?: string
  onAction?: () => void
}

export default function Empty({ title, desc, actionText, onAction }: Props) {
  return (
    <View className="empty">
      <View className="empty__icon">
        <Text className="empty__emoji">🧳</Text>
      </View>
      <Text className="empty__title">{title}</Text>
      {desc && <Text className="empty__desc">{desc}</Text>}
      {actionText && onAction && (
        <View className="empty__action" onClick={onAction}>
          <Text className="empty__action-text">{actionText}</Text>
        </View>
      )}
    </View>
  )
}
