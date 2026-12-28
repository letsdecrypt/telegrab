# TeleGrab Relay — 项目规格说明

> **归档说明（2026-12-13）**：本文档描述 SSR 时期的前端规格。SSR 已废弃，前端为纯 CSR SPA；文中 SSR/RSC 相关章节仅作历史参考，当前实现以根 README、`web/README.md` 与 `web/agent.md` 为准。

## 概述

TeleGrab Relay 是一个基于 Web 的 telegra.ph 图集浏览器客户端。用户可以浏览、搜索、导入图集，管理标签，并以虚拟化方式逐页查看图集中的图片。后端负责解析 telegra.ph 页面、下载图片、生成 CBZ 归档，前端通过 GraphQL 订阅实时跟踪后台任务进度。

项目采用**纯 CSR SPA 架构**（2026-12-13 决策，SSR/RSC 已移除）：Vite 构建静态产物，浏览器直连同源 GraphQL（HTTP + WebSocket），开发期经 Vite 代理本地后端。

## 技术栈

| 层级 | 技术 | 版本 |
|------|------|------|
| 框架 | React (CSR/SPA) | 19.x |
| 语言 | TypeScript | ~6.0 |
| 构建 | Vite (rolldown) + SSR | 8.x |
| 数据层 | Relay (react-relay / relay-runtime) | 20.1.1 |
| API 协议 | GraphQL + WebSocket (graphql-ws) | — |
| 路由 | TanStack Router (file-based, browser history) | v1.169 |
| 样式 | Tailwind CSS v4 + shadcn/ui (base-nova) | — |
| 状态管理 | Zustand v5 + immer | — |
| 持久化 | IndexedDB (idb) + localStorage (ahooks) | — |
| 虚拟列表 | @tanstack/react-virtual | v3 |
| 表单 | react-hook-form + zod | v7 / v4 |
| 包管理 | pnpm | 10.x |

## 架构概览

### SSR 渲染流程

```
请求 → Hono 服务器
  → 创建 Server Relay Environment
  → 创建 Memory History + Router
  → 路由级 preloadQuery (fetchQuery)
  → renderToPipeableStream (流式渲染)
  → 注入 __RELAY_DATA__ 到 HTML
  → 流式返回 HTML

客户端 → hydrateRoot
  → 从 __RELAY_DATA__ 恢复 Relay Store
  → 创建 Client Relay Environment (含 WebSocket)
  → Hydration 接管交互
```

### RSC 渲染流程（Phase 5）

```
Server Component
  → fetchQuery 预取数据
  → 渲染纯展示部分
  → 传递 props 给 Client Component

Client Component ('use client')
  → 接收 initialData
  → usePaginationFragment / useMutation 处理交互
  → WebSocket 订阅实时更新
```

### Client / Server 边界

| 类别 | 运行环境 | 标识 |
|------|---------|------|
| 数据预取 + 纯展示 | Server | 默认（RSC 阶段） |
| 虚拟化列表 + 滚动 | Client | `'use client'` |
| WebSocket 订阅 | Client | `'use client'` |
| Mutation / 表单交互 | Client | `'use client'` |
| localStorage / IndexedDB | Client | `'use client'` |
| Zustand Store 消费 | Client | `'use client'` |

## 路由结构

| 路径 | 页面 | 组件 | SSR 数据预取 |
|------|------|------|-------------|
| `/` | 首页图集画廊 | `Gallery` | `GalleryQuery` (first: 20) |
| `/search` | 图集搜索 | `AlbumSearch` | `SearchQuery` |
| `/album/$id` | 图集详情（图片浏览） | `AlbumBrowse` | `AlbumQuery` |
| `/tag/$id` | 按标签浏览图集 | `TagAlbums` | `TagAlbumsQuery` |
| `/tags` | 标签管理 | `TagsManagement` | `TagsQuery` |

## 数据架构

### Relay 数据流

所有服务端数据通过 Relay 管理：

- **查询**: 路由级 `preloadQuery` / `fetchQuery`（SSR 预取） → `usePreloadedQuery`（客户端消费）
- **分页**: `usePaginationFragment` — 游标分页（前向 / 双向），仅客户端
- **片段**: `useFragment` — 组件级数据订阅，仅客户端
- **变更**: `useMutation` — 带 optimistic updater 的写操作，仅客户端
- **订阅**: `graphql-ws` — 实时任务事件推送，仅客户端

### Relay Environment 双端架构

```
Server Environment                    Client Environment
┌──────────────────┐                 ┌──────────────────┐
│ Network (HTTP)   │                 │ Network (HTTP)   │
│ Store (per-request)│               │ Store (hydrated) │
│ No WebSocket     │                 │ WebSocket (graphql-ws)│
│ isServer: true   │                 │ isServer: false  │
└──────────────────┘                 └──────────────────┘
       │                                    │
       └── serialize → __RELAY_DATA__ ──────┘
```

### 客户端状态

| Store | 用途 | 持久化 | SSR 处理 |
|-------|------|--------|---------|
| `taskStore` (Zustand) | 后台任务状态、统计、活跃任务 | 无 | 客户端延迟初始化 |
| `downloadStore` (Zustand) | 已入队的下载 ID 集合（防重复） | 无 | 客户端延迟初始化 |
| `progressStore` (IndexedDB) | 图集滚动位置（恢复阅读进度） | IndexedDB | SSR 返回 null，客户端读取 |
| localStorage (ahooks) | 布局偏好（横/纵、LTR/RTL）、主题 | localStorage | SSR 使用默认值 |

### 关键 Hooks

| Hook | 职责 | SSR 兼容 |
|------|------|---------|
| `useBidirectionalLoad` | 双向游标分页（前向 + 后向加载） | 仅客户端 |
| `useEnqueueTask` | 自动为新图集/图片入队解析/下载任务 | 仅客户端 |
| `useScrollProgress` | IndexedDB 滚动位置存取 | SSR 返回 null |
| `useScrollButtons` | 滚动到顶部/底部按钮可见性 | 仅客户端 |
| `useTaskSubscription` | WebSocket 订阅实时任务更新 | 仅客户端 |
| `useWindowHeight` | 防抖窗口高度 | 仅客户端 |
| `useClientOnly` | 判断是否在客户端环境 | SSR 返回 false |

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

**SSR 注意**: 任务生命周期完全在客户端运行。SSR 不渲染 TaskCenter 内容，Hydration 后由客户端接管。

## 虚拟化渲染

- **Gallery**: 行级虚拟化，响应式列数（2-7 列，基于断点）
- **AlbumBrowse**: 项级虚拟化，支持垂直/水平模式 + RTL 布局
- **SSR 策略**: 服务端渲染静态占位（前 N 项），客户端 Hydration 后替换为虚拟化列表

## Suspense 架构

```
<RootLayout>
  <Header />                          ← 快速渲染
  <Suspense fallback={<Skeleton />}>
    <PageContent>                     ← 等待 Relay 预取
      <Suspense fallback={<Spinner />}>
        <ClientVirtualizer />         ← 客户端虚拟化
      </Suspense>
    </PageContent>
  </Suspense>
  <Suspense fallback={null}>
    <TaskCenter />                    ← 延迟加载
  </Suspense>
</RootLayout>
```

## 组件架构

### Server Components（Phase 5 后）

| 组件 | 说明 |
|------|------|
| `GalleryPage` | 数据预取 + 布局 |
| `AlbumPage` | 数据预取 + 布局 |
| `AlbumCard` | 纯展示卡片 |
| `AlbumHeader` | 纯展示头部 |
| `Timestamp` | 纯展示时间 |
| `AlbumImage` | 纯展示图片 |

### Client Components（`'use client'`）

| 组件 | 原因 |
|------|------|
| `GalleryVirtualizer` | DOM 滚动虚拟化 |
| `AlbumBrowseVirtualizer` | DOM 滚动虚拟化 |
| `TaskCenter` | WebSocket 订阅 + Zustand |
| `Header` | 随机导航交互 |
| `ThemeToggle` / `LayoutToggle` | localStorage |
| `AddAlbumButton` | Mutation |
| `TagSelector` | Mutation + 交互 |
| `AlbumEditSidebar` | Mutation + 交互 |

### 共享模式

- `HeaderContext` — 子路由向固定头部注入内容
- `AlbumEditSidebar` — 本地 Context 协调触发器与侧边栏
- `ErrorBoundary` — 全局错误边界（类组件）
- shadcn/ui — 设计系统基础（30+ 原语组件）

## 项目结构

```
src/
├── entry-client.tsx           # 客户端入口（hydrateRoot）
├── entry-server.tsx           # 服务端入口（renderToPipeableStream）
├── App.tsx                    # 共享 App 组件
├── global.css                 # Tailwind v4 主题 + shadcn 变量
├── constants.ts               # 共享常量
├── utils.ts                   # 工具函数
├── routeTree.gen.ts           # 自动生成路由树
├── relay/
│   ├── RelayEnvironment.ts          # 客户端 Environment（HTTP + WebSocket）
│   ├── RelayServerEnvironment.ts    # 服务端 Environment（仅 HTTP）
│   └── shared.ts                    # 共享配置
├── routes/                    # TanStack Router 文件路由
├── components/
│   ├── ui/                    # shadcn/ui 原语组件
│   ├── skeletons/             # SSR Suspense fallback 骨架屏
│   ├── client/                # 'use client' 组件（虚拟化、交互）
│   └── __generated__/         # Relay 生成类型
├── hooks/
│   ├── __generated__/         # Relay 生成类型
│   ├── useClientOnly.ts       # 客户端环境判断
│   └── ...
├── stores/                    # Zustand 客户端状态
├── contexts/                  # React Context
├── actions/                   # Server Actions（Phase 5）
└── lib/                       # 工具库
```

## 开发命令

```bash
pnpm dev              # 启动 Vite 开发服务器（代理本地后端）
pnpm build            # Relay 编译 → tsc 类型检查 → Vite 构建（静态产物）
pnpm lint             # ESLint 检查
pnpm lint:fix         # Prettier 格式化
pnpm relay            # Relay 编译（单次）
pnpm relay:watch      # Relay 编译（监听模式）
pnpm preview          # 预览生产构建
```

## 代理配置

开发环境由 Vite 代理 `/graphql` 与 `/resource` 至本地后端（默认 `http://127.0.0.1:9000`，可用 `TELEGRAB_API` 覆盖）。生产环境同源部署，无需代理。

## 性能目标

| 指标 | CSR 基线 | SSR 目标 |
|------|---------|---------|
| FCP | ~1.5s | < 0.5s |
| LCP | ~2.5s | < 1.0s |
| TTI | ~3.0s | ~2.0s |
| SEO 可索引性 | 无 | 完整 |
