# DFE 前端改造方案

> **实施状态（2026-12-28）**：`docId → albumId`、`albumList` + `AdminAlbums` + `/admin/albums` 路由、`schema.graphql`/Relay 同步、animal-island 全量 UI 重写均已完成；`web/src/components/ui/*` 与 shadcn/Radix/Tailwind/Geist/sonner/lucide 已移除。**未执行项**：可选的 `generateDocPath → generateAlbumPath` 改名（`utils.ts`/`docPath` 仍保留原名称）。本文档以下章节保留改造前的分析过程，实际 API 与页面实现以 `web/schema.graphql`、`web/src/components/AdminAlbums.tsx` 与 `web/agent.md` 为准。
>
> 本文档定义 telegrab 前端（`web/`）随 DFE 后端改造的同步调整方案。
> 依赖后端 `dfe-business-model.md` 和 `dfe-naming-conventions.md` 完成；栈为 React 19 + Vite + Relay + TanStack Router（**不是 React Router**）。
>
> **UI 组件库重写**：前端计划使用自研组件库 `animal-island`（`@animal-island/react` + `@animal-island/react-icons` + `@animal-island/styles`）重写全部 UI，并验证组件库能力。组件映射、缺口清单、分阶段重写与验证矩阵见 `animal-island-ui-rewrite.md`。本文档继续负责 API/schema/路由/命名改造；两套工作可并行准备，但建议先完成 schema 同步再分阶段替换 UI。

## 1. 改造影响面

| # | 影响 | 文件 | 工作量 | 依赖 |
|---|---|---|---|---|
| 1 | `doc → album` 命名（GraphQL 字段 `docId → albumId`） | `Duplicates.tsx`、`BulkImport.tsx` + 全部 Relay `__generated__` | 小 | 后端 schema 先改 + `web/schema.graphql` 同步 |
| 2 | 路径工具命名 `generateDocPath → generateAlbumPath`（可选，若统一命名） | `utils.ts`、`Gallery.tsx`、`Album.tsx`、`AlbumBrowse.tsx`；prop 消费者 `AlbumImage.tsx`、`ThumbnailStrip.tsx`、`AlbumBrowse.tsx` | 小 | 无后端依赖，可与 #1 同 PR |
| 3 | 新增 `albumList` API（管理员全量列表） | 后端 resolver + `schema.graphql`；前端新增 `AdminAlbums.tsx` + 路由 + 导航 | 中 | 后端 `albumList` resolver 先实现并通过 schema sync |
| 4 | GraphQL schema 同步与 Relay 重新生成 | `web/schema.graphql`、`__generated__`、`tsc` | 小 | 后端 schema 导出（`scripts/sync-schema.sh --relay`） |
| 5 | **UI 组件层重写为 animal-island** | `src/components/ui/*`（删除 shadcn）、31 个业务组件视图层、`global.css`/主题/图标/通知 | **大（分阶段）** | 组件库 alpha 包接入；见 `animal-island-ui-rewrite.md` |

**不需要改的部分**：

| 前端模块 | 为什么不需要改 |
|---|---|
| Relay 环境（`RelayEnvironment.ts`） | GraphQL endpoint 仍为 `/graphql`，WS `/graphql/ws`，fetch/subscription 逻辑不变 |
| 任务订阅（`useTaskSubscription`） | subscription 字段仍是 `events: TaskEvent!`（文档旧称 `taskEvents` 是错误的；现有前端已按 `events` 实现则无需改；如后端新增 Dead 状态则需扩展 TaskStatus 联合类型） |
| 懒加载（`useEnqueueTask` + `useBidirectionalLoad`） | mutation 输入仍是 `enqueueTask(input:{id})`（无 taskType 字段），不涉及 doc/album 命名 |
| 图片/CBZ 服务 | `/resource/pic/`、`/resource/cbz/` REST 保留；`generatePicUrl` 不变；但 `docPath` prop 若改名需同步（见 §2.1） |
| 现有 GraphQL mutation 名称 | **保持现状**：`addAlbum`、`addAlbums`、`enqueueAlbums`、`enqueueTask`、`cleanupCompleted`、`retryTask`、`cancelTask` 等；当前**没有 `archiveAlbum`、`importAlbum`、`clearCompletedTasks`**。除非后端单独做破坏式改名，否则前端不需要凭空改这些 mutation |
| 路由框架/已路由结构 | TanStack Router 保持，不改成 React Router；只新增 admin 路由 |
| 状态管理 | zustand stores（`downloadStore`、`taskStore`、`favoritesStore` 等）结构不变；若引入 Dead 状态需扩展任务类型/统计 |
| OPDS | 前端不涉及 OPDS |

## 2. doc → album 命名

### 2.1 `generateDocPath` → `generateAlbumPath`（可选，未执行）

```ts
// web/src/utils.ts
// 当前
export function generateDocPath(album: { url: string }) {
  const pp = album.url.split("/");
  return last(pp);
}

// 改为（仅函数改名；也可保留函数名只做内部语义说明，但建议统一）
export function generateAlbumPath(album: { url: string }) {
  const pp = album.url.split("/");
  return last(pp);
}
```

实际调用关系（已核对当前代码）：
- **直接调用 `generateDocPath` 的文件只有 3 个**：
  - `Gallery.tsx`（`const docPath = generateDocPath(...)`）
  - `Album.tsx`（`const docPath = generateDocPath(...)`）
  - `AlbumBrowse.tsx`（`const docPath = generateDocPath(...)`，并在内部多次传递）
- **通过 prop 接收 `docPath` 的文件**：
  - `AlbumBrowse.tsx`（内部 `PreloadImage`/子组件）
  - `AlbumImage.tsx`（`src={`/resource/pic/${docPath}/...`}`，旧文档漏列）
  - `ThumbnailStrip.tsx`（接收 `docPath` prop；它**不是**直接调用 `generateDocPath`）
- 若只重命名函数，改 3 个直接调用方即可；若同时把变量/prop `docPath` 统一改为 `albumPath`，则上述 6 个文件全部同步修改，避免遗漏 `AlbumImage.tsx`。

| 文件 | 当前 | 改为 |
|---|---|---|
| `Gallery.tsx` | `generateDocPath` / `docPath` | `generateAlbumPath` / `albumPath`（或保留变量名，最小改动） |
| `Album.tsx` | `generateDocPath` / `docPath` | 同上 |
| `AlbumBrowse.tsx` | `generateDocPath` / `docPath` prop | 同上 |
| `AlbumImage.tsx` | `docPath` prop | 若 prop 改名则同步 |
| `ThumbnailStrip.tsx` | `docPath` prop | 若 prop 改名则同步 |

### 2.2 GraphQL 字段 `docId` → `albumId`

迁移前 `web/schema.graphql` 中 `Album.docId: Int!` 与 **`Image.docId: String!`（父 Album 的 Global ID）** 暴露 `docId`；迁移后 schema 已切换为 `Album.albumId` / `Image.albumId`（无 deprecated 别名），Relay 已重新生成所有 `__generated__` 文件。

受影响文件（非生成代码）：
- **`Duplicates.tsx`**：
  ```tsx
  // 当前
  aria-label={`select album ${album.docId} for deletion`}
  doc {album.docId}
  // 改为
  aria-label={`select album ${album.albumId} for deletion`}
  album {album.albumId}
  ```
- **`BulkImport.tsx`**：
  ```tsx
  // 当前类型
  added: readonly { readonly id: string; readonly docId: number; readonly url: string }[];
  duplicated: readonly { readonly id: string; readonly docId: number; readonly url: string }[];
  // 改为
  added: readonly { readonly id: string; readonly albumId: number; readonly url: string }[];
  duplicated: readonly { readonly id: string; readonly albumId: number; readonly url: string }[];

  // 当前 UI
  <Badge variant="outline">doc {a.docId}</Badge>
  // 改为
  <Badge variant="outline">album {a.albumId}</Badge>
  ```
- 所有包含 `docId` 的 `__generated__` 文件由 `pnpm relay` 重新生成，不手改。
- **不做 midway deprecated 别名**：后端开发阶段保持现有 `docId` 字段不变；等前端重写阶段，一次性同步更新后端 GraphQL schema（`Album.docId`/`Image.docId` → `albumId`）、`web/schema.graphql`、Relay 生成物和前端组件。前端一步到位切换，不保留 `docId` 兼容窗口。

### 2.3 依赖链（修正版）

```
后端 entity Doc → Album，DB 迁移 doc_id → album_id
  → GraphQL schema: Album.docId → albumId
  → 运行 scripts/sync-schema.sh（或 export-schema）更新 web/schema.graphql
  → 前端 pnpm relay 重新生成所有 __generated__（relay-compiler 读取 ./schema.graphql）
  → 修改 Duplicates.tsx / BulkImport.tsx 中 docId → albumId
  → pnpm build（relay-compiler --validate && tsc -b && vite build）通过
  → CI server schema sync check + web Relay compile/build 通过
```

**注意**：CI 的 `Schema sync check` 只对比后端导出的 schema 与 `web/schema.graphql`，不会自动替你修改文件或触发前端代码修改；`pnpm relay` 也不会自动提交生成物。必须由开发者在后端 schema 变更的同一 PR 中更新 `schema.graphql` 与生成物。可使用仓库已有脚本：

```bash
./scripts/sync-schema.sh --relay   # 从 server 导出 schema 并执行 web pnpm relay
```

前端改造依赖后端 schema 已更新，顺序上应先合入/发布后端 schema（或同 PR 前后端一起改），避免长时间不一致。

## 3. 新增 albumList API（管理员界面）

### 3.1 当前问题

管理员界面需要“列出所有图集”（不带 keyword）的 offset 分页。当前只有 `albumSearch`（需要非空 keyword，空 keyword 返回空）。

### 3.2 后端新增 GraphQL query

```graphql
# web/schema.graphql 新增
type Query {
  albumList(
    page: Int = 1
    pageSize: Int = 20
    status: Int
    tagIds: [ID!]
    sortBy: AlbumSortBy
    order: SortOrder
  ): AlbumSearchResult!
}
```

返回类型复用现有 `AlbumSearchResult`：`albums: [Album!]!`、`total: Int!`、`page: Int!`、`pageSize: Int!`、`totalPages: Int!`。

后端实现要求（见业务建模流程 5b）：domain `normalize_pagination -> PageWindow`、`resolve_sort -> SortSpec`；fx 复用 `find_albums_filtered` / `count_albums_filtered`；api 新增 `album_admin_query.rs`，可选接入缓存；不经过 flow。需要单独测试 offset 分页、过滤/排序、空库、越界 page、`albumList` 与 `albumSearch` 的差异。

### 3.3 前端新增组件

> 已实现说明：实际 `web/src/components/AdminAlbums.tsx` 使用 animal-island `Table` / `Pagination` / `Select` / `Tag` / `Title` / `Divider` / `Button`，支持 page/pageSize/status 筛选与刷新，不依赖示例中未使用的 `AlbumFragment` 导入；以下代码仅为最初的接口形状示例。

**`web/src/components/AdminAlbums.tsx`**（修正生成类型导入路径）：

```tsx
import { graphql, useLazyLoadQuery } from "react-relay";
import type { AdminAlbumsQuery as AdminAlbumsQueryType } from "./__generated__/AdminAlbumsQuery.graphql";
import { AlbumFragment } from "@/graphql/fragments";
import type { AlbumFragment$key } from "@/graphql/__generated__/AlbumFragment.graphql";
import { useState } from "react";

const AdminAlbumsQuery = graphql`
  query AdminAlbumsQuery(
    $page: Int = 1
    $pageSize: Int = 20
    $status: Int
    $tagIds: [ID!]
    $sortBy: AlbumSortBy
    $order: SortOrder
  ) {
    albumList(
      page: $page
      pageSize: $pageSize
      status: $status
      tagIds: $tagIds
      sortBy: $sortBy
      order: $order
    ) {
      albums {
        id
        ...AlbumFragment
      }
      total
      page
      pageSize
      totalPages
    }
  }
`;

export function AdminAlbums() {
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);

  const data = useLazyLoadQuery<AdminAlbumsQueryType>(
    AdminAlbumsQuery,
    { page, pageSize },
    { fetchPolicy: "store-or-network" },
  );

  const albums = data.albumList.albums;
  const total = data.albumList.total;
  const totalPages = data.albumList.totalPages;

  return (
    <div>
      {/* 表格/列表渲染 albums；实际实现复用现有表格/分页组件 */}
      <button disabled={page <= 1} onClick={() => setPage(page - 1)}>
        上一页
      </button>
      <span>
        {page} / {totalPages}（共 {total} 条）
      </span>
      <button disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
        下一页
      </button>
    </div>
  );
}
```

说明：
- `AlbumFragment` 定义在 `web/src/graphql/fragments.ts`，其生成文件位于 `web/src/graphql/__generated__/AlbumFragment.graphql.ts`；不能从组件目录 `./__generated__/AlbumFragment.graphql` 导入。
- `AdminAlbumsQuery` 的生成文件位于组件旁 `web/src/components/__generated__/AdminAlbumsQuery.graphql.ts`（与现有组件一致），该导入路径正确。
- `albumList` 返回非空 `AlbumSearchResult!`，所以直接 `data.albumList.albums`；若后端最终定义为可空，再按 schema 加 `?.`。
- `tagIds`/排序/状态筛选 UI 可按需扩展，但需对齐 GraphQL 类型。

### 3.4 路由注册（TanStack Router 文件路由）

当前项目是 TanStack Router 文件路由（`@tanstack/router-plugin` 自动扫描 `web/src/routes` 并生成 `routeTree.gen.ts`）。**旧方案写 `web/src/routes/admin-albums.tsx` + `createFileRoute("/admin/albums")` 不匹配**：flat 文件 `admin-albums.tsx` 生成的路径是 `/admin-albums`，Route id 必须与生成路径一致；要得到 `/admin/albums` 应使用嵌套路径文件：

**`web/src/routes/admin/albums.tsx`**：

```tsx
import { createFileRoute } from "@tanstack/react-router";
import { AdminAlbums } from "@/components/AdminAlbums";

export const Route = createFileRoute("/admin/albums")({
  component: AdminAlbumsPage,
});

function AdminAlbumsPage() {
  return <AdminAlbums />;
}
```

- 保存后由 Vite TanStack Router 插件重新生成 `web/src/routeTree.gen.ts`（不要手改生成文件），并在构建/CI 中验证。
- 若团队偏好 flat 命名，也可用 `web/src/routes/admin.albums.tsx` 并确认生成路径为 `/admin/albums`；不要使用 `admin-albums.tsx`。
- **补充遗漏**：还需要在 `Header`/导航中加入管理员入口（`/admin/albums`），并说明权限策略：当前后端只对 GraphQL **mutation** 校验 `X-Admin-Token`，queries/subscriptions 公开；若管理员页面需要限制普通浏览，需额外做前端路由守卫或后端查询鉴权（属于安全增强，不在本 DFE 改名范围但需明确）。页面应提示/复用现有 Settings 中的 admin token 配置。

### 3.5 与 AlbumSearch.tsx 的差异

| 维度 | AlbumSearch（已有） | AdminAlbums（新增） |
|---|---|---|
| keyword | 必须（非空才返回结果） | 不需要 |
| 分页 | offset（page/pageSize） | offset（page/pageSize） |
| 过滤 | keyword + tagIds | status + tagIds + sortBy + order |
| 用途 | 用户搜索 | 管理员全量管理 |
| UI | 搜索框 + 结果列表 | 表格 + 分页导航 |
| 路由 | `/search` | `/admin/albums`（新路由） |

## 4. GraphQL schema 同步

### 4.1 CI 已有机制

`.github/workflows/ci.yml` 已包含：
- server job 的 **Schema sync check**：`cargo run --quiet --bin export-schema > /tmp/schema.graphql` 并 `diff -u /tmp/schema.graphql ../web/schema.graphql`；
- web job 的 **Relay compile**：`pnpm relay`，随后 `pnpm build`（`relay-compiler --validate && tsc -b && vite build`）。

### 4.2 前端同步步骤

后端 schema 变更后，前端执行：

```bash
# 推荐：仓库脚本一次完成导出 schema + relay
./scripts/sync-schema.sh --relay

# 或手动
cd web
pnpm relay
```

- 新增 `albumList` query 后，`AdminAlbums.tsx` 的 graphql 模板需要 `pnpm relay` 生成 `web/src/components/__generated__/AdminAlbumsQuery.graphql.ts`。
- `relay.config.json` 的 schema 指向 `./schema.graphql`、src 指向 `./src`；`pnpm relay` 会按 fragment/query 所在目录生成 `__generated__`。
- 建议 CI 后续增加“生成物是否已提交”的检查（如 `pnpm relay && git diff --exit-code`），当前 CI 没有该检查，因此文档不能假设 CI 会自动修复生成物。

### 4.3 命名变更的完整影响链（修正）

```
后端 entity Doc → Album（DB 列 doc_id → album_id）
  ↓
GraphQL schema: Album.docId → albumId，Image.docId → albumId
  ↓
运行 scripts/sync-schema.sh 更新 web/schema.graphql
  ↓
CI Schema sync check 通过/失败提示 schema 未同步
  ↓
pnpm relay 重新生成所有 __generated__
  ↓
Duplicates.tsx / BulkImport.tsx 中 docId → albumId
  ↓
pnpm build（含 relay validate + tsc）通过
```

## 5. 前端改造顺序（已完成）

```
1. 后端完成 album 命名迁移 + albumList API（已完成）
   → 前端同一步切换 Album.docId/Image.docId → albumId，并更新 web/schema.graphql（无 deprecated 别名）
2. 前端执行 ./scripts/sync-schema.sh --relay（已完成）
3. generateDocPath → generateAlbumPath（可选，未执行；保留原函数/prop 名称）
4. Duplicates.tsx / BulkImport.tsx 等 docId → albumId（已完成）
5. 新增 AdminAlbums.tsx + routes/admin/albums.tsx + Header 管理入口（已完成）
6. pnpm relay && pnpm build 验证通过；schema.graphql 与生成物已提交
```

**关键依赖**：前端改造必须在后端 schema 变更后执行——`pnpm relay` 依赖 `web/schema.graphql` 已更新，且后端应避免在未通知前端的情况下删除旧字段。

## 6. 不需要改的部分详解

| 前端模块 | 为什么不需要改 |
|---|---|
| Relay 环境（`RelayEnvironment.ts`） | GraphQL endpoint `/graphql` 不变，fetch 函数与 WS `/graphql/ws` 不变；后续可为 fetch 增加超时（见 worker 改进 §7.2） |
| 任务订阅（`useTaskSubscription`） | subscription 字段保持 `events: TaskEvent!`；若后端新增 `Dead` 状态，前端 `taskStore.ts` 的 `TaskStatus` 联合类型与统计逻辑需同步扩展（此项需改） |
| 懒加载（`useEnqueueTask` + `useBidirectionalLoad`） | 输入仍为 `enqueueTask(input:{id})`；`downloadStore` 持久化/重挂载去重可作为独立改进 |
| 图片服务（`/resource/pic/`、`/resource/cbz/`） | REST 保留，`generatePicUrl` 不变；仅 `docPath` prop 若改名需同步 |
| GraphQL mutation（`addAlbum`、`addAlbums`、`enqueueAlbums`、`enqueueTask` 等） | 保持现有名称；不存在 `archiveAlbum`、`importAlbum`、`clearCompletedTasks`，前端不要基于旧文档假设去改名 |
| 路由结构 | TanStack Router 保持不变，只新增 `/admin/albums` 嵌套路由并重新生成 routeTree |
| 状态管理（zustand stores） | `downloadStore`、`taskStore`、`favoritesStore` 等结构不变（除新增 Dead 状态等显式需求） |
| OPDS | 前端不涉及 OPDS，OPDS 是独立阅读器 |
| 缓存层 | 纯后端透明能力（Garnet/Redis），前端 API/schema 不变，无需改动 |
| 业务逻辑层 | Relay 查询/`__generated__`、TanStack 路由结构、Zustand stores、hooks 的数据逻辑不变；**UI 视图/组件库/样式会按 `animal-island-ui-rewrite.md` 全量重写**（包括 `ui/*` 文件替换、toast/icon/theme 适配） |

## 7. UI 组件库重写（摘要）

- 采用自研 `animal-island`（当前 `1.0.0-alpha.0`）：`@animal-island/react`、`@animal-island/react-icons`、`@animal-island/styles/animal.css`。
- 旧 shadcn/Radix/Tailwind/sonner/lucide/Geist 在迁移完成后移除；`Textarea`/独立 `Label`/深色主题为已知缺口，分别通过“向库补组件 / 本地 token 封装 / `--animal-*` 变量覆盖主题”处理并记录验证结果。
- 依赖来源必须可复现（发布 alpha 到 registry 或内部 tarball），禁止在 `web/package.json`/lockfile 固化 `/mnt/hitachi/...` 本机路径。
- 分阶段：接入基线 → App 壳/导航 → 表单/弹层/通知 → 列表/筛选/管理页 → 阅读器/图片 → 清场与验收；具体映射、Phase 0-5、验证矩阵、风险与验收标准见 `animal-island-ui-rewrite.md`。
