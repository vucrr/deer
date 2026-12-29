import { View, Image, Text } from '@tarojs/components'

interface Props {
  src?: string
  className?: string
  emoji?: string
}

/** 封面容器：有图显示图，没图给统一的渐变占位 */
export default function Cover({ src, className, emoji = '🏞' }: Props) {
  return (
    <View className={`cover ${className || ''}`}>
      {src ? (
        <Image className="cover__img" src={src} mode="aspectFill" />
      ) : (
        <View className="cover__fallback">
          <Text className="cover__emoji">{emoji}</Text>
        </View>
      )}
    </View>
  )
}
