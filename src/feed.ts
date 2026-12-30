import { acceptsTarget } from './alerts.ts'
import type { DisplayApi } from './useDisplay'

// 接口返回当天抓拍的完整列表。收到响应后再安排下一次请求，避免旧响应覆盖新数据。
export function startFeed(url: string, api: DisplayApi) {
  let stopped = false
  let timer: number
  let pending: AbortController

  async function refresh() {
    pending = new AbortController()
    const timeout = window.setTimeout(() => pending.abort(), 8000)
    try {
      const endpoint = new URL(url, window.location.href)
      const response = await fetch(endpoint, { cache: 'no-store', signal: pending.signal })
      if (!response.ok) throw new Error('HTTP ' + response.status)
      const body = await response.json()
      if (!acceptsTarget(body?.screen)) throw new Error('响应中的目标设备不匹配')
      const rows: unknown = Array.isArray(body) ? body : body?.events
      if (!Array.isArray(rows)) throw new Error('预期为抓拍记录数组')
      // 历史数据必须包含拍摄时间，不能用本次请求时间冒充。
      if (!stopped) api.loadSnapshot(rows.filter(row => row?.occurredAt != null), body?.previousSixDays)
    } catch (error) {
      if (!stopped) console.warn('事件列表更新失败，将保留当前画面并重试', error)
    } finally {
      window.clearTimeout(timeout)
      if (!stopped) timer = window.setTimeout(refresh, 5000)
    }
  }

  void refresh()
  return () => {
    stopped = true
    window.clearTimeout(timer)
    pending.abort()
  }
}
