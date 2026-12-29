export interface ChecklistTemplate {
  key: string
  name: string
  items: string[]
}

export const CHECKLIST_TEMPLATES: ChecklistTemplate[] = [
  {
    key: 'basic',
    name: '基础出行',
    items: ['身份证/护照', '手机充电器', '充电宝', '换洗衣物', '洗漱用品', '常用药品'],
  },
  {
    key: 'beach',
    name: '海边度假',
    items: ['泳衣', '防晒霜', '太阳镜', '遮阳帽', '沙滩拖鞋', '防水袋'],
  },
  {
    key: 'outdoor',
    name: '徒步露营',
    items: ['登山鞋', '冲锋衣', '登山杖', '头灯', '驱蚊液', '急救包'],
  },
  {
    key: 'city',
    name: '城市观光',
    items: ['舒适的步行鞋', '雨伞', '便携水杯', '提前预约门票'],
  },
  {
    key: 'photo',
    name: '拍摄装备',
    items: ['相机', '备用电池', '存储卡', '三脚架'],
  },
]

export const BUDGET_CATEGORIES = ['交通', '住宿', '餐饮', '门票', '购物', '其他']
