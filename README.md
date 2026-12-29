# 江苏新构 · AI+厂区安全信息管控屏

独立的 Vue 3、TypeScript 和 Vite 项目。开发、测试与部署均可单独进行。户外屏使用端口 5174，可以和 5173 上的监控总屏同时运行。

## 开发与构建

使用 Node.js 22.12 或更高版本和 npm，在包含 `package.json` 的项目目录运行以下命令。

```sh
npm ci
npm run dev
```

两块屏使用同一套程序，各自打开固定地址。若端口已被占用，可运行 `npm run dev -- --port 5175` 并替换地址中的端口。

| 设备 | 开发地址 | 展示内容 | 独立离线文件 |
| --- | --- | --- | --- |
| 出入口一 | [一号屏](http://localhost:5174/?screen=personnel) | 品牌页、安全宣传图与预警 | `dist/personnel.html` |
| 出入口二 | [二号屏](http://localhost:5174/?screen=traffic) | 品牌页、安全宣传图与预警 | `dist/traffic.html` |

两个入口保留各自的设备编号。两台设备的系统时钟校准后，按相同时间播放同一页，错时开机也能对齐。地址中的 `screen` 优先于页面的 `outdoor-screen` 配置。[单机预览](http://localhost:5174/) 和 `dist/offline.html` 每次打开从 10 秒品牌页开始。

| 命令 | 用途 |
| --- | --- |
| `npm test` | 验证宣传图顺序、轮播时长、预警优先级、重复推送和跨天行为 |
| `npm run type-check` | 检查 TypeScript 和 Vue 模板类型 |
| `npm run build` | 检查类型并生成部署版和离线版 |
| `npm run preview` | 在 [4174 端口](http://localhost:4174/) 预览部署版 |

服务器部署时将 `dist/index.html`、`dist/assets/` 和 `dist/posters/` 放在同一目录下。两台设备使用服务器地址并分别保留上表中的查询参数。离线播放时只需将对应的 HTML 文件复制到设备上，用 Edge 或 Chrome 打开。文件已内嵌全部宣传图、底图、调试样图、Vue 运行时、脚本和样式，改名后仍保留原屏别。项目根目录的 `index.html` 是 Vite 开发入口，需要通过开发服务器访问。

## 现场播放

默认轮播从江苏新构 Logo 页开始，10 秒后按《安全宣传轮播.pptx》的顺序连续播放 14 张宣传图，每张 10 秒。第 14 张结束后回到 Logo 页，整轮 2 分 30 秒。宣传图只保留正文，顶部统一显示大屏的单位标识、标题和实时北京时间。

收到现场预警后立即插播，画框下沿显示本条预警的进度。左栏突出显示事件名称、行动提示、地点和时间。右侧优先播放本次事件的脱敏录像，录像不可用时依次尝试同一条记录的抓拍和缩略图。没有可用画面时，右侧仅显示深蓝背景。单条插播 15 秒，普通事件依次播放，明火和烟雾优先。最后一条结束或撤回后，固定屏按系统时钟恢复同步，单机预览或手动翻页时从原进度继续。现场插播不借用调试样图。

### 快捷键

| 按键 | 操作 |
| --- | --- |
| 1 / 2 | 显示品牌页 / 从第一张宣传图开始 |
| ← / → | 上一页 / 下一页，包含品牌页 |
| 空格 | 暂停或继续常态轮播 |
| Home | 恢复按系统时钟同步播放 |
| F 或双击 | 切换全屏 |
| F8 | 打开或收起本机调试面板，选择类型和地点后按 Enter 插播，默认预览未穿反光衣 |
| Esc | 关闭调试面板 |

手动翻页或暂停会暂时退出双屏同步。预警期间翻页、暂停和校时键均不生效，暂停期间收到预警仍会立即插播。

调试时有对应样图的类型可预览同类打码样图，其余类型只在左栏显示事件信息。F8 可提前结束调试。调试只影响本机，不写入正式记录，现场事件优先。

### 增加或更换宣传图

1. 将 JPG、JPEG、PNG 或 WebP 图片直接放进项目的 [public/posters](public/posters/) 文件夹。以 `15-用电安全.jpg`、`16-高处作业.png` 这样的编号命名，按数字从小到大播放。改编号可以调整顺序，移出文件夹即可下架。
2. 每加一张，一轮就延长 10 秒。放图后刷新开发页面即可查看，按 `2` 从第一张开始，也可以按方向键翻页。文件夹为空时只显示 Logo 页，仍能插播预警。某张图加载失败时，该页暂时显示 Logo，下一轮会再试。
3. 正式更新时，Windows 上双击项目根目录的 [更新宣传图.cmd](更新宣传图.cmd)，或运行 `npm run build`。打开 [dist/offline.html](dist/offline.html) 检查后，按上面的部署步骤同时更新两台设备，保证文件和页序一致。构建会重新生成 `dist`，请把原图保存在 `public/posters`。

**图片尺寸** 建议使用 1920 × 956 像素的横图，直接放宣传正文。屏幕顶部 124 像素由系统绘制，图片中不用放抬头和时钟。其他比例等比完整显示，空余部分留深蓝底。若从同版式 PPT 导出 1920 × 1080 的整页图，先裁去顶部 124 像素。PPT 本身无需放进项目。

### 待机和插播素材

`public/assets/blue-horizon.png` 是待机页底图，也以 12% 不透明度铺在整屏底层。右侧媒体区独立使用不透明深蓝底。`src/alerts.ts` 中的 `debugPhotos` 仅供 F8 手动调试，引用 `public/assets/reminders/` 下的打码样图。替换素材后重新构建。下发素材应在到达前端前完成脱敏，包括背景人物和放大区域。

## 统计口径

统计仅用于后台回执和去重，不在屏幕下方展示。**今日违规上屏** 统计北京时间当日首次在本屏可见的违规事件数，**近7天违规上屏** 为今日及之前六个自然日的合计。同一事件按稳定的 `id` 只计一次。品牌页、宣传图、收到消息、等待上屏、补图、重复推送、在首次展示前撤回的事件均不增加次数。

- 两屏分开保存当日已展示的 ID 和最近七天的每日次数。旧版合并记录保留在原处，不计入任一屏。存储不可用时改为内存计数。北京时间零点清理旧事件并恢复常态播放。
- 后端可在当日事件中附带该屏的 `shownAt` 回执时间，恢复已展示事件并去重。`previousSixDays` 仅统计之前六个完整自然日，不含今天。可传本屏的次数，或按屏提供 `{ "personnel": 3, "traffic": 9 }`。无后端历史时按本机该屏的可用记录计算。
- 默认烟雾、明火和人车防撞属于风险预警，不计违规。可用 `isViolation` 字段指定分类。事件是否通知、处置不代表已上屏。

## 后端接入

### 同屏分发

两台终端都接收以下类型。推送端应将同一条消息发到两台终端。

| 类别 | 事件类型 |
| --- | --- |
| 人员 | `helmet`、`reflective`、`smoking`、`intrusion`、`loitering` |
| 车辆 | `speeding`、`illegal_parking`、`wrong_way`、`collision` |
| 消防 | `smoke`、`flame` |

同屏发布时省略预警及 HTTP 响应中的 `screen` 字段。为兼容明确指定终端的消息，带有目标编号的内容仍只在匹配的设备生效。按终端分别保存去重记录和回执。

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
  maskedVideo: '/captures/102-clip-masked.mp4',
  boxes: [{ x: 0.32, y: 0.4, width: 0.14, height: 0.39, label: '未戴安全帽', start: 2, end: 4 }]
})
```

- `display.screen` 为当前屏别，只读。事件推送和归档由后端负责。
- `pushAlert(event)` 适用于实时消息，未附时间时以本机接收时间为准。补传时使用相同的 `id` 和 `type`，省略的字段保持原值，当前进度不重置。图片、缩略图、视频和片中时间点可分别传 `null` 清除。
- `resolve(id)` 结束对应插播或撤销正在排队的事件，已上屏的次数保留。
- 保留 `setPlaylist(items)` 兼容旧版调用。传入的节目单、快照的第三个参数和 HTTP 响应中的 `playlist` 均会被忽略。
- `loadSnapshot(events, previousSixDays?)` 可用于初始化、断线重连和跨日同步。使用当天完整事件列表，规则见下节。
- `outdoor:shown` 在页面可见且主画面已更新后发出。前端不预设回传地址，后端可按设备和事件 ID 保存回执，加载快照时将同一设备的上屏时间传回。

### HTTP 列表

找到部署页或对应离线文件顶部的 `outdoor-feed`，在 `content` 填入实际的抓拍列表地址，保存后刷新即可。示例地址如下。

```html
<meta name="outdoor-feed" content="/api/outdoor/captures" />
```

推荐通过 HTTP 或 HTTPS 同源部署页面、接口和图片。跨域接口需允许页面来源。双击打开 HTML 时浏览器可能限制网络请求。

两端原样请求同一个 URL。页面在配置后立即请求，随后每次请求结束 5 秒后再发起 GET，8 秒超时，失败时自动重试。可返回当天完整事件数组，或返回包含 `events` 和可选的 `previousSixDays` 的对象。若响应顶层带有 `screen` 且与本屏不符，整次响应会被忽略。HTTP 事件须提供 `occurredAt`。

只接收北京时间当天已发生的有效事件。首次出现在快照中的事件须在最近 15 秒内发生且尚未处置、未上屏，才能触发插播。已入队的事件继续等待。快照中消失的事件会撤销，`events: []` 清空现场插播和队列，恢复常态播放，保留上屏次数。

下面的时间和图片路径仅说明字段格式，联调时请换成北京时间当天已发生的记录和实际可访问的脱敏图片地址。

```json
{
  "previousSixDays": 12,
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
| `type` | 事件类型，决定默认提醒和安全提示 |
| `screen` | 可选的目标屏别，取值为 `personnel` 或 `traffic` |
| `occurredAt` | 抓拍时间，使用带时区的 ISO 时间或毫秒时间戳。列表接口必须提供，页面按北京时间过滤和显示 |
| `maskedPhoto` | 已脱敏图片的完整 URL 或相对页面的路径。无图可传 `null`。同一张图内容更新时建议更换 URL 或增加版本参数。页面不处理人脸或车牌 |
| `maskedThumbnail` | 可选的脱敏缩略图地址。抓拍图不可用时使用 |
| `maskedVideo` | 可选的脱敏视频地址。建议提供事件前后各 5 秒的短片，并同时提供抓拍图。播放器不处理人脸和车牌 |
| `boxes` | 可选识别框数组，`x/y` 为左上角，`width/height` 为宽高，均以原始画面的 0～1 比例表示。`label` 缺省时使用事件名称。可选 `start/end` 按原视频秒数控制显示时段。已有红框的素材可省略，补传 `null` 或空数组可清空 |
| `eventOffsetSeconds` | 较长录像中的事件时间点，单位为秒。传入 12 时播放第 7 至 17 秒，到达录像边界会截短。已剪好短片可省略该字段，默认从片头播放 |
| `title` | 事件行动提醒，建议 5 至 8 个字 |
| `tip` | 补充说明。预警有自定义提示时优先显示该提示 |
| `area` | 可选的地点简称，缺省显示“厂区” |
| `speed`、`limit` | 车速和限速，单位 km/h。只在 `speeding` 类型显示，数值缺失时隐藏对应字段 |
| `resolved` | `true` 表示已处置，停止插播或移出队列。也接受 `status: "archived"` 或 `resolvedAt` |
| `isViolation` | 可选布尔值，是否计入违规上屏次数 |
| `shownAt` | 本屏先前已展示的回执时间，仅快照恢复使用，时间格式同 `occurredAt` |

## 代码结构

- `src/App.vue` 管理播放定时、可见帧确认、键盘和外部接口。`src/components/DebugPanel.vue` 是 F8 面板。
- `src/useDisplay.ts` 管理常态翻页、插播队列与优先级。`DURATION` 为常态每页时长，`ALERT_DURATION` 为单条预警时长。上屏记录在 `src/displayLog.ts` 中。
- `src/alerts.ts` 定义调试样图、事件校验和文案。`src/feed.ts` 适配 HTTP 接口，`src/time.ts` 负责北京时间换算。
- `src/components/AlertPanel.vue` 组织主画面。`WallHeading.vue`、`InfoPanel.vue` 和 `MediaFrame.vue` 分别负责通栏、左侧信息和右侧画框。
- `CapturePlayer.vue` 播放视频，视频失败时回退到同条记录的脱敏图片，`src/clip.ts` 计算播放区间。
