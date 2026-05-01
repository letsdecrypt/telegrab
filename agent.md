# TeleGrab Relay — Agent 开发指南

## 项目定位

TeleGrab Relay 是 telegra.ph 图集浏览器前端，使用 Relay + GraphQL + TanStack Router + shadcn/ui 构建。

## 开发环境启动

```bash
pnpm install       # 安装依赖
pnpm relay         # 编译 GraphQL 查询（必须，否则类型缺失）
pnpm dev           # 启动开发服务器
```

**注意**: 修改任何 GraphQL 查询/片段后，需运行 `pnpm relay` 重新生成 `__generated__/` 下的类型文件。开发时可用 `pnpm relay:watch` 自动编译。

## 构建与检查

```bash
pnpm build         # relay → tsc → vite build（完整构建流水线）
pnpm lint          # ESLint
pnpm lint:fix      # Prettier 格式化 src/
```

## 项目结构约定

```
src/
├── routes/              # TanStack Router 文件路由（自动生成 routeTree.gen.ts）
├── components/          # 业务组件
│   └── ui/              # shadcn/ui 原语组件（勿手动修改，用 CLI 管理）
├── hooks/               # 自定义 Hooks
│   └── __generated__/   # Relay 生成的 Hook 类型
├── stores/              # Zustand 客户端状态
├── relay/               # Relay Environment 配置
├── contexts/            # React Context
├── constants.ts         # 共享常量
├── utils.ts             # 工具函数
└── global.css           # Tailwind v4 主题 + shadcn 变量
```

## 编码规范

### Relay 使用

- **查询与片段必须与组件共置**：每个组件的 GraphQL 片段定义在同一文件中
- **使用 Relay 生成的类型**，不要手动定义与 schema 重复的接口
- **Mutation 必须配置 `updater`**：使用 `ConnectionHandler.createEdge` / `insertEdgeBefore` 等进行乐观更新
- **分页使用 `@connection` 指令**：Gallery 前向分页，AlbumBrowse 双向分页
- **`__generated__/` 目录由编译器管理，禁止手动编辑**

### 路由

- 使用 TanStack Router 文件路由，路由文件放在 `src/routes/`
- 路由参数通过 `Route.useParams()` 获取
- 搜索参数通过 `Route.useSearch()` 获取
- **不要手动编辑 `routeTree.gen.ts`**，它由 `@tanstack/router-plugin` 自动生成

### 状态管理

- **服务端状态** → Relay store（查询、分页、mutation、subscription）
- **客户端临时状态** → Zustand（taskStore、downloadStore）
- **持久化偏好** → localStorage（ahooks useLocalStorageState）或 IndexedDB（progressStore）
- **组件局部状态** → React useState/useReducer

### 样式

- 使用 **Tailwind CSS v4** 工具类 + **shadcn/ui** 组件
- 主题变量定义在 `src/global.css`（oklch 色彩空间）
- **禁止**行内 `style={{}}` 处理核心样式
- **禁止**硬编码颜色/间距值，使用 Tailwind token 或 CSS 变量

### 组件

- 使用 **函数式组件 + Hooks**
- 所有组件使用 **TypeScript**，禁止 `any`
- 需要外部 ref 访问的组件使用 `React.forwardRef`
- shadcn/ui 组件通过 `npx shadcn@latest add <component>` 管理，勿手动修改 `ui/` 目录

### 虚拟列表

- 大列表渲染必须使用 `@tanstack/react-virtual`
- Gallery 使用行级虚拟化 + 响应式列数
- AlbumBrowse 使用项级虚拟化 + 横/纵布局切换

## 关键模式

### 添加新页面

1. 在 `src/routes/` 下创建路由文件（遵循 TanStack Router 文件路由约定）
2. 运行 `pnpm dev` 自动生成 `routeTree.gen.ts`
3. 如需在 Header 中注入内容，使用 `useHeaderContext`

### 添加新 GraphQL 查询

1. 在组件中定义 `graphql` 标签模板查询/片段
2. 运行 `pnpm relay` 生成类型
3. 使用 `useLazyLoadQuery` / `usePaginationFragment` / `useFragment` 获取数据

### 添加新 Mutation

1. 定义 mutation 并配置 `updater` 函数进行 Relay store 乐观更新
2. 使用 `ConnectionHandler` 操作连接（添加/删除边）
3. 运行 `pnpm relay` 生成类型

### 添加新 WebSocket 订阅

1. 在 `useTaskSubscription` 或新 hook 中定义 `graphql` subscription
2. 在 `RelayEnvironment.ts` 中确认 WebSocket 配置正确
3. 在 subscription 的 `updater` 中更新 Relay store 或 Zustand store

## 注意事项

- **无测试框架**：项目当前未配置测试
- **开发代理**：`/graphql` 和 `/resource` 代理至 `https://telegrab.o0x0o.cn`，需后端可达
- **Relay 编译是前置条件**：clone 后首次运行必须先 `pnpm relay`，否则 TypeScript 会报类型错误
- **Prettier 排除**：`__generated__/` 和 `routeTree.gen.ts` 已排除格式化，不要手动修改
- **WebSocket 重连**：Relay Environment 配置了指数退避重连（最大 30s），无需手动处理
- **防重复入队**：`downloadStore` 以 Set 跟踪已入队 ID，`useEnqueueTask` 会检查避免重复请求
