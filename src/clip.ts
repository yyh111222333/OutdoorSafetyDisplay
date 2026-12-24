// 已剪短片直接循环。较长录像按事件在片中的位置截取前后各 5 秒。
export function clipBounds(duration: number, offset?: number) {
  if (duration <= 0 || Number.isNaN(duration)) return null
  if (offset === undefined) return { start: 0, end: duration }
  if (!Number.isFinite(offset) || offset < 0 || offset > duration) return null
  return { start: Math.max(0, offset - 5), end: Math.min(duration, offset + 5) }
}
