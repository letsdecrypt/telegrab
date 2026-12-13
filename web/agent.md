# TeleGrab Web — Agent 开发指南

## 项目定位

telegrab 的浏览器前端（monorepo `web/`），纯 CSR SPA：React 19 + Relay 21 + TanStack Router + Tailwind v4 + shadcn/ui，Vite 构建静态产物。数据全部来自同源 GraphQL（`/graphql`，订阅走 WebSocket）。

## 开发环境启动

```bash
pnpm install       # 安装依赖
pnpm relay         # 编译 GraphQL 查询（必须，否则类型缺失）
pnpm dev           # Vite 开发服务器（/graphql、/resource 代理到本地后端）
```

**注意**:
- 修改任何 GraphQL 查询/片段后，需运行 `pnpm relay` 重新生成 `__generated__/` 下的类型文件；开发时可用 `pnpm relay:watch`。
- 本地后端默认 `http://127.0.0.1:9000`，可用 `TELEGRAB_API` 覆盖代理目标。

## 构建与检查

```bash
pnpm build         # relay-compiler → tsc -b → vite build（静态产物 dist/）
pnpm preview       # 本地预览构建产物
pnpm lint          # ESLint
pnpm lint:fix      # Prettier 格式化 src/
```

## 项目结构约定

```
src/
├── entry-client.tsx       # 入口（createRoot）
├── App.tsx                # 根组件（RelayEnvironmentProvider + Router）
├── routes/                # TanStack Router 文件路由（自动生成 routeTree.gen.ts）
├── components/
│   ├── ui/                # shadcn/ui 原语组件（勿手动修改，用 CLI 管理）
│   ├── skeletons/         # 加载态骨架屏
│   ├── client/            # 客户端交互组件（虚拟化、WebSocket）
│   └── __generated__/     # Relay 生成的组件类型
├── hooks/                 # 自定义 hooks（含 __generated__/）
├── stores/                # Zustand 客户端状态（taskStore / downloadStore）
├── relay/
│   └── RelayEnvironment.ts # 单例 Environment（HTTP + graphql-ws）
├── contexts/              # React Context
├── constants.ts / utils.ts
└── global.css             # Tailwind v4 主题 + shadcn 变量
```

## 数据获取

- **查询**：组件内 `useLazyLoadQuery` + 片段组合（`useFragment`）；路由 loader 预取为可选项，非必需
- **分页**：`usePaginationFragment` + `@connection`（Gallery 前向、AlbumBrowse 双向）
- **变更**：`useMutation` + `updater` 乐观更新（`ConnectionHandler.createEdge` / `insertEdgeBefore` 等）
- **订阅**：`useSubscription` + `graphql-ws`（任务事件，`RelayEnvironment.ts` 已配置指数退避重连）
- 服务端状态一律放 Relay store；临时 UI 状态用 Zustand 或组件 state

## 编码规范

### Relay
- 查询与片段与组件共置（同文件定义）
- 使用 Relay 生成的类型，不手写与 schema 重复的接口
- `__generated__/` 由编译器管理，禁止手动编辑
- Mutation 必须配置 `updater`；简单场景也保持一致

### 路由
- 文件路由放 `src/routes/`，参数用 `Route.useParams()`、搜索参数用 `Route.useSearch()`
- 不手动编辑 `routeTree.gen.ts`
- Browser History；生产环境需配 SPA fallback（`try_files {path} /index.html`），否则深链刷新 404

### 状态管理
- 服务端状态 → Relay；客户端临时状态 → Zustand；持久化偏好 → localStorage（ahooks）或 IndexedDB（progressStore，阅读进度）
- 大列表渲染必须用 `@tanstack/react-virtual`（Gallery 行级、AlbumBrowse 项级）

### 样式
- Tailwind v4 工具类 + shadcn/ui；主题变量在 `src/global.css`（oklch）
- 禁止行内 `style={{}}` 处理核心样式；禁止硬编码颜色/间距
- shadcn 组件用 `npx shadcn@latest add <component>` 管理

### 组件
- 函数式组件 + Hooks；TypeScript 严格模式，禁止 `any`
- 需要外部 ref 的组件用 `React.forwardRef`

## 关键操作步骤

### 添加新页面
1. `src/routes/` 下建路由文件（TanStack Router 约定，dev 时自动生成 routeTree）
2. 需要 header 注入用 `useHeaderContext`
3. 大列表用 `@tanstack/react-virtual` 虚拟化
4. 运行 `pnpm relay`（若新增了查询/片段）

### 添加新 GraphQL 查询
1. 组件内定义 `graphql` 模板查询/片段
2. `pnpm relay` 生成类型
3. 组件内 `useLazyLoadQuery` / `useFragment` 消费

### 添加新 Mutation
1. 定义 mutation + `updater` 乐观更新
2. `pnpm relay` 生成类型
3. 成功后按需更新本地 store / toast

## 注意事项

- **Relay 编译是前置条件**：clone 后首次必须先 `pnpm relay`
- **Prettier 排除**：`__generated__/`、`routeTree.gen.ts` 不参与格式化
- **防重复入队**：`downloadStore` 以 Set 跟踪已入队 ID（`useEnqueueTask` 内检查）
- **schema 同步**：`schema.graphql` 为后端导出拷贝，后端 schema 变更后需同步并重跑 `pnpm relay`
- **无测试框架**：项目当前未配置测试

> AI生成
