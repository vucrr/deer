/** 金额：2380 → ¥2,380 */
export function moneyText(value?: number): string {
  const n = Math.round(Number(value) || 0)
  return `¥${n.toLocaleString('en-US')}`
}

/** 数字输入解析，空值按 0 处理 */
export function toNumber(value: string | number | undefined): number {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? n : 0
}

/** 生成临时 id（清单项、行程项用） */
export function uid(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}
