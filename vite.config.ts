import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'

// 除标准部署入口外，再生成一份可用 file:// 打开的离线页面。
function offlinePage(): Plugin {
  return {
    name: 'outdoor-offline-page',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const html = bundle['index.html']
      const files = Object.values(bundle)
      const scripts = files.filter(file => file.type === 'chunk')
      const css = files.filter(file => file.type === 'asset' && file.fileName.endsWith('.css'))
      if (html?.type !== 'asset' || scripts.length !== 1 || css.length !== 1 || css[0].type !== 'asset') {
        this.error('离线导出需要一个 HTML、一个脚本和一个样式表。')
      }

      const script = scripts[0].code.replace(/<\/script/gi, '<\\/script')
      const style = css[0].source.toString().replace(/<\/style/gi, '<\\/style')
      const source = html.source.toString()
        .replace(/<script\b[^>]*\bsrc="[^"]+\.js"[^>]*><\/script>/, () => '<script type="module">' + script + '</script>')
        .replace(/<link\b[^>]*\bhref="[^"]+\.css"[^>]*>/, () => '<style>' + style + '</style>')
      if (!source.includes(script) || !source.includes(style)) this.error('离线资源未完整内嵌。')
      this.emitFile({ type: 'asset', fileName: 'offline.html', source })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [vue(), offlinePage()],
  server: { port: 5174, strictPort: true },
  preview: { port: 4174, strictPort: true },
  build: { modulePreload: false, cssCodeSplit: false },
})
