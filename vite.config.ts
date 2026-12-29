import { readFileSync } from 'node:fs'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'
import { backgroundUrl, debugPhotos } from './src/alerts.ts'
import { readPosters } from './scripts/posters.ts'

function inlineImage(path: string) {
  if (path.startsWith('data:')) return path
  const url = new URL(path, new URL('./public/', import.meta.url))
  const ext = url.pathname.split('.').pop()!.toLowerCase()
  const mime = ext === 'jpg' ? 'jpeg' : ext
  return 'data:image/' + mime + ';base64,' + readFileSync(url).toString('base64')
}

// 两个离线入口各自携带默认屏别，复制到户外设备、改名后也能独立运行。
function outdoorPages(): Plugin {
  let posters: string[] = []
  return {
    name: 'outdoor-pages',
    enforce: 'post',
    transformIndexHtml() {
      // Vite 查找静态资源时用 decodeURI，含 #、+ 等保留字符的文件直接内嵌。
      posters = readPosters().map(path => decodeURI(path) === decodeURIComponent(path) ? path : inlineImage(path))
      return [{
        tag: 'script',
        attrs: { id: 'outdoor-posters', type: 'application/json' },
        children: JSON.stringify(posters),
        injectTo: 'head',
      }]
    },
    generateBundle(_, bundle) {
      const html = bundle['index.html']
      const files = Object.values(bundle)
      const scripts = files.filter(file => file.type === 'chunk')
      const css = files.filter(file => file.type === 'asset' && file.fileName.endsWith('.css'))
      if (html?.type !== 'asset' || scripts.length !== 1 || css.length !== 1 || css[0].type !== 'asset') {
        this.error('离线导出需要一个 HTML、一个脚本和一个样式表。')
      }

      let script = scripts[0].code.replace(/<\/script/gi, '<\\/script')
      // 在线版按需加载图片，离线版嵌入底图、宣传图和 F8 调试样图。
      for (const path of new Set([backgroundUrl, ...Object.values(debugPhotos)])) {
        if (!script.includes(path)) this.error('离线页面未找到素材引用 ' + path)
        script = script.replaceAll(path, inlineImage(path))
      }
      const style = css[0].source.toString().replace(/<\/style/gi, '<\\/style')
      const online = html.source.toString()
      const manifest = JSON.stringify(posters)
      if (!online.includes(manifest)) this.error('离线页面缺少宣传图清单。')
      const source = online
        .replace(manifest, () => JSON.stringify(posters.map(inlineImage)))
        .replace(/<script\b[^>]*\bsrc="[^"]+\.js"[^>]*><\/script>/, () => '<script type="module">' + script + '</script>')
        .replace(/<link\b[^>]*\bhref="[^"]+\.css"[^>]*>/, () => '<style>' + style + '</style>')
      if (!source.includes(script) || !source.includes(style)) this.error('离线资源未完整内嵌。')
      this.emitFile({ type: 'asset', fileName: 'offline.html', source })
      for (const screen of ['personnel', 'traffic']) {
        const page = source.replace(/(<meta name="outdoor-screen" content=")[^"]*"/, '$1' + screen + '"')
        if (!page.includes('<meta name="outdoor-screen" content="' + screen + '"')) {
          this.error('离线页面缺少屏别配置')
        }
        this.emitFile({ type: 'asset', fileName: screen + '.html', source: page })
      }
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [vue(), outdoorPages()],
  server: { port: 5174, strictPort: true },
  preview: { port: 4174, strictPort: true },
  build: { modulePreload: false, cssCodeSplit: false },
})
