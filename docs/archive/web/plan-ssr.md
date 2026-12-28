# TeleGrab Relay — SSR + RSC 迁移计划

> **归档说明（2026-12-13）**：本文档是 SSR + RSC 渐进式改造计划，Phase 1–4 已实施；随后因内网自用场景（无 SEO/公网首屏诉求）正式弃用 SSR，前端收敛为纯 CSR SPA（决策见 `docs/plans/migration-plan.md`）。本文档保留作历史参考。

> **目标**: 将纯 CSR SPA 改造为支持 React SSR（流式渲染 + Hydration）和 RSC（React Server Components）的应用
> **策略**: 先 SSR 后 RSC，保留 Relay 数据层，分 5 步渐进推进

---

## 当前架构概览

```
index.html → main.tsx (createRoot) → CSR only
  ├── TanStack Router (Hash History)
  ├── Relay (useLazyLoadQuery / useFragment / useMutation / useSubscription)
  ├── Zustand (taskStore / downloadStore)
  ├── IndexedDB (progressStore)
  └── localStorage (theme / layout preferences)
```

**关键约束**:
- React 19.2.5 + Vite 8 + TanStack Router v1.169 + Relay 20.1.1
- 纯 CSR，无任何服务端代码
- Hash History 路由（`/#/path`）
- WebSocket 订阅（graphql-ws）用于实时任务更新
- 虚拟化列表依赖 DOM（useWindowVirtualizer）

---

## Phase 1: 路由层改造

> **目标**: 从 Hash History 迁移到 Browser History，为 SSR 做路由基础准备
> **预计工时**: 1 天
> **风险等级**: 低

### 1.1 替换 History 模式

**文件**: `src/main.tsx`

```diff
- import { createHashHistory } from "@tanstack/react-router";
+ import { createBrowserHistory } from "@tanstack/react-router";

- const hashHistory = createHashHistory();
- const router = createRouter({ routeTree, history: hashHistory });
+ const browserHistory = createBrowserHistory();
+ const router = createRouter({ routeTree, history: browserHistory });
```

### 1.2 开发服务器 Fallback 配置

**文件**: `vite.config.ts`

添加 Vite historyApiFallback 配置，确保开发时所有路由都返回 index.html：

```ts
export default defineConfig({
  // ...existing config
  server: {
    proxy: { /* ...existing */ },
    historyApiFallback: true, // SPA fallback for dev server
  },
});
```

### 1.3 生产环境服务器配置

生产环境需要配置服务器（Nginx / CDN）将所有非静态资源请求回退到 `index.html`。

**Nginx 示例**:
```nginx
location / {
  try_files $uri $uri/ /index.html;
}
```

### 1.4 验证清单

- [ ] 所有路由（`/`, `/search`, `/tags`, `/album/:id`, `/tag/:id`）在 Browser History 下正常工作
- [ ] 浏览器刷新不会 404
- [ ] 浏览器前进/后退正常
- [ ] 开发代理（`/graphql`, `/resource`）不受影响
- [ ] 书签/直接链接访问正常

---

## Phase 2: Vite SSR 基础设施

> **目标**: 搭建 Vite SSR 入口，实现服务端渲染 + 客户端 Hydration 的基本流水线
> **预计工时**: 3-4 天
> **风险等级**: 中高

### 2.1 项目结构调整

```
src/
├── entry-client.tsx      # 客户端入口（替代原 main.tsx）
├── entry-server.tsx      # 服务端入口（新增）
├── App.tsx               # 共享 App 组件（从 main.tsx 提取）
├── relay/
│   ├── RelayEnvironment.ts      # 客户端 Environment（保留，含 WebSocket）
│   ├── RelayServerEnvironment.ts # 服务端 Environment（新增，仅 HTTP）
│   └── shared.ts                # 共享配置（新增）
├── main.tsx              # 保留为入口参考，最终由 entry-client.tsx 替代
└── ...
```

### 2.2 创建客户端入口

**文件**: `src/entry-client.tsx`

```tsx
import { enableMapSet } from "immer";
import { RelayEnvironmentProvider } from "react-relay";
import { RelayEnvironment } from "./relay/RelayEnvironment";
import { StrictMode, useState } from "react";
import { hydrateRoot } from "react-dom/client";
import {
  RouterProvider,
  createRouter,
  createBrowserHistory,
} from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { Toaster } from "@/components/ui/sonner";
import { ErrorBoundary } from "@/components/ErrorBoundary";

enableMapSet();

const browserHistory = createBrowserHistory();
const router = createRouter({ routeTree, history: browserHistory });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

// Hydrate the server-rendered HTML
hydrateRoot(
  document.getElementById("root")!,
  <ErrorBoundary>
    <RelayEnvironmentProvider environment={RelayEnvironment}>
      <StrictMode>
        <RouterProvider router={router} />
        <Toaster position="top-right" richColors closeButton />
      </StrictMode>
    </RelayEnvironmentProvider>
  </ErrorBoundary>,
);
```

### 2.3 创建服务端入口

**文件**: `src/entry-server.tsx`

```tsx
import { renderToPipeableStream } from "react-dom/server";
import { RelayEnvironmentProvider } from "react-relay";
import { createRelayServerEnvironment } from "./relay/RelayServerEnvironment";
import {
  RouterProvider,
  createRouter,
  createMemoryHistory,
} from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { ErrorBoundary } from "@/components/ErrorBoundary";

export async function render(url: string) {
  const relayEnvironment = createRelayServerEnvironment();

  const memoryHistory = createMemoryHistory({
    initialEntries: [url],
  });
  const router = createRouter({ routeTree, history: memoryHistory });

  // Load route data before rendering
  await router.load();

  const stream = renderToPipeableStream(
    <ErrorBoundary>
      <RelayEnvironmentProvider environment={relayEnvironment}>
        <RouterProvider router={router} />
      </RelayEnvironmentProvider>
    </ErrorBoundary>,
    {
      bootstrapModules: ["/src/entry-client.tsx"],
      onShellReady() {
        // Stream is ready to send to client
      },
      onError(error) {
        console.error("SSR error:", error);
      },
    },
  );

  return { stream, relayEnvironment };
}
```

### 2.4 创建服务端 Relay Environment

**文件**: `src/relay/RelayServerEnvironment.ts`

```tsx
import {
  Environment,
  type FetchFunction,
  Network,
  RecordSource,
  Store,
} from "relay-runtime";

// Server-side Relay Environment — no WebSocket, no browser APIs
const SERVER_GRAPHQL_ENDPOINT = process.env.GRAPHQL_ENDPOINT || "https://telegrab.o0x0o.cn/graphql";

const serverFetchFn: FetchFunction = async (request, variables) => {
  const resp = await fetch(SERVER_GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: {
      Accept: "application/graphql-response+json; charset=utf-8, application/json; charset=utf-8",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query: request.text,
      variables,
    }),
  });

  if (!resp.ok) {
    throw new Error(`Server fetch error: ${resp.status} ${resp.statusText}`);
  }

  return await resp.json();
};

// No subscribe function on server — WebSocket is client-only
export function createRelayServerEnvironment() {
  return new Environment({
    network: Network.create(serverFetchFn),
    store: new Store(new RecordSource()),
    isServer: true,
  });
}
```

### 2.5 重构客户端 Relay Environment

**文件**: `src/relay/RelayEnvironment.ts`

```tsx
// 移除顶层副作用（createClient 在模块加载时执行，SSR 下会报错）
// 改为延迟创建 WebSocket 客户端

import {
  Environment,
  type FetchFunction,
  Network,
  Observable,
  RecordSource,
  Store,
  type SubscribeFunction,
} from "relay-runtime";
import { createClient, type Client } from "graphql-ws";

let wsClient: Client | null = null;

function getWsClient() {
  if (!wsClient) {
    wsClient = createClient({
      url: generateWsUrl("/graphql/ws"),
      keepAlive: 10_000,
      retryAttempts: Infinity,
      retryWait: (retries) =>
        new Promise((resolve) =>
          setTimeout(resolve, Math.min(1000 * 2 ** retries, 30_000)),
        ),
      shouldRetry: () => true,
    });
  }
  return wsClient;
}

function generateWsUrl(suffix: string) {
  const host = location.host;
  const protocol = location.protocol;
  return protocol === "https:" ? `wss://${host}${suffix}` : `ws://${host}${suffix}`;
}

const HTTP_ENDPOINT = "/graphql";

const fetchFn: FetchFunction = async (request, variables) => {
  const resp = await fetch(HTTP_ENDPOINT, {
    method: "POST",
    headers: {
      Accept: "application/graphql-response+json; charset=utf-8, application/json; charset=utf-8",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: request.text, variables }),
  });
  if (!resp.ok) throw new Error(`Network error: ${resp.status} ${resp.statusText}`);
  return await resp.json();
};

const subscribeFn: SubscribeFunction = (operation, variables) => {
  return Observable.create<never>((sink) => {
    return getWsClient().subscribe(
      { operationName: operation.name, query: operation.text!, variables },
      sink,
    );
  });
};

export const RelayEnvironment = new Environment({
  network: Network.create(fetchFn, subscribeFn),
  store: new Store(new RecordSource()),
});
```

### 2.6 Hono 开发服务器

**文件**: `server.mts`

使用 **Hono** 替代 Express——Web Standards API、TypeScript-first、极轻量（~14KB），未来可零成本迁移到 Bun/Edge Worker。

```ts
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { createServer as createViteServer, type ViteDevServer } from "vite";
import type { Readable } from "node:stream";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isProduction = process.env.NODE_ENV === "production";

async function createServer() {
  const app = new Hono();

  let vite: ViteDevServer;

  if (!isProduction) {
    vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "custom",
    });

    // Vite 中间件：处理 /@id、/node_modules 等开发资源请求
    app.use("*", async (c, next) => {
      const { req, res } = c.env.incoming
        ? { req: c.env.incoming, res: c.env.outgoing }
        : (c.req.raw as any);
      // 将请求交给 Vite 处理
      vite.middlewares(req, res, () => next());
    });
  }

  // SSR 渲染路由
  app.get("*", async (c) => {
    const url = c.req.path;

    try {
      let template = fs.readFileSync(path.resolve(__dirname, "index.html"), "utf-8");

      if (!isProduction) {
        template = await vite.transformIndexHtml(url, template);
      }

      const { render } = isProduction
        ? await import("./dist/server/entry-server.js")
        : await vite.ssrLoadModule("/src/entry-server.tsx");

      const { stream, relayEnvironment } = await render(url);

      // 序列化 Relay Store 数据
      const relayData = JSON.stringify(
        relayEnvironment.getStore().getSource().toJSON(),
      );
      const html = template
        .replace("<!--ssr-outlet-->", "")
        .replace(
          "</head>",
          `<script>window.__RELAY_DATA__ = ${relayData}</script></head>`,
        );

      // 将 Node Readable stream 转为 Web Stream 返回
      return new Response(
        stream as unknown as ReadableStream,
        {
          status: 200,
          headers: { "Content-Type": "text/html" },
        },
      );
    } catch (e) {
      if (!isProduction) vite.ssrFixStacktrace(e as Error);
      console.error(e);
      return c.html(`<h1>Server Error</h1><pre>${(e as Error).message}</pre>`, 500);
    }
  });

  serve({ fetch: app.fetch, port: 5173 }, () => {
    console.log("SSR dev server: http://localhost:5173");
  });
}

createServer();
```

**Hono vs Express 对比**:

| 特性 | Hono | Express |
|------|------|---------|
| 体积 | ~14KB | ~200KB |
| API 风格 | Web Standards (Request/Response) | Node.js 专用 (req/res) |
| TypeScript | 一等公民 | 需 @types |
| 运行时 | Node / Bun / Deno / Edge | 仅 Node |
| 中间件 | 现代 chain 模式 | 旧式 next() |
| 未来迁移 | Edge Worker 零改动 | 需重写 |

### 2.7 更新 index.html

**文件**: `index.html`

```diff
  <body>
    <div id="root">
-     <script type="module" src="/src/main.tsx"></script>
+     <!--ssr-outlet-->
    </div>
+   <script type="module" src="/src/entry-client.tsx"></script>
  </body>
```

### 2.8 更新 package.json

```diff
  "scripts": {
-   "dev": "vite",
+   "dev": "node server.mts",
+   "dev:csr": "vite",
    "build": "relay-compiler --validate && tsc -b && vite build",
+   "build:ssr": "relay-compiler --validate && tsc -b && vite build && vite build --ssr src/entry-server.tsx --outDir dist/server",
    ...
  },
  "dependencies": {
+   "hono": "^4.7.0",
+   "@hono/node-server": "^1.14.0",
    ...
  }
```

### 2.9 客户端 Relay Store Hydration

**文件**: `src/entry-client.tsx`（补充）

```tsx
import { RecordSource, Store } from "relay-runtime";

// 从服务端注入的数据中恢复 Relay Store
function createHydratedEnvironment() {
  const source = window.__RELAY_DATA__
    ? RecordSource.create(window.__RELAY_DATA__)
    : new RecordSource();

  const store = new Store(source);

  return new Environment({
    network: Network.create(fetchFn, subscribeFn),
    store,
  });
}

// 类型声明
declare global {
  interface Window {
    __RELAY_DATA__: Record<string, unknown> | undefined;
  }
}
```

### 2.10 验证清单

- [ ] `pnpm dev` 启动 SSR 开发服务器
- [ ] 页面 HTML 源码包含服务端渲染的内容（查看源代码验证）
- [ ] 客户端 Hydration 无报错
- [ ] Relay Store 数据从服务端正确传递到客户端
- [ ] 所有路由正常工作
- [ ] WebSocket 订阅在 Hydration 后正常连接
- [ ] HMR（热更新）正常工作

---

## Phase 3: 客户端代码隔离

> **目标**: 标记客户端/服务端边界，隔离浏览器 API 依赖，处理 Hydration 不一致
> **预计工时**: 2-3 天
> **风险等级**: 中

### 3.1 组件 Client/Server 分类

#### 纯服务端组件（可 SSR 渲染完整 HTML）

| 组件 | 说明 |
|------|------|
| `Gallery` | 数据获取 + 展示（虚拟化部分需客户端） |
| `AlbumBrowse` | 数据获取 + 展示（虚拟化部分需客户端） |
| `TagAlbums` | 数据获取 + 展示 |
| `TagsManagement` | 数据获取 + 展示 |
| `AlbumHeader` | 纯展示 |
| `AlbumSearch` | 搜索表单 + 结果展示 |
| `Timestamp` | 纯展示 |

#### 必须客户端的组件（标记 `'use client'`）

| 组件 | 原因 |
|------|------|
| `TaskCenter` | WebSocket 订阅 + Zustand |
| `Header` | 随机导航交互 + fetchQuery |
| `ThemeToggle` | localStorage 读写 |
| `LayoutToggle` | localStorage 读写 |
| `AddAlbumButton` | Mutation |
| `TagSelector` | Mutation + 交互 |
| `AlbumEditSidebar` | Mutation + 交互 |

#### 需要拆分的组件

| 组件 | 服务端部分 | 客户端部分 |
|------|-----------|-----------|
| `Gallery` | 数据获取 + 初始渲染 | `GalleryVirtualizer`（滚动虚拟化） |
| `AlbumBrowse` | 数据获取 + 初始渲染 | `AlbumBrowseVirtualizer`（滚动虚拟化） |
| `Album` | 纯展示卡片 | 无需拆分 |

### 3.2 浏览器 API 守卫模式

对依赖浏览器 API 的 hooks 添加守卫：

```tsx
// 模式 1：延迟初始化（推荐）
function useClientOnly() {
  const [isClient, setIsClient] = useState(false);
  useEffect(() => setIsClient(true), []);
  return isClient;
}

// 模式 2：条件渲染
function TaskCenterWrapper() {
  const isClient = useClientOnly();
  if (!isClient) return <TaskCenterPlaceholder />;
  return <TaskCenter />;
}

// 模式 3：suppressHydrationWarning（仅用于不可避免的 mismatch）
// <div suppressHydrationWarning>{clientOnlyValue}</div>
```

### 3.3 各模块具体改造

#### `useTaskSubscription`

```tsx
// 改为仅客户端挂载
export function useTaskSubscription() {
  // 仅在客户端执行，SSR 时跳过
  const isClient = typeof window !== "undefined";
  // ... 原有逻辑包在 isClient 判断中
}
```

#### `useScrollProgress`（IndexedDB）

```tsx
// SSR 时返回默认值，客户端才读取 IndexedDB
export function useScrollProgress(albumId: string) {
  const [progress, setProgress] = useState<ProgressData | null>(null);

  useEffect(() => {
    // 仅客户端执行
    loadProgressFromIDB(albumId).then(setProgress);
  }, [albumId]);

  return progress;
}
```

#### `useWindowVirtualizer`

```tsx
// 服务端渲染固定数量的占位元素，客户端 Hydration 后启动虚拟化
function Gallery({ data }: GalleryProps) {
  const isClient = useClientOnly();

  if (!isClient) {
    // SSR: 渲染前 N 个项目的静态 HTML
    return <GalleryStatic items={data.albums.slice(0, 20)} />;
  }

  // Client: 启用虚拟化
  return <GalleryVirtualizer items={data.albums} />;
}
```

#### Zustand Stores

```tsx
// taskStore / downloadStore — 延迟初始化
// Zustand 本身不依赖浏览器 API，但使用它的组件需要标记为客户端组件
// 无需修改 store 本身，只需确保消费组件在客户端挂载
```

#### localStorage（ahooks `useLocalStorageState`）

```tsx
// ThemeToggle / LayoutToggle
// SSR 时使用默认值，客户端 Hydration 后读取 localStorage
// ahooks 的 useLocalStorageState 已内置此逻辑，但需验证 Hydration 一致性
// 可能需要 suppressHydrationWarning
```

### 3.4 Relay Hooks SSR 适配

#### `useLazyLoadQuery` → 路由级预取

当前所有页面组件直接使用 `useLazyLoadQuery`，SSR 下需要改为路由级预取：

```tsx
// src/routes/index.tsx — 改造前
function Gallery() {
  const data = useLazyLoadQuery(GalleryQuery, { first: 20 });
  // ...
}

// src/routes/index.tsx — 改造后
import { preloadQuery } from "react-relay/preloadQuery";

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

**需要改造的路由**:

| 路由文件 | Query | 改造要点 |
|---------|-------|---------|
| `routes/index.tsx` | `GalleryQuery` | 前向分页预取 |
| `routes/search.tsx` | `SearchQuery` | 搜索参数传递 |
| `routes/tags.tsx` | `TagsQuery` | 简单预取 |
| `routes/album/$id.tsx` | `AlbumQuery` | 双向分页参数 |
| `routes/tag/$id.tsx` | `TagAlbumsQuery` | 标签 ID 参数 |

### 3.5 Hydration Mismatch 处理策略

| 场景 | 策略 |
|------|------|
| 主题/布局偏好 | SSR 渲染默认值，客户端 Hydration 后应用真实值 |
| 虚拟化列表 | SSR 渲染静态占位，客户端替换为虚拟化 |
| WebSocket 事件 | SSR 不渲染实时数据，客户端连接后更新 |
| 窗口尺寸 | SSR 使用默认值，客户端获取真实尺寸 |
| 时间格式 | 使用固定时区/格式，避免服务端/客户端时间差 |

### 3.6 验证清单

- [ ] SSR 输出 HTML 无 `window is not defined` 错误
- [ ] Hydration 后无 React mismatch 警告（或已用 `suppressHydrationWarning` 处理）
- [ ] 所有交互功能（mutation、subscription、导航）在 Hydration 后正常
- [ ] 首屏内容在服务端完整渲染
- [ ] 虚拟化列表从静态占位平滑过渡到虚拟滚动

---

## Phase 4: 流式 SSR + Suspense 优化

> **目标**: 使用 React 19 流式渲染 + Suspense 边界，实现渐进式页面加载
> **预计工时**: 2-3 天
> **风险等级**: 中

### 4.1 Suspense 边界划分

```
<RootLayout>
  <Header />                          ← 快速渲染，无数据依赖
  <Suspense fallback={<GallerySkeleton />}>
    <Gallery>                         ← 等待 Relay 预取完成
      <Suspense fallback={<Spinner />}>
        <GalleryVirtualizer />        ← 客户端虚拟化
      </Suspense>
    </Gallery>
  </Suspense>
  <Suspense fallback={null}>          ← 延迟加载，不阻塞页面
    <TaskCenter />                    ← WebSocket 依赖
  </Suspense>
</RootLayout>
```

### 4.2 各路由 Suspense 架构

#### `/` Gallery

```tsx
<Suspense fallback={<GallerySkeleton />}>
  <Gallery queryRef={queryRef}>
    <GalleryClientWrapper>  {/* 'use client' */}
      <GalleryVirtualizer />
    </GalleryClientWrapper>
  </Gallery>
</Suspense>
```

#### `/album/$id` AlbumBrowse

```tsx
<Suspense fallback={<AlbumSkeleton />}>
  <AlbumBrowse queryRef={queryRef}>
    <AlbumBrowseClientWrapper>  {/* 'use client' */}
      <AlbumBrowseVirtualizer />
      <AlbumEditSidebar />
    </AlbumBrowseClientWrapper>
  </AlbumBrowse>
</Suspense>
```

#### `/tags` TagsManagement

```tsx
<Suspense fallback={<TagsSkeleton />}>
  <TagsManagement queryRef={queryRef}>
    <TagsClientWrapper>  {/* 'use client' */}
      <TagSelector />
      <AddTagButton />
    </TagsClientWrapper>
  </TagsManagement>
</Suspense>
```

### 4.3 Skeleton 组件

为每个路由创建轻量级 Skeleton：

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

### 4.4 流式渲染优化

**文件**: `src/entry-server.tsx`（更新）

```tsx
export async function render(url: string, res: ServerResponse) {
  const relayEnvironment = createRelayServerEnvironment();
  const memoryHistory = createMemoryHistory({ initialEntries: [url] });
  const router = createRouter({ routeTree, history: memoryHistory });

  // 不等待所有数据加载，直接开始流式渲染
  // Suspense 边界会自动处理数据未就绪的部分
  const stream = renderToPipeableStream(
    <ErrorBoundary>
      <RelayEnvironmentProvider environment={relayEnvironment}>
        <RouterProvider router={router} />
      </RelayEnvironmentProvider>
    </ErrorBoundary>,
    {
      bootstrapModules: ["/src/entry-client.tsx"],
      onShellReady() {
        res.setHeader("content-type", "text/html");
        stream.pipe(res);
      },
      onShellError(error) {
        console.error("Shell error:", error);
        res.status(500).send("<h1>Server Error</h1>");
      },
      onError(error) {
        console.error("Stream error:", error);
      },
    },
  );
}
```

### 4.5 Relay Store 序列化优化

```tsx
// 仅序列化当前路由需要的数据，避免传输过多
function serializeRelayStore(environment: Environment, queryNames: string[]) {
  const store = environment.getStore();
  const source = store.getSource();

  // 过滤只包含当前路由相关的记录
  const records: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source.toJSON())) {
    if (isRelevantRecord(key, queryNames)) {
      records[key] = value;
    }
  }
  return JSON.stringify(records);
}
```

### 4.6 性能指标

| 指标 | CSR 基线 | SSR 目标 |
|------|---------|---------|
| FCP (First Contentful Paint) | ~1.5s | < 0.5s |
| LCP (Largest Contentful Paint) | ~2.5s | < 1.0s |
| TTI (Time to Interactive) | ~3.0s | ~2.0s |
| SEO 可索引性 | 无 | 完整 |

### 4.7 验证清单

- [ ] 流式渲染正常工作，页面逐步呈现
- [ ] Suspense fallback 在数据加载期间正确显示
- [ ] Skeleton 组件样式与实际内容布局匹配
- [ ] Relay Store 序列化数据量合理（< 100KB）
- [ ] 首屏渲染速度明显提升（对比 CSR 基线）
- [ ] 长列表页面的流式渲染不会阻塞其他 Suspense 边界

---

## Phase 5: RSC 渗透

> **目标**: 逐步将纯展示组件下沉为 Server Component，引入 Server Actions 简化 mutations
> **预计工时**: 持续演进，初始 3-5 天
> **风险等级**: 高（Relay + RSC 生态不成熟）

### 5.1 前置条件

- Phase 1-4 完成且稳定运行
- 确认 TanStack Start 或自建 RSC 方案的可行性
- 评估 Relay + RSC 的兼容性（这是最大风险点）

### 5.2 框架选择

| 方案 | 优势 | 劣势 | 推荐度 |
|------|------|------|--------|
| **TanStack Start** | 与现有路由无缝集成，Vite 原生 | Beta 阶段，API 可能变 | ⭐⭐⭐⭐ |
| **Next.js App Router** | RSC 生态最成熟 | 需要迁移路由系统，放弃 TanStack Router | ⭐⭐ |
| **自建 Vite RSC** | 完全可控 | 工程量巨大，需自己实现 RSC 协议 | ⭐ |

**推荐**: 等待 TanStack Start 稳定后迁移。如果急需 RSC，可先在自建 SSR 基础上手动实现部分 RSC 特性。

### 5.3 组件 Server/Client 边界

```
┌─────────────────────────────────────────────────────────┐
│ Server Components (默认)                                 │
│                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ GalleryPage  │  │ AlbumPage    │  │ TagsPage     │  │
│  │ (数据预取)    │  │ (数据预取)    │  │ (数据预取)    │  │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  │
│         │                 │                  │          │
│  ┌──────┴───────┐  ┌──────┴───────┐  ┌──────┴───────┐  │
│  │ AlbumCard    │  │ AlbumHeader  │  │ TagBadge     │  │
│  │ (纯展示)     │  │ (纯展示)     │  │ (纯展示)     │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
│                                                         │
│  ┌──────────────┐  ┌──────────────┐                     │
│  │ Timestamp    │  │ AlbumImage   │                     │
│  │ (纯展示)     │  │ (纯展示)     │                     │
│  └──────────────┘  └──────────────┘                     │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│ Client Components ('use client')                         │
│                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ Virtualizer  │  │ TaskCenter   │  │ Header       │  │
│  │ (DOM 滚动)   │  │ (WebSocket)  │  │ (导航交互)    │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
│                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ ThemeToggle  │  │ TagSelector  │  │ AddAlbumBtn  │  │
│  │ (localStorage)│  │ (mutation)   │  │ (mutation)   │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
│                                                         │
│  ┌──────────────┐  ┌──────────────┐                     │
│  │ AlbumEdit    │  │ SearchInput  │                     │
│  │ (mutation)   │  │ (交互)       │                     │
│  └──────────────┘  └──────────────┘                     │
└─────────────────────────────────────────────────────────┘
```

### 5.4 Relay + RSC 数据获取策略

**核心原则**: 保留 Relay 作为数据层，RSC 作为渲染层

```tsx
// Server Component — 数据预取
// src/routes/index.tsx (RSC)
import { fetchQuery } from "relay-runtime";
import { createRelayServerEnvironment } from "@/relay/RelayServerEnvironment";
import { GalleryClient } from "@/components/GalleryClient";
import type { GalleryQuery } from "@/__generated__/GalleryQuery.graphql";

export default async function GalleryPage() {
  const env = createRelayServerEnvironment();
  const data = await fetchQuery<GalleryQuery>(env, GalleryQuery, {
    first: 20,
  }).toPromise();

  return <GalleryClient initialData={data} />;
}
```

```tsx
// Client Component — 交互 + 分页
// src/components/GalleryClient.tsx
"use client";

import { usePaginationFragment } from "react-relay";
import { GalleryVirtualizer } from "./GalleryVirtualizer";

export function GalleryClient({ initialData }: { initialData: GalleryQuery$data }) {
  const { data, loadNext } = usePaginationFragment(/* ... */);
  return <GalleryVirtualizer albums={data} onLoadMore={() => loadNext(20)} />;
}
```

### 5.5 Server Actions 替代简单 Mutations

适用于**不需要乐观更新**的 mutations：

```tsx
// src/actions/album.ts
"use server";

import { revalidate } from "@tanstack/react-router"; // 或对应框架 API
import { graphQLClient } from "@/lib/graphql-client";

export async function addAlbum(url: string) {
  await graphQLClient.mutate({
    mutation: AddAlbumDoc,
    variables: { url },
  });
  revalidate("/"); // 触发 Gallery 页面重新获取数据
}

export async function deleteAlbum(id: string) {
  await graphQLClient.mutate({
    mutation: DeleteAlbumDoc,
    variables: { id },
  });
  revalidate("/");
}
```

**保留 Relay Mutation 的场景**:
- 需要乐观更新（optimistic updater）的操作
- 需要实时反馈的交互（标签添加/移除）
- WebSocket 订阅驱动的更新（任务状态）

### 5.6 RSC 渐进迁移顺序

```
第 1 步: 纯展示组件下沉
  - Timestamp → Server Component
  - AlbumImage → Server Component（不带懒加载部分）
  - TagBadge → Server Component

第 2 步: 页面级数据预取
  - Gallery 页面 → Server Component + fetchQuery
  - AlbumBrowse 页面 → Server Component + fetchQuery
  - TagsManagement 页面 → Server Component + fetchQuery

第 3 步: Server Actions
  - addAlbum → Server Action（简单 mutation）
  - deleteAlbum → Server Action
  - createTag / deleteTag → Server Action

第 4 步: 复杂交互保留客户端
  - TaskCenter → 永远是 Client Component
  - AlbumEditSidebar → 永远是 Client Component
  - 虚拟化列表 → 永远是 Client Component
```

### 5.7 验证清单

- [ ] Server Component 正确渲染，无客户端 JS 发送
- [ ] Client/Server 边界清晰，无序列化错误
- [ ] Relay fragment 在 Server Component 中通过 props 传递正常
- [ ] Server Actions 执行后页面正确 revalidate
- [ ] WebSocket 订阅在 RSC 架构下正常工作
- [ ] 分页加载（客户端）与初始数据（服务端）衔接无断点

---

## 风险与缓解

| 风险 | 等级 | 缓解措施 |
|------|------|---------|
| Relay + SSR hydration 数据不一致 | 高 | 严格的序列化/反序列化测试，对比服务端/客户端渲染输出 |
| Hydration mismatch 导致全页面 re-render | 高 | 精确控制客户端/服务端渲染边界，使用 `suppressHydrationWarning` |
| WebSocket 在 SSR 场景下的生命周期管理 | 中 | 确保 subscription 仅在客户端挂载，服务端不创建 WebSocket 连接 |
| TanStack Router SSR 支持不完善 | 中 | 跟踪官方进展，必要时贡献 PR 或采用 workaround |
| Relay + RSC 生态不成熟 | 高 | 保留 Relay 作为数据层，RSC 仅用于渲染层；准备 fallback 方案 |
| 虚拟化列表 SSR 空白 | 中 | 渲染静态占位内容，客户端 Hydration 后替换 |
| 开发体验下降（SSR 调试困难） | 中 | 添加 SSR 专用错误页面和日志，使用 React DevTools 的 SSR 支持 |

---

## 时间估算

| Phase | 工时 | 依赖 |
|-------|------|------|
| Phase 1: 路由改造 | 1 天 | 无 |
| Phase 2: SSR 基础设施 | 3-4 天 | Phase 1 |
| Phase 3: 客户端代码隔离 | 2-3 天 | Phase 2 |
| Phase 4: 流式 SSR | 2-3 天 | Phase 3 |
| Phase 5: RSC 渗透 | 3-5 天（初始）+ 持续 | Phase 4 |
| **总计** | **11-16 天** | — |

---

## 回滚策略

每个 Phase 完成后创建 Git tag：

```
git tag ssr-phase-1  # 路由改造完成
git tag ssr-phase-2  # SSR 基础设施完成
git tag ssr-phase-3  # 客户端代码隔离完成
git tag ssr-phase-4  # 流式 SSR 完成
git tag ssr-phase-5  # RSC 渗透完成
```

任何 Phase 出现无法解决的问题，可回滚到上一个 tag 的状态。同时保留 `dev:csr` 命令作为 CSR 开发模式的后备。
