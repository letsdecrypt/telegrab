# TeleGrab Relay — 项目规格说明

## 概述

TeleGrab Relay 是一个基于 Web 的 telegra.ph 图集浏览器客户端。用户可以浏览、搜索、导入图集，管理标签，并以虚拟化方式逐页查看图集中的图片。后端负责解析 telegra.ph 页面、下载图片、生成 CBZ 归档，前端通过 GraphQL 订阅实时跟踪后台任务进度。

## 技术栈

| 层级 | 技术 | 版本 |
|------|------|------|
| 框架 | React | 19.x |
| 语言 | TypeScript | ~6.0 |
| 构建 | Vite (rolldown) | 8.x |
| 数据层 | Relay (react-relay / relay-runtime) | 20.1.1 |
| API 协议 | GraphQL + WebSocket (graphql-ws) | — |
| 路由 | TanStack Router (file-based, hash history) | v1.169 |
| 样式 | Tailwind CSS v4 + shadcn/ui (base-nova) | — |
| 状态管理 | Zustand v5 + immer | — |
| 持久化 | IndexedDB (idb) + localStorage (ahooks) | — |
| 虚拟列表 | @tanstack/react-virtual | v3 |
| 表单 | react-hook-form + zod | v7 / v4 |
| 包管理 | pnpm | 10.x |

## 路由结构

| 路径 | 页面 | 组件 |
|------|------|------|
| `/` | 首页图集画廊 | `Gallery` |
| `/search` | 图集搜索 | `AlbumSearch` |
| `/album/$id` | 图集详情（图片浏览） | `AlbumBrowse` |
| `/tag/$id` | 按标签浏览图集 | `TagAlbums` |
| `/tags` | 标签管理 | `TagsManagement` |

## 数据架构

### Relay 数据流

所有服务端数据通过 Relay 管理：

- **查询**: `useLazyLoadQuery` — 页面级数据获取
- **分页**: `usePaginationFragment` — 游标分页（前向 / 双向）
- **片段**: `useFragment` — 组件级数据订阅
- **变更**: `useMutation` — 带 optimistic updater 的写操作
- **订阅**: `graphql-ws` — 实时任务事件推送

### 客户端状态

| Store | 用途 | 持久化 |
|-------|------|--------|
| `taskStore` (Zustand) | 后台任务状态、统计、活跃任务 | 无 |
| `downloadStore` (Zustand) | 已入队的下载 ID 集合（防重复） | 无 |
| `progressStore` (IndexedDB) | 图集滚动位置（恢复阅读进度） | IndexedDB |
| localStorage (ahooks) | 布局偏好（横/纵、LTR/RTL）、主题 | localStorage |

### 关键 Hooks

| Hook | 职责 |
|------|------|
| `useBidirectionalLoad` | 双向游标分页（前向 + 后向加载） |
| `useEnqueueTask` | 自动为新图集/图片入队解析/下载任务 |
| `useScrollProgress` | IndexedDB 滚动位置存取 |
| `useScrollButtons` | 滚动到顶部/底部按钮可见性 |
| `useTaskSubscription` | WebSocket 订阅实时任务更新 |
| `useWindowHeight` | 防抖窗口高度 |

## GraphQL Schema 概要

- **Query**: `albums`, `album`, `tags`, `search`
- **Mutation** (13 个): `addAlbum`, `addAlbums`, `deleteAlbum`, `updateAlbum`, `createTag`, `updateTag`, `deleteTag`, `addTagToAlbum`, `removeTagFromAlbum`, `enqueueParseTask`, `enqueueDownloadTask`, `enqueueImageDownloadTasks`, `cleanupTasks`
- **Subscription**: `events` — 实时任务事件流
- **核心类型**: `Album`, `AlbumImage`, `Tag`, `Task`, `AlbumStatus` (enum), `TaskType` (enum)

## 任务生命周期

1. 组件渲染时检测 `status === 0`（未处理），`useEnqueueTask` 自动触发 mutation 入队任务
2. `useTaskSubscription` 通过 WebSocket 订阅 `events`，实时更新 `taskStore`
3. `TaskCenter` 面板读取 `taskStore`，展示任务进度与状态
4. `IMAGE_DOWNLOAD` 完成时，subscription updater 直接修改 Relay store 更新图片状态

## 虚拟化渲染

- **Gallery**: 行级虚拟化，响应式列数（2-7 列，基于断点）
- **AlbumBrowse**: 项级虚拟化，支持垂直/水平模式 + RTL 布局

## 组件架构

- `HeaderContext` — 子路由向固定头部注入内容（如 AlbumBrowse 注入标题 + 布局切换）
- `AlbumEditSidebar` — 本地 Context 协调触发器与侧边栏
- `ErrorBoundary` — 全局错误边界（类组件）
- shadcn/ui — 设计系统基础（30+ 原语组件）

## 开发命令

```bash
pnpm dev          # 启动开发服务器（代理 /graphql → telegrab.o0x0o.cn）
pnpm build        # Relay 编译 → tsc 类型检查 → Vite 构建
pnpm lint         # ESLint 检查
pnpm lint:fix     # Prettier 格式化
pnpm relay        # Relay 编译（单次）
pnpm relay:watch  # Relay 编译（监听模式）
pnpm preview      # 预览生产构建
```

## 代理配置

开发环境通过 Vite proxy 将 `/graphql` 和 `/resource` 请求代理至 `https://telegrab.o0x0o.cn`。
