const DAY = 86_400_000
const UTC8 = 8 * 3_600_000
const localDate = (ms: number) => new Date(ms + UTC8)

export const dayOf = (ms: number) => Math.floor((ms + UTC8) / DAY)
export const midnight = (day: number) => day * DAY - UTC8
export function captureDate(ms: number) {
  const [year, month, day] = localDate(ms).toISOString().slice(0, 10).split('-')
  return year + '年' + month + '月' + day + '日'
}
export const clockTime = (ms: number) => localDate(ms).toISOString().slice(11, 19)
