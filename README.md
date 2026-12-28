# 江苏新构 · 厂区安全提醒

独立的 Vue 3、TypeScript 和 Vite 项目。开发、测试与部署均可单独进行。户外屏使用端口 5174，可以和 5173 上的监控总屏同时运行。

## 开发与构建

使用 Node.js 22.12 或更高版本和 npm，在包含 `package.json` 的项目目录运行以下命令。

```sh
npm ci
npm run dev
```

两块屏使用同一套程序，各自打开固定地址。若端口已被占用，可运行 `npm run dev -- --port 5175` 并替换地址中的端口。

| 设备 | 开发地址 | 默认轮播内容 | 独立离线文件 |
| --- | --- | --- | --- |
| 出入口一 | [人员安全提醒](http://localhost:5174/?screen=personnel) | 安全帽、反光衣、禁烟、危险区绕行 | `dist/personnel.html` |
| 出入口二 | [车辆安全提醒](http://localhost:5174/?screen=traffic) | 限速、停车、行驶方向、叉车避让 | `dist/traffic.html` |

页面优先使用地址中的 `?screen=personnel` 或 `?screen=traffic`，缺省或无法识别时按页面的 `outdoor-screen` 配置播放。`index.html` 和兼容旧部署的 `dist/offline.html` 默认显示人员屏。

| 命令 | 用途 |
| --- | --- |
| `npm test` | 验证轮播、预警优先级、重复推送和跨天行为 |
| `npm run type-check` | 检查 TypeScript 和 Vue 模板类型 |
| `npm run build` | 检查类型并生成部署版和离线版 |
| `npm run preview` | 在 [4174 端口](http://localhost:4174/) 预览部署版 |

服务器部署时将 `dist/index.html` 和 `dist/assets/` 放在同一目录下。两台设备使用服务器地址并分别保留上表中的查询参数。离线播放时只需将对应的 HTML 文件复制到设备上，用 Edge 或 Chrome 打开。文件已内嵌 Vue 运行时、脚本和样式，改名后仍保留原屏别。项目根目录的 `index.html` 是 Vite 开发入口，需要通过开发服务器访问。

## 现场播放

每屏默认循环播放四个主题，每条 15 秒。主画面底边的进度条随节目播放，暂停时保持进度。右侧四格仅用于预览，首格始终对应主画面。顶部时钟显示北京时间。

人员屏的安全帽和反光衣各有两张历史案例照片，逐轮交替。禁烟和车辆屏的叉车避让各有一张。六张照片均已裁去拍摄时间和摄像头点位，保留人脸马赛克、违规标注和人物放大框。主画面和右侧预览共用处理后的照片。暂无合适照片的主题保留空框。这些照片只随内置节目播放，不参与插播、上屏回执和违规计数。后端下发的常态节目使用自己的素材。

内置素材放在 `public/assets/reminders/`，由 `src/alerts.ts` 的 `routinePhotos` 按主题配置。请只放入已完成脱敏的照片，主画面、人物放大框和背景中的人脸都需检查。照片等比铺满画框。建议按主画面比例（1388 × 744）取景，为缩略图两侧的裁切和底边进度条留出余量。更换素材后重新构建，服务器版通过 `dist/assets/reminders/` 加载，离线文件直接内嵌图片。

常态列表分两行显示安全提示和简短做法。现场事件到达后立即打断常态节目，主画面标明“违规警示”或“现场预警”，显示事件名称、地点、发生时间及关联素材。超速事件可显示实测车速和限速。右栏新事件从顶部滑入，首行显示事件名称与时间，原有节目顺次下移。连续插播时只更新首行，结束后原来的节目回到首位。

每条插播 15 秒，连续事件依次展示，明火和烟雾优先。事件结束或撤回后，继续展示队列中的事件。队列为空时从被打断的节目重新播起。已展示的事件不会混入常态节目反复播放。

- **F8** 打开本屏调试面板，选择本屏适用的事件和地点后点击 **触发插播** 或按 Enter。面板自动收起，展示样式与现场插播一致。再次按 F8 可选择 **结束插播**。仅关闭面板可用 F8 或 Esc。
- 调试期间右下角临时预览本次页面内的累计调试增量。返回常态或真实事件到达时立即恢复正式数字。调试不写入存储，也不发送上屏回执。真实事件展示期间禁止调试抢占。
- 双击主画面或按 F 切换全屏。空格暂停或继续常态节目，左右键切换节目。暂停不阻塞插播，插播后保留原暂停状态。右侧列表只展示，不响应点击。

## 统计口径

**今日违规上屏** 统计北京时间当日首次在本屏可见的违规事件数，**近7天违规上屏** 为今日及之前六个自然日的合计。同一事件按稳定的 `id` 只计一次。常态轮播、收到消息、等待上屏、补图、重复推送、在首次展示前撤回的事件均不增加次数。

- 两屏分开保存当日已展示的 ID 和最近七天的每日次数。旧版合并记录保留在原处，不计入任一屏。存储不可用时改为内存计数。北京时间零点清理旧事件，继续常态播放。
- 后端可在当日事件中附带该屏的 `shownAt` 回执时间，恢复已展示事件并去重。`previousSixDays` 仅统计之前六个完整自然日，不含今天。可传本屏的次数，或按屏提供 `{ "personnel": 3, "traffic": 9 }`。无后端历史时按本机该屏的可用记录计算。
- 默认烟雾、明火和人车防撞属于风险预警，不计违规。可用 `isViolation` 字段指定分类。事件是否通知、处置不代表已上屏。

## 后端接入

### 按屏分发

| 屏别 | 可接收的事件类型 |
| --- | --- |
| `personnel` | `helmet`、`reflective`、`smoking`、`intrusion`、`loitering` |
| `traffic` | `speeding`、`illegal_parking`、`wrong_way`、`collision` |
| 两屏共享的消防插播 | `smoke`、`flame` |

程序按 `type` 筛选节目和事件，地点 `area` 只用于展示和提示语选择。可选的 `screen` 字段能进一步限定目标屏。未指定目标的消防预警可在两屏插播。常态节目只接收本屏的人员或车辆类型。两台设备打开后各自连接后端，调试操作仅影响当前页面。

### 实时推送与上屏回执

Vue 挂载后可在现有 WebSocket 或 SSE 接收端调用 `window.outdoorDisplay`。使用推送时保持 `outdoor-feed` 为空，避免把不完整的轮询列表当作撤回指令。

```js
const display = window.outdoorDisplay
window.addEventListener('outdoor:shown', ({ detail }) => {
  // 按 detail.screen 和 detail.id 幂等保存回执。
  // 其他字段包括 type、isViolation 和 ISO 格式的 shownAt。
})

display.pushAlert({
  id: 'capture-102', type: 'helmet', area: '联合厂房',
  occurredAt: new Date().toISOString()
})
display.pushAlert({
  id: 'capture-102', type: 'helmet', maskedPhoto: '/captures/102-masked.jpg',
  maskedVideo: '/captures/102-clip-masked.mp4'
})
```

- `display.screen` 为当前屏别，只读。上面的安全帽示例只会在人员屏播放。
- `pushAlert(event)` 适用于实时消息，未附时间时以本机接收时间为准。补传时使用相同的 `id` 和 `type`，省略的字段保持原值，当前进度不重置。图片、缩略图、视频和片中时间点可分别传 `null` 清除。
- `resolve(id)` 结束对应插播或撤销正在排队的事件，已上屏的次数保留。
- `setPlaylist(items)` 更新常态节目。每项提供 `id`、`type`，可选 `title`、`tip`、`maskedPhoto`、`maskedThumbnail`、`maskedVideo`。无有效内容时保留原节目。
- `loadSnapshot(events, previousSixDays?, playlist?)` 可用于初始化、断线重连和跨日同步。使用当天完整事件列表，规则见下节。
- `outdoor:shown` 在页面可见且主画面已更新后发出。前端不预设回传地址，后端可按设备和事件 ID 保存回执，加载快照时将同一设备的上屏时间传回。

### HTTP 列表

找到部署页或对应离线文件顶部的 `outdoor-feed`，在 `content` 填入实际的抓拍列表地址，保存后刷新即可。示例地址如下。

```html
<meta name="outdoor-feed" content="/api/outdoor/captures" />
```

推荐通过 HTTP 或 HTTPS 同源部署页面、接口和图片。跨域接口需允许页面来源。双击打开 HTML 时浏览器可能限制网络请求。

请求会自动携带 `screen=personnel` 或 `screen=traffic`。页面在配置后立即请求，随后每次请求结束 5 秒后再发起 GET，8 秒超时，失败时自动重试。可返回当天完整事件数组，或返回包含 `events`、可选的 `playlist` 和 `previousSixDays` 的对象。若响应顶层带有 `screen` 且与本屏不符，整次响应会被忽略。HTTP 事件须提供 `occurredAt`。

只接收北京时间当天已发生的有效事件。首次出现在快照中的事件须在最近 15 秒内发生且尚未处置、未上屏，才能触发插播。已入队的事件继续等待。快照中消失的事件会撤销，`events: []` 清空现场插播和队列，保留常态节目与上屏次数。

下面的时间和图片路径仅说明字段格式，联调时请换成北京时间当天已发生的记录和实际可访问的脱敏图片地址。

```json
{
  "screen": "traffic",
  "previousSixDays": 12,
  "playlist": [
    { "id": "speeding", "type": "speeding", "maskedVideo": "/safety/driving.mp4" },
    { "id": "illegal_parking", "type": "illegal_parking", "maskedPhoto": "/safety/parking.jpg" },
    { "id": "wrong_way", "type": "wrong_way", "maskedPhoto": "/safety/route.jpg" },
    { "id": "collision", "type": "collision", "maskedPhoto": "/safety/forklift.jpg" }
  ],
  "events": [{
    "id": "capture-101",
    "type": "speeding",
    "isViolation": true,
    "maskedPhoto": "/captures/101-masked.jpg",
    "maskedThumbnail": "/captures/101-thumb-masked.jpg",
    "maskedVideo": "/captures/101-masked.mp4",
    "eventOffsetSeconds": 12,
    "title": "请减速慢行",
    "tip": "遵守厂区限速，注意行车安全",
    "area": "出入口二",
    "occurredAt": "2026-12-21T10:17:10+08:00",
    "speed": 36,
    "limit": 20
  }]
}
```

| 字段 | 用法 |
| --- | --- |
| `id` | 每条抓拍使用唯一且稳定的字符串或数字，供更新与去重使用 |
| `type` | 事件类型，决定默认提醒、车速字段和消防配色 |
| `screen` | 可选的目标屏别，取值为 `personnel` 或 `traffic` |
| `occurredAt` | 抓拍时间，使用带时区的 ISO 时间或毫秒时间戳。列表接口必须提供，页面按北京时间过滤和显示 |
| `maskedPhoto` | 已脱敏图片的完整 URL 或相对页面的路径。无图可传 `null`。同一张图内容更新时建议更换 URL 或增加版本参数。页面不处理人脸或车牌 |
| `maskedThumbnail` | 可选的脱敏缩略图地址。省略时右侧使用 `maskedPhoto`，也可仅传抓拍图 |
| `maskedVideo` | 可选的脱敏视频地址。建议提供事件前后各 5 秒的短片，并同时提供抓拍图。播放器不处理人脸和车牌 |
| `eventOffsetSeconds` | 较长录像中的事件时间点，单位为秒。传入 12 时播放第 7 至 17 秒，到达录像边界会截短。已剪好短片可省略该字段，默认从片头播放 |
| `title` | 可选的公开提醒，留空使用类型默认文案。小屏建议使用 5 至 8 个字，例如“请佩戴安全帽” |
| `tip` | 可选的第二行提示，建议不超过 20 字。新记录省略时按事件类型和地点选择默认文案。厂门与主干道的超速提示统一为“遵守厂区限速，注意行车安全”。传空字符串可只显示主句。与主句完全相同时自动隐藏 |
| `area` | 可选的地点简称，缺省显示“厂区” |
| `speed`、`limit` | 车速和限速，单位 km/h。只在 `speeding` 类型显示，数值缺失时隐藏对应字段 |
| `resolved` | `true` 表示已处置，停止插播或移出队列。也接受 `status: "archived"` 或 `resolvedAt` |
| `isViolation` | 可选布尔值，是否计入违规上屏次数 |
| `shownAt` | 本屏先前已展示的回执时间，仅快照恢复使用，时间格式同 `occurredAt` |

## 代码结构

- `src/App.vue` 管理播放定时、可见帧确认、键盘和外部接口。`src/components/DebugPanel.vue` 是 F8 面板。
- `src/useDisplay.ts` 管理常态节目、插播队列与优先级。可调整 `DURATION`、`ALERT_DURATION`。上屏记录在 `src/displayLog.ts` 中。
- `src/alerts.ts` 定义默认节目、事件校验和文案。`src/feed.ts` 适配 HTTP 接口，`src/time.ts` 负责北京时间换算。
- `src/components/AlertPanel.vue` 组织主画面。`WallHeading.vue`、`ThumbnailRail.vue` 和 `ReminderBand.vue` 分别显示顶部、右侧和底栏。
- `CapturePlayer.vue` 播放视频，视频失败时回退到同条记录的脱敏图片，`src/clip.ts` 计算播放区间。
