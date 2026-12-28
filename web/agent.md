# TeleGrab Web — Agent 开发指南

## 项目定位

telegrab 的浏览器前端（monorepo `web/`），纯 CSR SPA：React 19 + Relay 21 + TanStack Router + Vite 8 + 自研 `animal-island` 组件库。数据全部来自同源 GraphQL（`/graphql`，订阅走 WebSocket `/graphql/ws`）。

> 旧 shadcn/Radix/Tailwind/sonner/lucide/Geist 已全部移除；不要重新引入这些依赖或 `src/components/ui/`。

## 开发环境启动

```bash
pnpm install --frozen-lockfile   # 安装依赖
pnpm relay                       # 编译 GraphQL 查询（必须，否则类型缺失）
pnpm dev                         # Vite 开发服务器（/graphql、/resource 代理到本地后端）
```

**注意**:
- 修改任何 GraphQL 查询/片段后，需运行 `pnpm relay` 重新生成 `__generated__/` 下的类型文件；开发时可用 `pnpm relay:watch`。
- 后端 schema 变更后，在仓库根目录运行 `./scripts/sync-schema.sh --relay` 同步 `web/schema.graphql` 并重新生成 Relay 产物；不要手改 `schema.graphql`。
- 本地后端默认 `http://127.0.0.1:9000`，可用 `TELEGRAB_API` 覆盖代理目标。
- `animal-island` 三包在 `package.json` 中精确锁定（当前 `1.0.0-alpha.0`），不要保存 `/mnt/...` 本机路径。本地联调使用临时 `pnpm link` / tarball，不提交本地路径。

## 构建与检查

```bash
pnpm build         # relay-compiler --validate → tsc -b → vite build（静态产物 dist/）
pnpm preview       # 本地预览构建产物
pnpm lint          # ESLint（零 error/warning，CI 已强制）
pnpm lint:fix      # Prettier 格式化 src/
```

## 项目结构约定

```
src/
├── entry-client.tsx       # 入口（createRoot + Hash History Router）
├── App.tsx                # 根组件（RelayEnvironmentProvider + ErrorBoundary）
├── routes/                # TanStack Router 文件路由（自动生成 routeTree.gen.ts）
│   ├── index.tsx          # 画廊 /
│   ├── album/$id.tsx      # 阅读器 /album/$id
│   ├── search.tsx / tags.tsx / tag/$id.tsx / favorites.tsx
│   ├── import.tsx / tasks.tsx / duplicates.tsx
│   ├── stats.tsx / health.tsx / settings.tsx
│   └── admin/albums.tsx   # 管理员全量列表 albumList
├── components/            # 业务组件 + 同目录 __generated__/（Relay 类型）
├── contexts/              # HeaderContext（向 Header 注入操作区）
├── hooks/                 # useEnqueueTask / useTaskSubscription / useBidirectionalLoad 等
├── stores/                # Zustand：taskStore / downloadStore / favoritesStore / progressStore / adminTokenStore
├── relay/
│   └── RelayEnvironment.ts # 单例 Environment（HTTP + graphql-ws，指数退避重连）
├── graphql/               # fragments.ts + __generated__/
├── lib/                   # icons.tsx（图标适配）、notify.ts（Notification 适配）、utils.ts
├── styles/
│   └── animal-theme.css   # light/dark token 覆盖、.animal-textarea 本地缺口适配
├── constants.ts / utils.ts
└── global.css             # 应用 base reset + 自有布局 CSS（基于 --animal-* token）
```

## 数据获取

- **查询**：组件内 `useLazyLoadQuery` + 片段组合（`useFragment`）；路由 loader 预取为可选项，非必需
- **分页**：`albums` 使用 `usePaginationFragment` + `@connection`（Gallery 前向、AlbumBrowse 双向）；`albumSearch`/`albumList` 使用服务端 offset 分页
- **变更**：`useMutation` + `updater` 乐观更新（`ConnectionHandler.createEdge` / `insertEdgeBefore` 等）
- **订阅**：`useSubscription` + `graphql-ws`（任务事件，字段名 `events: TaskEvent!`）
- **命名**：GraphQL 统一使用 `albumId` / `albumList`；不要再引入 `docId`。`utils.ts` 的 `generateDocPath`/`docPath` 属于存储路径工具历史命名，可选统一改名但尚未执行
- 服务端状态一律放 Relay store；临时 UI 状态用 Zustand 或组件 state

## 编码规范

### Relay
- 查询与片段与组件共置（同文件定义）
- 使用 Relay 生成的类型，不手写与 schema 重复的接口
- `__generated__/` 由编译器管理，禁止手动编辑
- Mutation 必须配置 `updater`；简单场景也保持一致
- Relay operation 命名符合 `eslint-plugin-relay` 规则；新增 GraphQL 文档后运行 `pnpm relay` 与 `pnpm lint`

### 路由
- 文件路由放 `src/routes/`，参数用 `Route.useParams()`、搜索参数用 `Route.useSearch()`
- 不手动编辑 `routeTree.gen.ts`
- 使用 Hash History（`createHashHistory()`，URL 形如 `/#/album/...`）；旧文档中的 Browser History 描述已过时

### 状态管理
- 服务端状态 → Relay；客户端临时状态 → Zustand；持久化偏好 → localStorage（ahooks）或 IndexedDB（progressStore，阅读进度）
- 大列表渲染必须用 `@tanstack/react-virtual`（Gallery 行级、AlbumBrowse 项级）

### 样式与组件库
- UI 使用 `@animal-island/react` 组件 + `@animal-island/styles/animal.css` + `--animal-*` token；不再使用 Tailwind/shadcn/Radix
- 禁止行内 `style={{}}` 处理核心样式；禁止硬编码颜色/间距（现有动态尺寸/图片缩放等少量 style 除外）
- 主题：`ThemeToggle` / `SettingsPage` 写入 `html[data-theme="dark"|"light"]` 并保留 `.dark`/`.light` 兼容类；深色 token 在 `src/styles/animal-theme.css`
- 图标：统一从 `@/lib/icons` 导入旧语义名（本地映射到 `@animal-island/react-icons`）；新图标直接导入 `@animal-island/react-icons` 或扩展映射表
- 通知：统一使用 `@/lib/notify` 的 `toast.*`（内部委托 animal-island `Notification`）
- 本地缺口（已记录到 animal-island `docs/ADOPTION-FEEDBACK.md`）：
  - 无 `Textarea`：使用 `.animal-textarea` 原生 `<textarea>`
  - 无独立 `Label`：使用原生 `<label>` + `htmlFor`
  - 无内置深色主题：使用 `animal-theme.css` 覆盖 token
  - `Modal` 默认 `typewriter=true`：表单/业务弹窗必须传 `typewriter={false}`
  - `Select` 无多选：用 `Checkbox` 列表 + 本地搜索/筛选；`Badge` 角标 ≠ `Tag` 标签
- 不要新增 `components/ui` 第二套组件库；本地缺口 wrapper 保持最小并记录在验证文档

### 组件
- 函数式组件 + Hooks；TypeScript 严格模式，禁止 `any`
- 优先使用 `@animal-island/react` 现有组件；React 19 中 ref 是普通 prop，通常不需要 `forwardRef`

## 关键操作步骤

### 添加新页面
1. `src/routes/` 下建路由文件（TanStack Router 约定，dev 时自动生成 routeTree）；Route id 与生成路径一致（如 `admin/albums.tsx` → `/admin/albums`）
2. 需要 header 注入用 `useHeader().setHeaderContent`
3. 大列表用 `@tanstack/react-virtual` 虚拟化
4. 运行 `./scripts/sync-schema.sh --relay`（若新增/修改了 GraphQL 查询/片段或后端 schema）
5. 必要时在 `Header.tsx` 导航增加入口

### 添加新 GraphQL 查询
1. 组件内定义 `graphql` 模板查询/片段
2. `pnpm relay` 生成类型
3. 组件内 `useLazyLoadQuery` / `useFragment` 消费

### 添加新 Mutation
1. 定义 mutation + `updater` 乐观更新
2. `pnpm relay` 生成类型
3. 成功后按需更新本地 store / toast（`@/lib/notify`）
4. 后端开启 `auth.admin_token` 时 mutation 需带 `X-Admin-Token`（Settings 页可配置）

## 注意事项

- **Relay 编译是前置条件**：clone 后首次必须先 `pnpm relay`
- **Prettier 排除**：`__generated__/`、`routeTree.gen.ts` 不参与格式化
- **防重复入队**：`downloadStore` 以 Set 跟踪已入队 ID（`useEnqueueTask` 内检查）
- **schema 同步**：`schema.graphql` 为后端导出拷贝，后端 schema 变更后需运行 `./scripts/sync-schema.sh --relay`
- **无测试框架**：项目当前未配置前端单元/E2E 测试；CI 目前执行冻结安装、`pnpm relay`、`pnpm lint`、`pnpm build`
- **Dead 状态**：后端 worker 已有 Dead 状态，但 GraphQL 暂映射为 `FAILED`，前端 TaskStatus 尚未暴露 `DEAD`
