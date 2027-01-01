# NavDeck 个人定制版改动说明

基于上游 `wavesbig/navdeck` v0.12.1（MIT）改造。所有新增可调项均放在「设置 → 外观」和首页右上角「外观快捷面板」里。

## 已实现的功能

### 1. 首页分类快速筛选条
- 卡片区顶部显示分类筛选胶囊：分类颜色、名称、卡片数量。
- 点击分类即时过滤下方卡片；`全部` 一键恢复。
- 编辑模式 / 批量删除模式下自动隐藏并展示全部分类，避免拖拽或全选缺失目标。
- 设置位置：**设置 → 外观 → 首页分类筛选条**（或右上角外观快捷面板）。
  - 多分类时：有 2 个及以上分类才显示（默认）。
  - 始终显示：即使只有「未分类」也显示。
  - 关闭：隐藏筛选条。

### 2. 卡片外观风格切换（毛玻璃 / 立体 / 扁平）
- 三档卡片质感：`毛玻璃`、`立体`（默认，与上游一致）、`扁平`。
- 选择后立即在首页实时预览并保存到用户偏好 `cardStyle`。
- 深 / 浅色主题分别适配，不改变卡片尺寸和拖拽逻辑。
- 设置位置：**设置 → 外观 → 卡片风格**（或右上角外观快捷面板）。

### 3. 全局界面字体切换
- 四档字体风格：`默认`、`圆润`、`衬线`、`等宽`，全部使用系统字体栈，不新增网络字体请求。
- 通过根节点 `data-font-family` + CSS 变量覆盖全站字体，刷新和跨设备自动恢复。
- 设置位置：**设置 → 外观 → 界面字体**（或右上角外观快捷面板）。

### 4. 动态氛围背景
- 两套纯 CSS 动态背景：`极光流光`（冷色）、`暮色星云`（暖紫粉），也可关闭。
- 可独立使用，也可叠加在自定义壁纸之下；系统开启“减少动态效果”时自动静止。
- 设置位置：**设置 → 外观 → 动态背景**（或右上角外观快捷面板）。

### 5. 卡片探测延迟显示
- 卡片探测接口同时返回可达状态与耗时（毫秒），在线卡片右下角显示延迟徽章，超过 300ms / 800ms 分级变色。
- 可单独开关，关闭后仅保留右上角在线状态点。
- 设置位置：**设置 → 外观 → 探测延迟**（或右上角外观快捷面板）。

### 6. 天气挂件
- 新增 `weather` Widget：当前温度、天气状况、高低温、体感温度，M/L 尺寸附带湿度与风速。
- 数据来自 Open-Meteo，无需 API Key；内置东营、北京、上海等常见城市坐标兜底，也支持输入其他城市自动地理编码。
- 点击卡片或右键「设置」可修改城市，10 分钟自动刷新，支持手动刷新。
- 入口：首页 Widget 栏 → 添加 Widget → 天气。

### 7. RSS / Atom 信息流挂件
- 新增 `rss` Widget：S/M/L 分别展示 1 / 3 / 5 条最新内容，支持自定义标题与条数。
- 点击标题新标签打开原文；解析服务端完成，支持 RSS 2.0 与 Atom，保存配置前会先试拉验证。
- 点击卡片或右键「设置」可修改订阅地址；5 分钟自动刷新。
- 入口：首页 Widget 栏 → 添加 Widget → RSS 信息流。

### 8. 自动网络模式更智能 + 切换即时生效
- `自动` 模式按访问面板时的 Host 判断：局域网 IP / localhost / `.local` / `.lan` 走内网 URL，域名访问走外网 URL。
- 修复右上角切换网络模式后卡片链接需刷新才生效的问题，切换后即时更新卡片和拖拽预览。
- 设置位置：**设置 → 通用 → 网络模式**；首页右上角也可循环切换。

### 9. Docker 容器列表挂件
- 新增 `docker-containers` Widget：逐个展示容器名、运行/停止/暂停/重启状态，按运行中优先排序。
- S 显示运行数/总数，M 展开 4 条，L 展开 8 条，并复用现有 5 秒 Docker 轮询数据。

### 10. qBittorrent 下载队列
- 扩展 qBittorrent 接口返回活跃下载/做种队列（名称、进度、速度），按总速度排序。
- L 尺寸挂件显示前 2 条任务名称、进度百分比与进度条；任务暂停或速度低时自动让位给活跃任务。

### 11. 时钟 / 日历挂件
- 新增 `clock` Widget：实时时分秒、日期与星期，S 紧凑显示时间，M/L 显示秒与完整日期。
- 新增 `calendar` Widget：月历视图，周一为一周起点，高亮今天，M/L 可切换上/下月，S 显示今日大数字。

### 12. 媒体库挂件（Jellyfin / Emby）
- 新增 `media-library` Widget 与 `/api/widgets/media-library` 接口。
- 点击卡片填写媒体服务器地址、API Key 并选择 Jellyfin/Emby；保存前真实请求 `/Items/Counts` 验证，再统计影片、剧集与集数。
- 每个实例独立保存配置（`widgetConfig:media-library:<instanceId>`），API Key 不回传前端。

### 13. 多用户账号与统一图标风格
- 设置侧栏新增「账号」页：修改当前用户名/密码，并可新增、删除其他登录账号（共用当前导航数据，不能删除当前账号或最后一个账号）。
- 设置 → 外观新增「图标风格」：原色 / 单色，单色模式对卡片服务图标统一灰度处理，支持外观快捷面板与即时预览。

### 14. 多页面工作区（借鉴 Homarr / Dashy / nextDash）
- 设置侧栏新增「页面」：新建、重命名、删除页面标签，并为每个页面勾选要显示的分类（可包含「未分类」）。
- 首页卡片区顶部出现页面标签（含「全部」与每页卡片计数），切换后只展示该页面涵盖的分类；当前页面选择会记在浏览器里。
- 编辑模式 / 批量删除模式下自动回退「全部」，保证拖拽和全选不缺目标。
- 偏好键：`workspaces`（最多 8 个页面，每个页面最多 100 个分类）。

### 15. 分类折叠（借鉴 Dashy Collapsible Sections / nextDash）
- 分类标题前显示折叠箭头，点击箭头或标题即可收起/展开该分类，折叠后显示卡片数量。
- 折叠状态按分类记忆在浏览器 localStorage；设置 → 外观新增「分类折叠」开关，可完全关闭按钮。
- 编辑模式自动展开所有分类，避免影响拖拽排序。

### 16. 最近打开 / 最常使用快捷条（借鉴 nextDash Smart Collections）
- 点击卡片时记录使用次数与最近打开时间（仅存浏览器 localStorage，不上传服务器）。
- 首页在分类筛选条下方显示两行快捷胶囊：`最近打开`（最多 6 个）和 `最常使用`（最多 5 个），点击直接打开并刷新统计。
- 设置 → 外观新增「快捷访问」开关，可隐藏整条快捷区。

### 17. 自定义 CSS（借鉴 Dashy Custom CSS）
- 设置 → 外观底部新增「自定义 CSS」编辑框（最多 20000 字符），保存后写入全站 `<head>` 的 `#navdeck-custom-css`，保存即预览、全站生效。
- 自动转义 `</style` 防止误粘贴破坏页面；清空保存即可关闭。

## 尚未实现（截图里提到的其他方向）
以下功能暂未加入：视频动态壁纸、自定义字体上传。

## Docker 构建增强
- `Dockerfile` 支持构建参数 `NODE_IMAGE`（默认 `node:22-alpine`）与 `NPM_REGISTRY`（默认官方源），便于国内 NAS 使用镜像源本地构建。
- 默认参数保持上游行为，不改变原有 GHCR 镜像部署方式。

## 兼容性验证
- `npm run typecheck`：通过。
- `npm test`：354 个测试全部通过。
- `npm run lint`：通过。
- `npm run build`：Next.js 生产构建通过。
- NAS 真机：从 `navdeck-custom-src` 构建 `navdeck-custom:v5`，容器运行正常、健康检查通过；工作区页面与自定义 CSS 已通过线上 API/SSR 冒烟验证。
## v6 借鉴 FlatNas / NOWEN 的新增功能

18. **Docker 容器启停 / 重启**：容器挂件中悬停容器可启动、停止、重启（`POST /api/widgets/docker`），并禁止误操作 NavDeck 自身容器。
19. **系统监控挂件**：新增「系统监控」挂件（S/M/L），展示宿主机 CPU、内存、磁盘（`/app/data` 挂载所在池）、网络上下行、负载、运行时间与主机信息（`/api/widgets/system`）。
20. **待办便签挂件**：新增「待办便签」挂件（S/M/L），支持添加、勾选完成、删除，按账号保存在服务端（`/api/widgets/todo`）。
21. **数字字体**：外观设置新增「数字字体」，内置自托管 Neue Machina（Light/Regular/UltraBold）与 Gilroy（Light/Regular/Medium/Bold/Black），应用到挂件大数字、时钟与统计数字，离线可用。
22. **主题配色预设**：外观设置新增 6 套强调色预设（星云紫 / 极光青 / 翡翠绿 / 暖阳橙 / 樱花粉 / 深海蓝），影响按钮、选中态、焦点环与高亮文字。

### v6.1 修复

- 数字字体扩展到首屏时钟（`.home-clock-time`）、资源水位（`.resource-widget-value`）与日期挂件，原生点阵字体不再是唯一显示。
- 修复「资源水位」内存百分比失真：原先聚合容器 `mem_usage / mem_limit`（未限额容器会把整机内存计入分母，导致显示 0.6%）；现改为读取宿主机 `/proc/meminfo` 的 `MemTotal - MemAvailable` 整机内存使用率，与系统监控保持一致。

## v8 日历万年历增强

23. 日历挂件接入 `lunar-typescript`：每个日期下方显示农历日/农历月、二十四节气、农历节日与公历节日，包含法定节假日「休 / 班」调休标记（HolidayUtil，覆盖 2026–2027 官方安排）。
24. 按东营市教育局通知内置当地寒暑假与春秋假：2026 寒假/暑假/春假、2027 寒假/春假；义务教育阶段口径，假期在日历中以「寒 / 暑 / 春」标注，悬浮/详情可看起止说明。
25. 日历 M 尺寸显示双行（阳历日 + 农历/节日/节气/假期）；L 尺寸支持点击任一日期在底部显示农历干支、节日与假期详情；S 尺寸也显示今日农历与节日。

## v8.4 日历纯净月视图 / 四角自由缩放 / 天气 IP 自动定位

26. **日历只显示当月**：移除月历网格中混入的上月/下月日期，月初月末空位留白，固定 6 行高度不跳动（`Calendar.tsx#buildMonthGrid`）。
27. **挂件四角自由缩放**：编辑模式下每张卡片四角出现拖拽手柄（nw/ne/sw/se），可横向 1–4 列、纵向 2–8 行自由调节；尺寸保存到数据库 `widget_instances.w/h`（`20261224100000_widget_free_resize` 迁移），按实际宽高自动选择 S/M/L 内容密度；右键尺寸菜单仍可一键恢复预设。
28. **天气默认按当前 IP 自动定位**：浏览器端直接识别访问者当前出口 IP 归属地（国内优先 zxinc，可到地级市如东营；海外回退 ipwho.is 经纬度），再交给服务端取天气，避免 NAS 走代理导致定位漂移；服务端保留出口 IP 兜底。卡片显示 `IP` 标识；点击卡片可切换「自动定位 / 自定义城市」，自定义城市立即生效并持久化。


## v8.7 挂件字体放大与无级调节 / 四边单独拉宽拉高

29. **挂件文字默认放大 20% 并可无级调节**：挂件根节点通过 `--widget-font-scale` 只缩放字号（不改卡片布局），默认 120%，解决系统监控、日历农历等 8–11px 小字费眼问题；右键任意挂件新增「字体大小」滑块，80%–180% 连续可调，配 -/+5% 按钮与「默认 120%」重置，拖动实时预览、停止 350ms 后保存到新字段 `widget_instances.fontScale`（`20261224110000_widget_font_scale` 迁移）。
30. **四边中点独立缩放**：编辑模式在四角圆点之外新增上/下/左/右四条边中点胶囊手柄，上/下手柄只改高度、左/右手柄只改宽度，四角仍同时改宽高；同样保存到 `w/h`。
31. **快捷方式名称字号增大**：卡片图标下方标题从 12px medium 提升到 13–14px semibold，并加行高与轻投影，观感更接近常规导航站；全局字号仍可在「设置 → 外观 → 字体大小」继续等比调整。
32. **字体按钮可靠触发与大字号布局自适应**：右键菜单的 -/+ 与重置按钮声明 `role="menuitem"`，匹配 Astryx 菜单按压模型的合成点击，鼠标/触摸均可靠生效；系统监控标题与「网络」标签强制不换行、详情优雅截断，任意字号（含 160%+）下不再出现标题折行或文字竖排。
## v8.8 设置字号统一放大 / NAS 状态与系统监控合并 / 媒体库多服务与自定义名称 / 新增 4 个挂件

33. **日历方形大尺寸布局**：日历 L 尺寸改为「左侧所选日期大数字面板 + 右侧 6×7 月历」，默认预设 M 1×5 / L 2×11，网格自由高度上限 8→12 行（`validation.ts`、`widget-grid-layout.ts`），不再被压成扁条。
34. **界面与设置字号统一放大**：全局重定义 Astryx 字号 token（约 1.14 倍），工具栏、头像菜单、弹窗与设置页字号统一；设置页（含头像菜单里的「外观」快捷面板）再加一档（`.settings-scope`），外观分类说明文字 15–16px、区块标题 21px，不再费眼。
35. **NAS 状态与系统监控合并为一张卡**：`NasStatus` 宽卡（两列）左侧照旧展示 Docker 运行 42/57、运行率点阵条与引擎信息，右侧并排显示系统监控（CPU / 内存 / 磁盘 / 网络 + 核数与运行时长）；单列自动降级为 2×2 迷你指标；`WidgetGrid` 对 NAS 状态也轮询宿主机指标；删除独立 system-monitor 实例后页面不再重复。
36. **媒体库支持 MovieClaw 与自定义名称**：服务类型新增 MovieClaw 与「其他（Jellyfin 兼容服务）」，共用 Jellyfin `/Items/Counts` 接口；新增可选「显示名称」，卡片标题可显示为任意名称（留空用服务默认名）。API 与类型同步扩展 `provider: jellyfin | emby | movieclaw | custom`、`name`。
37. **新增 4 个挂件**：存储空间（磁盘占用）、内存占用、网速（实时下行 / 上行）、主机信息（主机名 / 平台 / 运行时长 / 负载），均 S/M/L 自适应，已加入「添加 Widget」列表（共 18 种）；`WidgetGrid` 按需为这些挂件轮询系统指标。
38. **系统监控数值格式化抽公共模块**：`system-format.ts` 统一 formatBytes / formatRate / formatUptime / systemTone，SystemMonitor 与合并后的 NAS 状态卡共用。

## v8.9 Docker 挂件点击开网页 / 快捷方式图标无级调节
39. **Docker 相关挂件点击直接打开容器网页**：新增 `resolveContainerWebUrl(ports, host)`（`lib/docker.ts`），从容器端口映射里按 Web 端口优先级（80/443/8080/8096/8097/9000/…）挑出最优访问地址，排除 127.0.0.1 回环与 UDP 端口；Docker 容器列表接口（`/api/widgets/docker`）改用带请求上下文的 `withAuth`，按访问 NavDeck 时用的主机名拼出 `webUrl`（如 `http://192.168.50.129:9008`）。`DockerContainers` 的容器名 + 外链图标改为可点链接，新标签页打开容器页面；`Qbittorrent` 与 `MediaLibrary` 已配置时点击卡片也直接打开对应网页（未配置仍然进入配置弹窗），卡片标题旁加外链图标。Docker 容器列表不再截断为 4/8 条，改为卡片内可滚动（`hover-scrollbar`），57 个容器都能点到。
40. **快捷方式图标大小无级调节**：新增偏好 `cardIconSize`（56–128px，步进 1，默认 80），在「设置 → 外观」与头像菜单「外观」快捷面板的字体大小滑杆下方新增「快捷方式图标大小」滑杆 + 数字输入，拖动实时预览并自动保存；根节点写入 `--card-tile-size` / `--card-icon-scale`，卡片瓦片宽高、内边距与下方标题字号统一按比例缩放，对已有分类和以后新增的快捷方式统一生效。核心逻辑 `lib/card-icon-size.ts`，新增 `lib/docker-web-url.test.ts`。

## v8.10 媒体库支持 MovieClaw 账号密码登录 / 容器列表滚动
41. **媒体库挂件新增「账号密码登录」认证方式**：MovieClaw 没有 Jellyfin 那种「API Key」页面，令牌只能由 `POST /Users/AuthenticateByName` 登录签发。配置弹窗新增「API Key / 账号密码登录」切换，选 MovieClaw 时默认走账号密码；保存时服务端带 `Authorization: MediaBrowser Client="NavDeck", Device="NavDeck", DeviceId="navdeck-media", Version="1.0"` 登录换取 32 位 AccessToken，再调用 `/Items/Counts` 验证连接，只保存令牌、不保存密码。新增 `authenticateMediaServer()`（`lib/media-library.ts`）与 3 个单测。

## v8.11 媒体库随机摘要与推荐 / 挂件内容按卡片长宽自适应缩放
42. **媒体库挂件随机摘要 + 随机推荐**：新增 `fetchMediaHighlights()`（`lib/media-library.ts`），用 Jellyfin 兼容接口 `/Items?SortBy=Random&Recursive=true&IncludeItemTypes=Movie,Series&Fields=Overview,ProductionYear,CommunityRating,Genres` 随机拉 6 部影片/剧集（MovieClaw、Jellyfin、Emby 通用；失败时回退 `/Users/Public` → `/Users/{id}/Items`）。卡片左上摘要区显示随机影片/剧集的海报、片名、年份·类型·评分与简介，下方「随机推荐」列表再列 3–5 条；S 档只显示统计 + 随机片名 + 2 条推荐；M 档上下堆叠；L 档左右分栏（左摘要、右带海报缩略图的推荐列表）。点击刷新按钮「再换一批」。新增封面代理 `/api/widgets/media-library/poster?instanceId=&itemId=`，令牌留在服务端。
43. **挂件内容随卡片长宽自适应缩放**：新增 `computeWidgetFitScale()`（`widget-grid-layout.ts`），以当前档位预设尺寸为基准，按卡片实际宽高（含窄列模式铺开的宽）取较小比例作为自适应倍率（0.55–1.3）；`WidgetGrid` 把 `--widget-font-scale` 设为「用户字号倍率 × 自适应倍率」，并写入 `--widget-fit-scale` 供内联大数字（1.9rem 等 20 余处）联动缩放。日历 L 档基准按 2×6 校准，被压到 2×5 时自动缩为 0.83，数字与农历不再重叠；日历单元格文字加 `flex-none` 防止被压缩重叠。内容项不变，只改变字号大小。
## v8.12 媒体库轮播翻转 / 网速长条横排 / 工具栏图标大小入口 / 服务状态判定修正
44. **媒体库摘要海报自动轮播**：主推影片与随机推荐去重合并为轮播队列，每 10 秒自动切到下一部，带翻页时钟式 3D 立体翻转入场动画（`@keyframes media-flip-in`，`prefers-reduced-motion` 下自动关闭）；摘要下方新增可点击的指示点（1/4、2/4…），点击刷新按钮重新换一批并回到第 1 部，页面在后台时暂停翻页。S 档随机片名同步翻转。
45. **网速卡片长条时上下行横排**：`WidgetGrid` 向挂件渲染上下文传入卡片实际网格占位 `gridCols / gridRows`；`NetworkSpeed` 在 ≥2 列且 ≤3 行的长条形态下把 ↓/↑ 合并到同一行横排（2 行高时省掉标题行），不再上下堆叠，普通竖卡保持不变。
46. **顶部悬浮工具栏新增图标大小无级调节**：工具栏新增「快捷方式图标大小」按钮（Sliders 样式 `Scaling` 图标），点击弹出面板：滑杆 1px 步进实时预览、加减按钮、默认 80px 一键恢复，松手自动保存 `cardIconSize` 偏好；窄屏「更多操作」菜单同样提供入口。组件 `components/layout/IconSizeControl.tsx`，写根节点 `--card-tile-size` / `--card-icon-scale`，对所有已有及以后新增快捷方式图标统一生效。
47. **服务状态探测修正（不再把在线服务标成离线）**：`probeUrlDetailed` 原先只认 2xx，导致返回 401/403（需要登录，如 Transmission / Dash）或 404（根路径无页面，如 IPTV / 极影视）的服务被误判离线。新增 `isReachableHttpStatus()`：1xx–4xx 一律视为在线，仅 5xx（含反代 502/503/504）与网络错误/超时视为离线；新增 6 个单测。

## v8.13 网速任意横条单行显示 / 媒体库推荐随高度自适应且更多
48. **网速卡片横条一律单行显示**：放宽判定——双列且 ≤4 行的宽卡（2×2/2×3/2×4）以及单列 ≤2 行的矮横条（1×2）都进入横排模式，`↓` 与 `↑` 始终并排同一行；单列 1×2 保留「网速 … 实时」标题行 + 单行速率，2×2 极矮时标题并入同一行，字号按列宽分档（1.28 / 1.45 / 1.6 / 2rem）随卡片尺寸自适应。
49. **媒体库随机推荐更多且按卡片高度自适应**：`fetchMediaHighlights()` 随机拉取上限由 6 提到 16（上限 24）；卡片内「随机推荐」列表新增 `useFitCount()`（ResizeObserver 实测容器高度），按行高/行距计算能放下几行就显示几行，行距自动均分铺满整块区域，卡片拉高多显示、压矮少显示，不再固定 3 条导致下半截空白；摘要与推荐文字字号改用 `--widget-fit-scale` 随卡片大小等比缩放。
## v8.14 快捷方式名称颜色（白字描边 / 背景自适应）
50. **快捷方式名称清晰可读**：卡片下方名称原先继承主题深色文字，在壁纸/风景背景上发灰难辨。现默认改为**白字 + 深色描边与光晕**（明暗背景都清晰，暗场景不再「隐身」）；「设置 → 外观 / 头像菜单 → 外观」新增「快捷方式名称颜色」三选一：白色（推荐）/ 自适应背景 / 深色，点击即时保存到偏好 `cardLabelTone`。选「自适应背景」时，`BackgroundLayer` 把当前壁纸与遮罩交给 `lib/card-label-tone.ts` 采样器（按 `bg-cover` 居中裁切成 160×90 画布），`CardItem` 对每个名称按所在位置的背景亮度（合成遮罩后 WCAG 相对亮度 < 0.25 判白字，否则深字）自动切换并加反向描边，壁纸切换/缩放/滚动/切换主题时自动重算。
## v8.15 媒体库左右翻页 / 轮播时间可调（卡片右键 + 设置弹窗）
51. **媒体库摘要区新增左右箭头**：指示点两侧加「上一部 / 下一部」圆形箭头按钮（`ChevronLeft/ChevronRight`），点击不冒泡触发卡片跳转；手动翻页或点圆点后自动轮播重新计时一整轮。
52. **轮播时间可调（5 / 10 / 15 / 30 秒 / 关闭）**：媒体库实例配置新增 `slideIntervalSec`（默认 10 秒，`normalizeMediaSlideIntervalSec` 归一化预设档位，0 为关闭自动轮播）；卡片右键菜单在「字体大小」下方直接嵌入「轮播时间」分段选项（与卡片共用 SWR 缓存，点选即时生效并持久化，保存失败自动回滚）；右键「设置」弹窗内同样提供「轮播时间」选项。后端 `MediaLibraryConfig`、`mediaLibraryWidgetConfigSchema`、GET/PUT `/api/widgets/media-library` 同步支持并保持原有令牌/认证不被覆盖；新增轮播间隔单测。
53. **媒体库翻页箭头移到摘要区两侧**：上一部 / 下一部改为摘要区左右两边的圆形灰色按钮（白色箭头，样式对齐常见轮播控件），与海报、片名垂直居中对齐；指示点恢复为纯圆点。**图标库扩充 117 个常用容器/项目图标**（`public/icons/manifest.json` 275 → 392 个，全部 SVG，来源 homarr-labs/dashboard-icons）：新增 MoviePilot、OpenClaw、DeepSeek、Open WebUI、Ollama、LobeChat、Perplexity、ChatGPT 等 AI/自托管应用，SearXNG、Flaresolverr、RSS-Bridge、RSS Translator、Huginn、Shlink、Sing-box、Xray、Nebula、Ngrok、Cloudflare Zero Trust、DDNS Updater、UpSnap、Zabbix、Web Check、Xen Orchestra、NexTerm、ShellHub、ShellNGN、SSHwifty、Jupyter、VS Code、RStudio、Apache Kafka、CouchDB、InfluxDB、OpenLDAP、Verdaccio、CloudPanel、Coder、PufferPanel，以及 Nextcloud 系列应用、QNAP / Synology / UGREEN / UPS、Bilibili、YouTube、WeChat、Telegram、Discord、Obsidian、Memos、Hoarder、Actual Budget、Maybe、Penpot、Photopea、PeerTube、Piwigo、Owncloud、Pydio、Kodi、Stremio、Music Assistant、Airsonic、slskd、mStream、MoviePilot、Tdarr、Tubesync、Tunarr 等。
54. **首页首屏整体上提 + 快捷访问条移到搜索栏正下方**：顶部留白 pt-28 → pt-20（收紧到刚好避开悬浮工具栏）、三段间距 40px → 20px、时钟与搜索间距 16px → 12px；「最近打开 / 最常使用」快捷条从 Widget 下方提到搜索栏下方（新组件 `HomeQuickAccess`，与卡片点击记录共用 localStorage + `CARD_USAGE_CHANGE_EVENT` 即时刷新，仍受 `quickAccessEnabled` 开关控制）。
55. **搜索栏下方新增「百度热搜」每日热点**：新增 `lib/hot-search.ts`（解析 `top.baidu.com/api/board?platform=pc&tab=realtime` 实时榜，带 8 秒超时与单测）与 `/api/hot-search`（服务端缓存 10 分钟、失败回退旧缓存）；新组件 `HotSearchPanel` 放在搜索栏正下方：默认折叠为一行显示前几条热点（含「热 / 新」角标，窄屏自动减少条数），点右侧箭头展开为随页面宽度自适应的 1 / 2 / 3 列网格（最多 18 条），点词条新标签页打开百度搜索结果，展开状态记忆在本地；无数据/失败时不占位。

## v8.16 热搜与快捷访问条放大更清晰 / 热点每小时更新
56. **百度热搜与快捷访问条字号放大、更清晰**：首屏中轴容器宽度 `max-w-[720px]` → `max-w-[840px]`（搜索栏、热搜、快捷条同步拉宽）；热搜面板内边距加大、文字 `text-xs` → `text-sm` 加粗（`font-medium`），「百度热搜」标题与展开箭头同步放大，展开网格行距/列距放宽（`gap-y-2`、`gap-x-6`）；快捷访问条「最近打开 / 最常使用」标签由 `10px` 提到 `text-sm`，胶囊内图标 16 → 18、文字 `text-xs` → `text-sm` 并加大内边距、名称截断宽度 96 → 120px。
57. **热点新闻每小时更新一次**：`HotSearchPanel` SWR `refreshInterval` 与 `/api/hot-search` 服务端缓存 TTL 均由 10 分钟改为 1 小时。
58. **中轴再放宽、字号再上一档（v8.16b）**：首屏中轴容器与搜索框统一为 `max-w-[960px]`（三者左右对齐）；热搜折叠行与展开网格文字 `text-sm` → `text-base`（加粗 `font-medium`），标题/箭头内边距与间距同步放大；快捷访问条标签与胶囊文字 `text-sm` → `text-base`，胶囊图标 18 → 20、内边距与名称截断宽度 150px。

## v8.17 新增微博热搜 / 热点每 30 分钟更新
59. **百度热搜下方新增「微博热搜」**：`lib/hot-search.ts` 新增 `parseWeiboHotBoard` / `fetchWeiboHotSearch`（数据源 `weibo.com/ajax/side/hotSearch` 的 `data.realtime`，带话题标签 `topic_flag` 的词条跳微博搜索 `s.weibo.com/weibo?q=#词条#`，角标取 `label_name` 热/新/沸/爆）；`/api/hot-search` 支持 `?source=baidu|weibo`（各自独立缓存与失败回退）；`HotSearchPanel` 改为可复用组件（`source` 属性：标题「微博热搜」+ 微博红图标，展开状态独立记忆 `navdeck:weibo-hot-expanded`），首页搜索栏下方依次渲染百度热搜、微博热搜两条折叠行，样式与字号和百度一致。
60. **热点更新频率 1 小时 → 30 分钟**：前端 SWR `refreshInterval` 与服务端 `CACHE_TTL_MS` 均改为 30 分钟；新增微博解析单测。
61. **快捷访问条只保留「最常使用」**：`QuickAccessBar` 移除「最近打开」一栏及 `getRecentCardIds` 引用，只渲染「最常使用」；仍按点击次数 + 最近使用时间排序，无记录时不占位。

62. **热搜展开后箭头位置固定**：百度/微博热搜的展开/收起箭头改为始终 ml-auto 靠右，展开后仍停留在卡片右上角，不再跳到标题后面。

## v8.18 新增 Lucky WAF 挂件（攻击拦截 + 后台登录日志）
63. **新增「Lucky WAF」挂件**：服务端用 Lucky 管理员账号按挑战-加密流程登录（RSA PKCS#1 v1.5，>120 字节分块；自签 HTTPS 直连关闭证书校验；JWT 缓存自动重登），读取日志中心并返回两类数据——**WAF 拦截**聚合各反代规则 `webservice_rule_corazawaf:*` 流中的结构化 Coraza 事件（攻击类型、命中规则、客户端 IP、请求方法/路径、状态码、时间），**登录日志**读取 `lucky` 流中管理员后台登录成功/失败记录（IP、失败原因、时间）；新增 `/api/widgets/lucky-waf`（GET 拉取日志 / PUT 校验登录并保存配置，账号密码仅保存在本机 NavDeck 偏好中）、挂件组件 `LuckyWaf.tsx`（分段切换 WAF 拦截 / 登录日志、统计条、刷新与打开 Lucky 后台入口、点击卡片配置、右键「设置」重新配置，字号随卡片尺寸自适应缩放）、配置校验 `luckyWafWidgetConfigSchema`、添加挂件库图标与预览、5 个单测。

## v8.19 Lucky WAF 日志标注 IP 归属与服务
64. **IP 归属地标注**：新增 `src/lib/ip-location.ts`（客户端纯函数 + 公网查询缓存）与单测：日志中的 IP 自动标注为「内网」（10/172.16-31/192.168/回环等）、「VPN 网段」（默认 100.64.0.0/10、10.8.0.0/24、10.6.0.0/24，可在挂件设置中追加自定义 CIDR）或「外网」（浏览器端调 ip.zxinc.org 中文库显示省份·城市，国外显示国家·地区，失败回退 ipwho.is；查询失败保持「外网」）；结果带内存 + localStorage 缓存 24 小时。WAF 拦截与登录日志每条都显示 IP 归属标签。
65. **服务标注**：WAF 拦截行标题改为显示被攻击的服务域名（如 `zs.chrun.top:19630`），命中规则名放在悬浮提示中；登录日志行增加「Lucky 后台」服务标签并显示后台地址（如 `192.168.50.129:3601`），失败时显示失败原因。Lucky 仅记录管理员后台登录，反代服务（如 tr.chrun.top:19630）自身的登录不在其日志中心中，设置弹窗与标签悬浮提示中已注明。
66. **可配置 VPN 网段**：`luckyWafWidgetConfigSchema`、`/api/widgets/lucky-waf` 与配置弹窗新增可选「VPN 网段」字段（逗号分隔 CIDR），留空使用默认网段。

## v8.20 Lucky WAF 登录日志显示各反代服务登录
67. **服务登录记录**：lucky-waf.ts 新增 parseServiceLoginLog 与 dedupeServiceLoginLogs——读取各反代子规则 webservice_rule:<subKey> 的访问日志（web.access.completed），识别登录事件：通用登录接口（POST/PUT 命中 login / signin / auth / authenticate / token / session 等路径，2xx/3xx 记为成功，401/403/429 记为失败）；Transmission WebUI（Basic 认证，GET /transmission/web/ 返回 2xx 视为认证通过，401 首次挑战不记失败）；忽略 HEAD 健康探测与静态资源，并对同服务同 IP 同路径 60 秒内重复事件去重。快照新增 serviceLoginLogs 与 stats.serviceLoginSuccess / serviceLoginFailed。
68. **登录日志合并展示**：LuckyWaf.tsx 登录日志 tab 将 Lucky 后台登录与反代服务登录按时间合并，新增 ServiceLoginRow：显示 登录成功/失败、IP + 归属标签、时间，第二行青色标签显示服务域名（如 	r.chrun.top:19630），后接规则备注名与登录路径；tab 计数与标题栏「登录失败」统计同步合并；设置说明更新为需在 Lucky 子规则开启「访问日志」；登录日志最多显示最近 100 条（超出后自动挤掉最旧的一条，仅 NavDeck 挂件侧截取，不改 Lucky 配置）。新增 2 个单测。
69. **Lucky 配置**：已为全部 35 个反代子规则开启访问日志（EnableAccessLog: true、LogLevel: 4，内存每规则 256 条），并验证 	r.chrun.top:19630 访问能写入 webservice_rule:lI9CsYtvPCRb66dA 流。

## v8.21 日历数据自动更新（法定节假日 + 东营寒暑假/春秋假）
70. **法定节假日自动更新**：新增 `lib/calendar-sync.ts`（holiday-cn 年度数据解析）、`services/calendar.ts` 后台任务与 `/api/calendar`、`/api/calendar/config`、`/api/calendar/sync` 接口。服务端每天检查当前年度与下一年度的 `holiday-cn` JSON（raw.githubusercontent / jsDelivr / fastly 镜像依次回退），缓存到 NavDeck 用户偏好并在下一年度安排尚未发布时静默跳过；日历挂件优先使用远程年份数据，未覆盖年份/接口失败时回退 `lunar-typescript` 内置表。支持在「设置 → 同步」里开关、查看上次检查状态与手动立即更新。
71. **东营寒暑假/春假/秋假自动搜索**：每月 **10 日、20 日**（错过当天会在之后补跑最近一个调度槽）通过 Tavily Search API 搜索东营市中小学寒暑假、春假、秋假通知；服务端解析官方/本地媒体通知中的义务教育阶段日期，自动新增新的假期安排、覆盖有变化的日期，没有新内容则跳过且不改动既有数据。已内置 2026 秋假（11-12、11-13、11-16，与周末连休），2027 暑假/秋假等公布后会自动补入。新增 `lib/tavily.ts` 与测试。
72. **日历挂件读取远程数据**：`Calendar.tsx` 启动时请求 `/api/calendar`，使用自动更新后的节假日与东营假期数据，设置页手动更新后通过 `navdeck:calendar-updated` 事件即时刷新；接口不可用时保持使用内置数据，不影响显示。
73. **设置入口**：`设置 → 同步 → 日历数据自动更新` 新增「自动更新法定节假日」「自动搜索东营寒暑假/春秋假」开关、Tavily API Key 输入框、上次检查结果/时间、最近通知来源链接，以及「立即更新法定节假日」「立即搜索寒暑假/春秋假」按钮；Tavily Key 仅保存到 NavDeck 本机偏好，不写入代码或日志。

## v8.22 日历假期归属地改为当前归属地
74. **归属地泛化**：寒暑假/春假/秋假搜索不再固定东营，改为按当前归属地城市生成 Tavily 搜索词并匹配当地教育局通知；解析范围文案同步使用当前城市（如「青岛义务教育」）。东营仍保留为其内置假期数据兜底，其他城市只展示搜索到的远程假期缓存。
75. **自动 + 手动归属地**：设置页新增归属地方式选择——默认「自动归属地」按当前访问页面浏览器的 IP 归属地识别并上报存储（服务端无缓存时再按 NAS 出口 IP 兜底），也可以手动指定任意城市。归属地切换后旧城市缓存不会混入展示，点击「立即搜索寒暑假/春秋假」即可按新归属地刷新。
76. **调度与接口**：新增 `POST /api/calendar/location`，日历挂件与设置页打开时上报浏览器识别到的归属地；`/api/calendar` 返回当前归属地信息，`/api/calendar/config` 支持保存 `locationMode` 与 `location`；每月 10 日、20 日调度任务使用解析出的当前归属地执行 Tavily 搜索并记录本次归属地。新增青岛归属地解析单测。

## v8.23 顶部悬浮设置条支持收缩
77. **可收缩工具栏**：右上角 FloatingToolbar 新增收起按钮，点击后收成一个小图标按钮，点击即可重新展开；收缩状态保存到浏览器 localStorage，刷新后保持。进入编辑模式或批量删除模式时自动展开，避免找不到完成/退出按钮；窄屏下保持原有紧凑布局不受影响。

