# NavDeck 个人定制版改动说明

基于上游 `wavesbig/navdeck` v0.12.1（MIT）改造，重点借鉴了 Homepage / Dashy / Homarr 中实用且低侵入的能力。

## 新增能力

### 1. 首页分类快速筛选条（类 Homepage / Dashy）
- 卡片区顶部新增分类胶囊筛选条，显示分类颜色、名称和卡片数量。
- 点击分类即时过滤下方卡片；`全部` 一键恢复。
- 编辑模式 / 批量删除模式下自动隐藏并展示全部分类，保证跨分类拖拽与全选不丢目标。
- 仅一个分类时不显示，避免占用首屏空间。

### 2. 卡片外观风格切换（毛玻璃 / 立体 / 扁平）
- 外观设置与右上角「外观快捷面板」新增三档卡片质感选择：`毛玻璃`、`立体`（默认，保持原样）、`扁平`。
- 选择后立即在首页实时预览并写入用户偏好 `cardStyle`，无需刷新。
- 深/浅色主题分别适配，不改变卡片尺寸和拖拽逻辑，旧数据默认回退 `elevated`。

### 3. 自动网络模式更智能 + 切换即时生效
- `自动` 模式不再无条件使用外网 URL：通过当前请求 Host 判断，局域网 IP / localhost / `.local` / `.lan` 访问时自动走内网 URL，用域名访问时走外网 URL。
- 修复原版右上角切换网络模式后，卡片链接需刷新页面才生效的问题：首页监听 `network-mode-change` 事件即时更新所有卡片和拖拽预览。

## Docker 构建增强
- `Dockerfile` 支持构建参数 `NODE_IMAGE`（默认 `node:22-alpine`）与 `NPM_REGISTRY`（默认官方源），国内 NAS 可替换为 `docker.1ms.run/library/node:22-alpine` 与 `https://registry.npmmirror.com` 进行本地构建。
- 默认参数与上游行为保持一致，不改变原有 GHCR 镜像部署方式。

## 兼容性验证
- `npm run typecheck`：通过。
- `npm test`：328 个测试全部通过（含新增网络模式与卡片风格测试）。
- `npm run build`：Next.js 生产构建通过。
- NAS 真机验证：已按定制版 Dockerfile 构建为 `navdeck-custom:latest`，容器健康检查通过。