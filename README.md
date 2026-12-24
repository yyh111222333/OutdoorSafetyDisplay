# 江苏新构 · 户外抓拍轮播屏

独立的 Vue 3、TypeScript 和 Vite 项目。开发、测试与部署均可单独进行。户外屏使用端口 5174，可以和 5173 上的监控总屏同时运行。

## 开发与构建

使用 Node.js 22.12 或更高版本和 npm，在包含 `package.json` 的项目目录运行以下命令。

```sh
npm ci
npm run dev
```

浏览器打开 [户外抓拍轮播屏](http://localhost:5174/)。如果端口已被占用，可运行 `npm run dev -- --port 5175` 指定其他端口。

| 命令 | 用途 |
| --- | --- |
| `npm test` | 验证轮播、预警优先级、重复推送和跨天行为 |
| `npm run type-check` | 检查 TypeScript 和 Vue 模板类型 |
| `npm run build` | 检查类型并生成部署版和离线版 |
| `npm run preview` | 在 [4174 端口](http://localhost:4174/) 预览部署版 |

部署到服务器时，请将 `dist/index.html` 和 `dist/assets/` 放在同一目录下。直接在户外设备上播放时，只需复制 `dist/offline.html`，用 Edge 或 Chrome 双击打开。该文件已内嵌 Vue 运行时、脚本和样式，可重命名为 `index.html`。项目根目录的 `index.html` 是 Vite 开发入口，需要通过开发服务器访问。

## 代码结构

- `src/App.vue` 管理换片定时、全屏、键盘和现场接口注册。
- `src/components/AlertPanel.vue` 组织主画面、右侧缩略图和底栏。`CapturePlayer.vue` 播放视频，`ThumbnailRail.vue` 滚动缩略图。`src/clip.ts` 计算播放区间。布局在 `src/style.css` 中定义。
- `src/useDisplay.ts` 管理轮播列表和优先级。可调整 `DURATION` 修改每条停留毫秒数。
- `src/alerts.ts` 定义事件类型及示例。时间换算在 `src/time.ts` 中。
- `src/feed.ts` 负责可选的 HTTP 轮询。如需匹配其他响应格式，在此文件中转换抓拍列表。

## 现场播放

每条停留 15 秒，按发生时间从新到旧循环。右侧四格自下向上滚动，第一格对应左侧主画面和下方信息，余下三格预览后续记录。记录不足四条时多余位置留空。同一事件的图片、缩略图和视频使用同一个事件 ID。

左侧优先静音播放已脱敏的短视频，短片在该事件的展示时间内循环。视频缺失、加载失败或指定的事件时间点超出录像时，显示同一事件的抓拍图。无图无视频时保留空框。画面居中等比填充，边缘可能裁切。

底栏显示安全提醒、地点、抓拍日期和时间，按北京时间显示到秒。超速事件另显示车速和限速。未处置的明火、烟雾使用红色提醒。

只播放北京时间当日的记录，零点自动清空。当天没有记录时保留空框，底部显示一条安全提示。

- 双击画面或按 F 切换全屏。
- 空格暂停或继续视频和轮播，左右方向键切换上一条、下一条。
- 未配置数据源时默认轮播四条无图示例，画面不标注示例字样。现场启用前请配置数据源。页面没有调试窗口或模拟按钮。

## 后端接入

### HTTP 列表

找到部署页 `index.html` 或 `offline.html` 顶部的 `outdoor-feed`，在 `content` 填入实际的抓拍列表地址，保存后刷新即可。示例地址如下。

```html
<meta name="outdoor-feed" content="/api/outdoor/captures" />
```

推荐通过 HTTP 或 HTTPS 同源部署页面、接口和图片。跨域接口需允许页面来源。双击打开 HTML 时浏览器可能限制网络请求。

配置后立即停用本地示例。页面发送 GET 请求，预期返回当天全部记录的 JSON 数组。每次请求完成 5 秒后再刷新，8 秒未响应时中止本次请求。请求失败时保留最近一次成功获取的当日列表，继续重试。返回 `[]` 会清空列表。

下面的时间和图片路径仅说明字段格式，联调时请换成北京时间当天已发生的记录和实际可访问的脱敏图片地址。

```json
[
  {
    "id": "capture-101",
    "type": "speeding",
    "maskedPhoto": "/captures/101-masked.jpg",
    "maskedThumbnail": "/captures/101-thumb-masked.jpg",
    "maskedVideo": "/captures/101-masked.mp4",
    "eventOffsetSeconds": 12,
    "title": "请减速慢行",
    "area": "出入口二",
    "occurredAt": "2026-12-21T10:17:10+08:00",
    "speed": 36,
    "limit": 20
  }
]
```

| 字段 | 用法 |
| --- | --- |
| `id` | 每条抓拍使用唯一且稳定的字符串或数字，供更新与去重使用 |
| `type` | 事件类型，决定默认提醒、车速字段和消防配色 |
| `occurredAt` | 抓拍时间，使用带时区的 ISO 时间或毫秒时间戳。列表接口必须提供，页面按北京时间过滤和显示 |
| `maskedPhoto` | 已脱敏图片的完整 URL 或相对页面的路径。无图可传 `null`。同一张图内容更新时建议更换 URL 或增加版本参数。页面不处理人脸或车牌 |
| `maskedThumbnail` | 可选的脱敏缩略图地址。省略时右侧使用 `maskedPhoto`，也可仅传抓拍图 |
| `maskedVideo` | 可选的脱敏视频地址。建议提供事件前后各 5 秒的短片，并同时提供抓拍图。播放器不处理人脸和车牌 |
| `eventOffsetSeconds` | 较长录像中的事件时间点，单位为秒。传入 12 时播放第 7 至 17 秒，到达录像边界会截短。已剪好短片可省略该字段，默认从片头播放 |
| `title` | 可选的公开提醒，留空使用类型默认文案。小屏建议使用 5 至 8 个字，例如“请佩戴安全帽” |
| `area` | 可选的地点简称，缺省显示“厂区” |
| `speed`、`limit` | 车速和限速，单位 km/h。只在 `speeding` 类型显示，数值缺失时隐藏对应字段 |
| `resolved` | 可选布尔值，已处置的消防事件恢复普通提醒配色 |

支持的类型有 `helmet`、`reflective`、`intrusion`、`loitering`、`smoking`、`speeding`、`illegal_parking`、`wrong_way`、`collision`、`flame` 和 `smoke`。

### 页面内推送

如果已有 WebSocket 等推送渠道，保持 `outdoor-feed` 为空，避免轮询覆盖推送数据。在 Vue 挂载后调用 `window.outdoorDisplay`。

- 初始化时调用 `loadSnapshot(events)` 传入当日完整数组。还没有数据时调用 `loadSnapshot([])`，清除本地示例。
- 调用 `pushAlert(event)` 添加事件。新近发生的未处置事件优先展示，明火、烟雾在前 15 秒内优先于普通提醒。已处置或延迟达到 15 秒的记录加入当日轮播。
- 使用相同的 `id` 和 `type` 再次推送可更新视频、图片、标题、地点、时间、车速和限速。省略的字段保持原值，当前播放进度不重置。图片、缩略图、视频和片中时间点各自传 `null` 即可清除。
- 调用 `resolve(id)` 或传入 `resolved: true`、`status: 'archived'` 标记已处置，当天仍可轮播。

```js
const display = window.outdoorDisplay
display.loadSnapshot([])
display.pushAlert({
  id: 'capture-102', type: 'helmet', area: '联合厂房',
  occurredAt: new Date().toISOString(), title: '请佩戴安全帽'
})
// 图像处理完成后，按同一事件 ID 补图。
display.pushAlert({
  id: 'capture-102', type: 'helmet', maskedPhoto: '/captures/102-masked.jpg',
  maskedVideo: '/captures/102-clip-masked.mp4'
})
```
