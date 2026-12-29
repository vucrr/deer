import { useState } from 'react'
import { View, Text, Picker } from '@tarojs/components'
import { PROVINCE_NAMES, REGIONS, citiesOf, cityIndex, provinceIndex } from '@/utils/regions'
import './index.less'

interface Props {
  province?: string
  city?: string
  onChange: (province: string, city: string) => void
}

/** 目的地的省 / 市两列选择 */
export default function DestinationPicker({ province, city, onChange }: Props) {
  const fallback = REGIONS[0].name
  const activeProvince = province || fallback
  const [pickProvince, setPickProvince] = useState(activeProvince)
  const cities = citiesOf(pickProvince)
  const value: [number, number] = [provinceIndex(province), cityIndex(activeProvince, city)]

  const handleColumnChange = (e: any) => {
    if (e.detail.column === 0) {
      const next = PROVINCE_NAMES[e.detail.value]
      if (next) setPickProvince(next)
    }
  }

  const handleChange = (e: any) => {
    const [pi, ci] = e.detail.value as number[]
    const prov = PROVINCE_NAMES[pi] || fallback
    const provCities = citiesOf(prov)
    const pickedCity = provCities[ci] || provCities[0] || ''
    setPickProvince(prov)
    onChange(prov, pickedCity)
  }

  return (
    <Picker
      mode="multiSelector"
      range={[PROVINCE_NAMES, cities]}
      value={value}
      onColumnChange={handleColumnChange}
      onChange={handleChange}
      onCancel={() => setPickProvince(activeProvince)}
    >
      <View className="dest-picker">
        <Text className="dest-picker__label">目的地</Text>
        <Text className={`dest-picker__value ${province ? '' : 'dest-picker__value--placeholder'}`}>
          {province ? (province === city ? province : `${province} · ${city}`) : '选择省 / 市'}
        </Text>
        <Text className="dest-picker__arrow">›</Text>
      </View>
    </Picker>
  )
}
