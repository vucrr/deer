import { View, Text } from '@tarojs/components'
import './index.less'

interface Props {
  value: number
  onChange?: (value: number) => void
  size?: 'sm' | 'md'
}

const STARS = [1, 2, 3, 4, 5]

/** 五星评分：只读展示传 value 即可，可点改传 onChange */
export default function Rating({ value, onChange, size = 'sm' }: Props) {
  return (
    <View className={`rating rating--${size}`}>
      {STARS.map((n) => (
        <Text
          key={n}
          className={`rating__star ${n <= Math.round(value || 0) ? 'rating__star--on' : ''}`}
          onClick={() => onChange && onChange(n)}
        >
          ★
        </Text>
      ))}
    </View>
  )
}
