# TeleGrab Relay — Agent 开发指南

## 项目定位

TeleGrab Relay 是 telegra.ph 图集浏览器前端，使用 Relay + GraphQL + TanStack Router + shadcn/ui 构建，支持 SSR + RSC 渐进式架构。

## 开发环境启动

```bash
pnpm install       # 安装依赖
pnpm relay         # 编译 GraphQL 查询（必须，否则类型缺失）
pnpm dev           # 启动 SSR 开发服务器（Hono + Vite）
pnpm dev:csr       # 启动纯 CSR 开发服务器（后备模式）
```

**注意**:
- 修改任何 GraphQL 查询/片段后，需运行 `pnpm relay` 重新生成 `__generated__/` 下的类型文件。开发时可用 `pnpm relay:watch` 自动编译。
- SSR 开发模式下，代码修改会触发热更新（HMR），但服务端入口变更需要重启。

## 构建与检查

```bash
pnpm build         # relay → tsc → vite build（客户端 bundle）
pnpm build:ssr     # relay → tsc → vite build + vite build --ssr（客户端 + 服务端 bundle）
pnpm lint          # ESLint
pnpm lint:fix      # Prettier 格式化 src/
```

## 项目结构约定

```
src/
├── entry-client.tsx       # 客户端入口（hydrateRoot）
├── entry-server.tsx       # 服务端入口（renderToPipeableStream）
├── App.tsx                # 共享 App 组件
├── routes/                # TanStack Router 文件路由（自动生成 routeTree.gen.ts）
├── components/
│   ├── ui/                # shadcn/ui 原语组件（勿手动修改，用 CLI 管理）
│   ├── skeletons/         # SSR Suspense fallback 骨架屏
│   ├── client/            # 'use client' 组件（虚拟化、交互、WebSocket）
│   └── __generated__/     # Relay 生成的组件类型
├── hooks/
│   ├── __generated__/     # Relay 生成的 Hook 类型
│   ├── useClientOnly.ts   # 客户端环境判断 Hook
│   └── ...
├── stores/                # Zustand 客户端状态
├── relay/
│   ├── RelayEnvironment.ts        # 客户端 Environment（HTTP + WebSocket）
│   ├── RelayServerEnvironment.ts  # 服务端 Environment（仅 HTTP）
│   └── shared.ts                  # 共享配置
├── contexts/              # React Context
├── actions/               # Server Actions（RSC 阶段）
├── constants.ts           # 共享常量
├── utils.ts               # 工具函数
└── global.css             # Tailwind v4 主题 + shadcn 变量
```

## SSR/RSC 编码规范

### Client / Server 边界规则

**绝对禁止在 Server Component 中使用以下 API**:
- `window`, `document`, `navigator`, `location`
- `localStorage`, `sessionStorage`, `IndexedDB`
- `WebSocket`, `EventSource`
- `useEffect`, `useLayoutEffect`（仅客户端 hooks）
- `useMutation`, `useSubscription`（Relay 客户端 hooks）
- `usePaginationFragment`（分页是客户端交互）
- Zustand store 消费

**必须标记 `'use client'` 的组件**:
- 使用 `useEffect` / `useLayoutEffect` 的组件
- 使用 `useState` / `useReducer` 管理交互状态的组件
- 使用 Relay hooks（`useFragment`, `useMutation`, `useSubscription`, `usePaginationFragment`）的组件
- 使用 Zustand store 的组件
- 使用浏览器 API 的组件
- 使用 `@tanstack/react-virtual` 的组件

**服务端安全操作**:
- `fetchQuery` — 服务端数据预取
- `preloadQuery` — 路由级数据预取
- 纯 JSX 渲染（无 hooks、无事件处理）
- 传递 props 给 Client Component

### Hydration 一致性

服务端和客户端渲染输出必须一致。以下场景需要特殊处理：

| 场景 | 处理方式 |
|------|---------|
| 主题/布局偏好 | SSR 使用默认值，客户端 Hydration 后应用真实值 |
| 虚拟化列表 | SSR 渲染静态占位，客户端替换 |
| 时间显示 | 使用固定格式，避免时区差异 |
| 条件渲染客户端内容 | 使用 `useClientOnly` hook |

```tsx
// useClientOnly — 判断是否在客户端
function useClientOnly() {
  const [isClient, setIsClient] = useState(false);
  useEffect(() => setIsClient(true), []);
  return isClient;
}

// 使用示例：条件渲染客户端组件
function Page() {
  const isClient = useClientOnly();
  return (
    <div>
      <StaticContent />
      {isClient && <ClientOnlyWidget />}
    </div>
  );
}
```

### Relay SSR 使用模式

#### 路由级数据预取（loader）

```tsx
// src/routes/index.tsx
import { preloadQuery } from "react-relay/preloadQuery";
import { GalleryQuery } from "@/__generated__/GalleryQuery.graphql";

export const Route = createFileRoute("/")({
  component: Gallery,
  loader: async ({ context }) => {
    const env = context.relayEnvironment;
    const queryRef = preloadQuery(env, GalleryQuery, { first: 20 });
    return { queryRef };
  },
});

function Gallery() {
  const { queryRef } = Route.useLoaderData();
  const data = usePreloadedQuery(GalleryQuery, queryRef);
  // ...
}
```

#### 禁止在 SSR 中使用的 Relay hooks

| Hook | 原因 | 替代方案 |
|------|------|---------|
| `useLazyLoadQuery` | 阻塞渲染，无法在 SSR 中预取 | 路由 loader + `usePreloadedQuery` |
| `useMutation` | 写操作，仅客户端 | `'use client'` 组件中使用 |
| `useSubscription` | WebSocket，仅客户端 | `'use client'` 组件中使用 |
| `usePaginationFragment` | 分页交互，仅客户端 | `'use client'` 组件中使用 |

#### Relay Environment 选择

```tsx
// 服务端：每请求创建新 Environment
import { createRelayServerEnvironment } from "@/relay/RelayServerEnvironment";
const env = createRelayServerEnvironment(); // 仅 HTTP，无 WebSocket

// 客户端：单例 Environment，从 __RELAY_DATA__ 恢复
import { RelayEnvironment } from "@/relay/RelayEnvironment";
// Store 已从服务端注入的数据中 hydrate
```

### Suspense 边界

每个路由页面使用 Suspense 包裹数据依赖部分：

```tsx
import { Suspense } from "react";
import { GallerySkeleton } from "@/components/skeletons/GallerySkeleton";

function GalleryPage() {
  return (
    <Suspense fallback={<GallerySkeleton />}>
      <Gallery queryRef={queryRef}>
        <Suspense fallback={<Spinner />}>
          <GalleryVirtualizer />  {/* 'use client' */}
        </Suspense>
      </Gallery>
    </Suspense>
  );
}
```

### Skeleton 组件

为每个路由创建对应的 Skeleton 组件，放在 `src/components/skeletons/`：

```tsx
// src/components/skeletons/GallerySkeleton.tsx
export function GallerySkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 p-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="animate-pulse rounded-lg bg-muted aspect-[3/4]" />
      ))}
    </div>
  );
}
```

## 编码规范

### Relay 使用

- **查询与片段必须与组件共置**：每个组件的 GraphQL 片段定义在同一文件中
- **使用 Relay 生成的类型**，不要手动定义与 schema 重复的接口
- **Mutation 必须配置 `updater`**：使用 `ConnectionHandler.createEdge` / `insertEdgeBefore` 等进行乐观更新
- **分页使用 `@connection` 指令**：Gallery 前向分页，AlbumBrowse 双向分页
- **`__generated__/` 目录由编译器管理，禁止手动编辑**
- **SSR 页面使用 `preloadQuery` + `usePreloadedQuery`**，禁止 `useLazyLoadQuery`

### 路由

- 使用 TanStack Router 文件路由，路由文件放在 `src/routes/`
- 路由参数通过 `Route.useParams()` 获取
- 搜索参数通过 `Route.useSearch()` 获取
- **不要手动编辑 `routeTree.gen.ts`**，它由 `@tanstack/router-plugin` 自动生成
- **使用 Browser History**（非 Hash History），SSR 依赖标准 URL 路径
- **路由 loader 负责数据预取**，返回 `queryRef` 给组件消费

### 状态管理

- **服务端状态** → Relay store（查询、分页、mutation、subscription）
- **客户端临时状态** → Zustand（taskStore、downloadStore）
- **持久化偏好** → localStorage（ahooks useLocalStorageState）或 IndexedDB（progressStore）
- **组件局部状态** → React useState/useReducer
- **Zustand store 仅在客户端组件中使用**，SSR 不消费

### 样式

- 使用 **Tailwind CSS v4** 工具类 + **shadcn/ui** 组件
- 主题变量定义在 `src/global.css`（oklch 色彩空间）
- **禁止**行内 `style={{}}` 处理核心样式
- **禁止**硬编码颜色/间距值，使用 Tailwind token 或 CSS 变量
- **Skeleton 组件**使用 `animate-pulse` + `bg-muted` 模式

### 组件

- 使用 **函数式组件 + Hooks**
- 所有组件使用 **TypeScript**，禁止 `any`
- 需要外部 ref 访问的组件使用 `React.forwardRef`
- shadcn/ui 组件通过 `npx shadcn@latest add <component>` 管理，勿手动修改 `ui/` 目录
- **客户端组件必须在文件顶部添加 `'use client'`**
- **服务端组件不添加任何指令**（默认为 Server Component）

### 虚拟列表

- 大列表渲染必须使用 `@tanstack/react-virtual`
- Gallery 使用行级虚拟化 + 响应式列数
- AlbumBrowse 使用项级虚拟化 + 横/纵布局切换
- **虚拟化组件必须是 Client Component**（标记 `'use client'`）
- **SSR 渲染静态占位**，客户端 Hydration 后替换为虚拟化

## 关键模式

### 添加新页面

1. 在 `src/routes/` 下创建路由文件（遵循 TanStack Router 文件路由约定）
2. 在路由 `loader` 中调用 `preloadQuery` 预取数据
3. 在 `src/components/skeletons/` 下创建对应的 Skeleton 组件
4. 使用 Suspense 包裹数据依赖部分
5. 运行 `pnpm dev` 自动生成 `routeTree.gen.ts`
6. 如需在 Header 中注入内容，使用 `useHeaderContext`

### 添加新 GraphQL 查询

1. 在组件中定义 `graphql` 标签模板查询/片段
2. 运行 `pnpm relay` 生成类型
3. 在路由 `loader` 中使用 `preloadQuery` 预取
4. 在组件中使用 `usePreloadedQuery` 消费预取结果

### 添加新 Mutation

1. 定义 mutation 并配置 `updater` 函数进行 Relay store 乐观更新
2. 使用 `ConnectionHandler` 操作连接（添加/删除边）
3. 运行 `pnpm relay` 生成类型
4. **Mutation 组件必须标记 `'use client'`**
5. 简单 mutation 可考虑使用 Server Action（RSC 阶段）

### 添加新 WebSocket 订阅

1. 在 `useTaskSubscription` 或新 hook 中定义 `graphql` subscription
2. 在 `RelayEnvironment.ts` 中确认 WebSocket 配置正确
3. 在 subscription 的 `updater` 中更新 Relay store 或 Zustand store
4. **订阅组件必须标记 `'use client'`**

### 添加 Server Action（RSC 阶段）

1. 在 `src/actions/` 下创建 action 文件
2. 文件顶部添加 `'use server'`
3. 导出 `async function`，内部调用 GraphQL mutation
4. 使用 `revalidate()` 触发页面数据刷新
5. 仅适用于不需要乐观更新的简单 mutation

## 注意事项

- **双入口架构**：`entry-client.tsx`（hydrateRoot）和 `entry-server.tsx`（renderToPipeableStream）
- **开发代理**：Hono 服务器代理 `/graphql` 和 `/resource` 至 `https://telegrab.o0x0o.cn`，服务端 Environment 直接请求远端
- **Relay 编译是前置条件**：clone 后首次运行必须先 `pnpm relay`，否则 TypeScript 会报类型错误
- **Prettier 排除**：`__generated__/` 和 `routeTree.gen.ts` 已排除格式化，不要手动修改
- **WebSocket 重连**：Relay Environment 配置了指数退避重连（最大 30s），无需手动处理
- **防重复入队**：`downloadStore` 以 Set 跟踪已入队 ID，`useEnqueueTask` 会检查避免重复请求
- **SSR 调试**：服务端错误会在终端输出，客户端错误在浏览器控制台
- **回滚**：每个 Phase 完成后创建 Git tag，可快速回滚；`pnpm dev:csr` 可随时切换回纯 CSR 模式
- **无测试框架**：项目当前未配置测试
