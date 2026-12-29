import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const directory = fileURLToPath(new URL('../public/posters/', import.meta.url))
const order = new Intl.Collator('zh-CN', { numeric: true })

// 在开发页面刷新和正式构建时读取。两块屏使用同一份已排序的清单。
export function readPosters(dir = directory) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter(file => file.isFile() && !file.name.startsWith('.') && /\.(?:jpe?g|png|webp)$/i.test(file.name))
    .map(file => file.name)
    .sort(order.compare)
    .map(name => {
      const version = Math.trunc(statSync(join(dir, name)).mtimeMs)
      return './posters/' + encodeURIComponent(name) + '?v=' + version
    })
}
