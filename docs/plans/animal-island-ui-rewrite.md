# 前端 UI 重写方案：使用 animal-island 组件库

> **实施状态（2026-12-28）**：Phase 0–5 已完成，全部页面迁移到 animal-island，旧 UI 依赖与 `web/src/components/ui/` 已删除；组件库验证记录与缺口见 [`animal-island-verification.md`](./animal-island-verification.md)，上游反馈见 animal-island 仓库 `docs/ADOPTION-FEEDBACK.md`。下文保留迁移前基线、组件映射与阶段方案作为历史记录。
>
> 目标：在保持业务逻辑（Relay、TanStack Router、Zustand、hooks）不变的前提下，使用自研组件库
> `/mnt/hitachi/Study/Components-Porting/animal-island` 重写 `web/` 的 UI 层，并系统性验证组件库能力。
> 本文档与 `dfe-frontend-plan.md` 配套；`dfe-frontend-plan.md` 中的 album 命名与 `albumList` 改造仍然有效。

## 1. 组件库现状（已核对）

| 项目 | 现状 |
|---|---|
| 包 | `@animal-island/react`（React 19 实现）、`@animal-island/react-icons`、`@animal-island/styles`、`@animal-island/core`、`@animal-island/messages` |
| 版本 | `1.0.0-alpha.0`（预发布，API/类名可能继续调整；见库 `RELEASING.md`） |
| 组件 | 44 个组件（含 Avatar/Button/Input/Form/Card/Modal/Drawer/Select/Table/Pagination/Tabs/Tooltip/Notification/Scrollbar/Skeleton/Upload/DatePicker/Calendar/Chart 等） |
| 图标 | 936 枚 48×48 多色手绘 SVG（支持 React，按需深层导入） |
| 样式 | 独立包 `@animal-island/styles/animal.css`（token + 全部组件分片）或 `components/*.css` 按需引入；54+ 个 `--animal-*` token；类名/`data-*` 为公共契约 |
| 主题 | **尚未提供深色主题**；所有视觉走 `--animal-*` 变量，可在使用方以 `[data-theme="dark"]` 覆盖（需自行实现并验证） |
| 已知限制 | alpha；样式与组件分离；无 `Textarea` 独立组件；`Label` 由 `FormItem` 承担；无多选 Select；无 DropdownMenu/Command；a11y 与部分 Chart 能力仍在补齐（库 README/RELEASING 自述） |
| 技术栈 | React `>=19`（telegrab 使用 React 19.3.1，匹配）；组件包 peer 依赖 `@animal-island/react-icons`；vite 构建 |

## 2. 当前 `web/` 改造面（基线）

- 约 88 个 TS/TSX 源文件；31 个业务组件（`src/components/*.tsx`）+ 21 个 `src/components/ui/*` shadcn/ui 文件。
- UI 依赖：`shadcn`、`radix-ui`、`tailwindcss`、`@tailwindcss/vite`、`tw-animate-css`、`class-variance-authority`、`clsx`、`tailwind-merge`、`sonner`、`lucide-react`、`@fontsource-variable/geist`、`react-hook-form`、`@hookform/resolvers`、`zod`。
- 组件使用频次（非生成代码导入）：
  - `Button` 24 文件、`Input` 8、`Badge` 7、`Skeleton` 5、`ScrollArea` 4、`Card` 4、`Sheet` 3、`Separator` 3、`Label` 3、`Dialog` 3、`Textarea` 2、`Tabs` 2、`Select` 2、`Table` 1、`Switch` 1、`Pagination` 1、`Form` 1、`Toaster` 1。
  - `toast.*`（sonner）分布在 `MetadataEditor`、`GalleryBulkActions`、`BulkImport`、`TagSelector`、`TagsManagement`、`HealthPage`、`Duplicates`、`useTaskSubscription`、`useTaskActions`、`RelayEnvironment` 等 10+ 处。
  - `lucide-react` 在 29 个文件使用 60+ 个图标名（纯单色描边图标，需迁移到多色手绘图标并统一尺寸/颜色/可访问性）。
- 主题：`ThemeToggle` 通过 `.dark` class + `localStorage("theme")` 切换 light/dark/system；当前 Tailwind/geist 字体与 shadcn token 体系热切换。
- 路由：TanStack Router 文件路由（`src/routes/*`，routeTree 自动生成）；Relay 生成文件位于各组件旁 `__generated__/` 与 `src/graphql/__generated__/`。

## 3. 集成与依赖策略

### 3.1 包来源（禁止把绝对路径写入仓库）

仓库代码不能依赖本机目录 `/mnt/hitachi/...`。采用以下之一：

1. **推荐（可复现）**：将组件库发布到 npm/内部 registry（`alpha` tag），`web/package.json` 精确锁定版本（如 `@animal-island/react: "1.0.0-alpha.0"`、`@animal-island/styles: "1.0.0-alpha.0"`、`@animal-island/react-icons: "1.0.0-alpha.0"`），CI 正常 `pnpm install --frozen-lockfile`。
2. **本地联调**：开发本机用 `pnpm link`/`pnpm --filter` workspace 或未提交的 `pnpm.overrides` 指向本地包；提交前恢复 registry 版本，避免共享 lockfile 指向个人目录。
3. 若不能发 registry：用 `pnpm pack` 生成 tarball 放到内部制品/仓库外的下载步骤；CI 安装固定版本 tarball，并在 lockfile 记录完整性。

安装依赖：

```bash
pnpm add @animal-island/react@1.0.0-alpha.0 @animal-island/react-icons@1.0.0-alpha.0 @animal-island/styles@1.0.0-alpha.0
```

- `@animal-island/styles` 版本独立但有 alpha 发布；按库要求三包版本同步升级。
- 不要只安装 `@animal-island/core`/`messages`（由 react 包依赖自动带入，手动升级可能漂移）。

### 3.2 样式接入

```ts
// web/src/main.tsx / entry-client.tsx（或 global.css 入口）
import "@animal-island/styles/animal.css"; // token + 全部组件分片（不含 reset）
// 可选：需要内置字体时
import "@animal-island/styles/fonts.css";
```

- 推荐先使用 `animal.css` 全量接入，减少漏片；验证阶段可再切 `components/*.css` 按需裁剪并对比体积。
- 是否引入 `animal-full.css`（含 reset）：当前仓库有不依赖 Tailwind 的 app 级 reset/布局 CSS，需评估避免与 `reset.css` 双重 reset 冲突；推荐用 `animal.css` + 自己的少量 base CSS。
- 样式顺序：`@layer animal.*` 层级内的组件样式；应用自定义 CSS（不带 layer）可直接覆盖组件规则，无需 `!important`；不要保留 Tailwind preflight 覆盖 animal 样式。
- 字体：移除 `@fontsource-variable/geist`；是否采用 `fonts.css` 的 Nunito/Noto Sans SC 作为默认字体由视觉验收决定；`--animal-font-family` 可覆盖。
- 图标：`@animal-island/react-icons` 是彩色图标，与 lucide 单色线性风格差异大；统一以 `size` 而非 Tailwind `h-4 w-4` 控制尺寸，装饰性图标保持自动 `aria-hidden`，可交互图标需提供 `aria-label`/可见文本。

### 3.3 主题适配（当前库无深色主题）

库的 54+ token 全部变量化，深色主题作为使用方 CSS 增量实现：

```css
/* web/src/styles/animal-theme.css */
[data-theme="dark"] {
  --animal-bg-color: #1f1b16;
  --animal-bg-color-secondary: #2a241c;
  --animal-bg-color-input: #2f2820;
  --animal-bg-color-disabled: #2a2520;
  --animal-text-color: #f2e8d5;
  --animal-text-color-secondary: #c9bda8;
  --animal-text-color-muted: #b7a98f;
  --animal-text-color-disabled: #6e6253;
  --animal-border-color: #4a4035;
  --animal-border-color-light: #3a3229;
  --animal-border-color-hover: #8b7a64;
  --animal-primary-color-bg: #1f3a37;
  --animal-primary-color-strong: #7fe0d6;
  --animal-shadow-color-light: rgba(0, 0, 0, 0.35);
  /* 按库 tokens.css 逐项核对 55 个变量，保留可读性/对比度 */
}
```

- 更新 `ThemeToggle`/`SettingsPage`：主题应用到 `<html data-theme="dark|light">`（或同时保留 `.dark` 兼容仅用于旧组件过渡期）；退出过渡后删除全局 shadcn `.dark` token 与 Tailwind dark 类。
- 需人工验证：所有组件在深色下对比度（尤其 `--animal-primary-color` 与 `--animal-primary-color-strong` 是不同变量，见库 docs/DEVIATIONS.md）、Modal/Drawer 遮罩、Notification、表单错误态、Chart/Calendar/DatePicker 等硬编码颜色（若发现硬编码色值，记为组件库 issue/PR 回馈）。
- 验收：浅色/深色双主题截图检查 + 键盘焦点可见性；库无暗色时不要把“暗色缺失”当阻塞，按上述 token 覆盖作为验证项。

## 4. 组件映射与 API 差异（核心迁移清单）

| 当前（shadcn/Radix/sonner） | animal-island 替代 | API/行为差异与迁移要点 |
|---|---|---|
| `Button`（cva variants） | `Button` | `type: 'primary'\|'default'\|'text'?`、`size: small/middle/large`、`danger`、`ghost`、`loading`、`htmlType`、`block`、`icon`；现有 `variant="outline"/"secondary"/"destructive"/"ghost"`、`asChild` 需映射为 `type`/`danger`/`ghost`/直接包裹链接或按钮状态；`Slot` 用法改为显式元素 |
| `Input` | `Input` | 受控 `value` + `onChange(value)`（回调签名与原生事件不同，需核对库实现后包装）；`status: error/warning`、`allowClear`、`prefix/suffix`、`readonly`、`maxLength`；`type` 仍支持 |
| `Textarea` | **缺失** | 方案：① 在 animal-island 增加 `Textarea` 契约/组件（推荐作为库能力补全）；② 过渡期用 `<textarea>` + `--animal-*` token 的本地样式封装 `AppTextarea`，不保留 shadcn 版本；当前 `BulkImport.tsx`、`MetadataEditor.tsx` 受影响 |
| `Label` | **无独立组件** | 使用 `FormItem` 的 `label`（表单场景）；非表单场景用原生 `<label>` + token 样式或本地 `FieldLabel` 包装；`SettingsPage` 等需改 |
| `Badge` | `Tag`（标签/状态）或 `Badge`（角标数字/点） | 重要语义区分：shadcn Badge 当前用于状态/名称，应映射 `Tag`（color/variant/closable）；`Badge` 是角标/计数（count/dot），不要混用 |
| `Card` + CardHeader/Content/Title | `Card` | 库无子组件，Card 仅容器 + color/pattern/hoverable/type；标题/布局用 `Title`/`Divider`/本地布局 CSS；当前 `Album.tsx`、`StatsPage.tsx`、`SettingsPage.tsx`、`TagsManagement.tsx` 需改结构 |
| `Dialog` + Trigger/Content/Header/Footer | `Modal` | 受控 `open` + `onClose`/`onOk`/`footer`/`title`/`width`/`variant`/`typewriter`；没有 Trigger/Portal 组合，需把 `DialogTrigger` 改成按钮 state 控制；**`typewriter` 默认 `true`**，表单/长内容建议显式 `typewriter={false}`；`AddAlbumButton`、`GalleryBulkActions`、`TagsManagement` 等 |
| `Sheet`（left/right） | `Drawer` | 受控 `open`/`onClose`/`placement`/`width`/`height`/`footer`/`title`/`maskClosable`；无 SheetHeader/Title 子组件；`Header.tsx` 移动导航、`AlbumEditSidebar.tsx`、`TaskCenter.tsx` 需改 |
| `Select`（Radix 多子组件） | `Select` | `options: {key,label}[]`、单值 string、`showSearch`/`filterOption`、`allowClear`、`notFoundContent`、`variant`；没有多选/分组/异步远程加载内置，多选或复杂筛选（当前标签筛选等）需用 `Checkbox` + 本地搜索列表或扩展组件 |
| `Tabs`（Root/List/Trigger/Content） | `Tabs` | `items: TabItem[]` + `activeKey`/`defaultActiveKey`/`onChange`；无子组件组合；`AddAlbumButton`、`FavoritesPage` 等需从 JSX 结构改为配置数组 |
| `Table` 原语 | `Table` | `columns`/`dataSource`/`rowKey`/`pagination`/`scroll`/`loading`/`striped`/`onRow`；无 TableHeader/Row/Cell 原语；`TagsManagement` 及新 `AdminAlbums` 可直接用 `Table`，自定义表格需检查 `render` 能力 |
| `Pagination` 自定义组件 | `Pagination` | `total`/`current`/`pageSize`/`onChange`/`showSizeChanger`/`showQuickJumper`/`showTotal`/`variant`；当前 `AlbumSearch` 自定义省略号分页 UI 改为库分页行为或保留现有本地实现对照验证（库能力验证项） |
| `Switch` | `Switch` | `checked`/`defaultChecked`/`onChange`/`size`/`loading`/`checkedChildren`/`unCheckedChildren`；可访问名要求 `ariaLabel`/`ariaLabelledby` |
| `Separator` | `Divider` | 类型 `dashed-brown`/`thin`/`ocean-wave` 等；`animated` 控制动画，长列表可关闭 `animated={false}` |
| `ScrollArea` | `Scrollbar` | `height`/`maxHeight`/`width`/`direction`/`thumbSize`/`showTrack`；无 Radix Viewport/ScrollBar 子组件，滚动内容直接 children |
| `Skeleton` | `Skeleton` | 支持 `variant`/`rows`/`rowWidths`/`width`/`heightValue`/`loading`/`children`；当前用 Tailwind `className` 控制尺寸的地方改为 props 或 CSS |
| `Avatar` | `Avatar`/`AvatarGroup` | 若当前页面未使用（`ui/avatar` 目前无业务引用），直接删除旧文件；新页面（如管理员/用户）可按需使用 |
| `DropdownMenu` | 无 | 当前 `ui/dropdown-menu.tsx` 无业务引用，可直接删除；未来需要下拉菜单时作为组件库候选缺口记录（非本轮阻塞） |
| `Toaster` / `sonner toast` | `Notification`（命令式 API + 自动 Host） | `Notification.success/error/info/warning(string|config)`；默认自动挂载 Host，可移除 `App.tsx` 的 `<Toaster/>` 与 `ui/sonner.tsx`；`toast.*` 调用集中替换（建议建 `web/src/lib/notify.ts` 适配层保留调用语义，内部调用 `Notification`）；注意参数差异：当前 toast 多传字符串/描述/位置等，需逐项核对 `NotificationConfigValue` |
| `lucide-react` 图标 | `@animal-island/react-icons` | 936 个多色手绘图标；按语义映射当前 60+ 图标（可写映射表 `web/src/ui/icons.ts` 或直接导入）；`size` 控制尺寸、`color` 默认不影响填充、未传 aria 时自动 `aria-hidden`；删除 lucide 依赖 |
| `react-hook-form` + `zod` + `ui/form` | `Form` / `FormItem` / `useForm` | 库表单采用字段渲染函数 `(field) => ...` 或 React 自动注入；校验规则使用库的 rules 格式，需将现有表单（`AddAlbumButton`、`MetadataEditor`、`TagsManagement` 等）从 RHF 迁移；若某复杂表单无法覆盖，保留 RHF 仅作为状态管理并自绘 `FormItem` 样式，但需记录为库能力缺口 |
| 原生 `<input>`（少量内部 checkbox/radio 用法） | `Checkbox`/`Radio`/`Input` | 逐处替换；`GalleryBulkActions`、`Duplicates`、`Album` 内的原生 input 改为库组件并验证可访问性 |

### 4.1 可直接使用的额外组件（能力验证机会）

在不新增产品需求的前提下，可作为验证/体验提升按需采用：`NoData`（空列表/搜索无结果/任务为空）、`Loading`（长操作/图片加载覆盖层）、`Progress`/`CountUp`/`Chart`（统计页展示，若现有 stats 数据能映射）、`BackTop`（长列表/阅读器）、`Image`（带预览相框/懒加载，评估是否替代部分 `Lightbox`/图片渲染）、`Tooltip`（图标按钮提示）、`Title`/`Card`/`Divider`（信息层级）、`Collapse`（设置/帮助折叠区）、`Background`/`Cursor`（可选视觉增强，谨慎评估性能/a11y，不应阻塞核心页面）。

## 5. 分阶段重写顺序

> 前置：先完成 `dfe-frontend-plan.md` 中的后端 schema 同步（`docId → albumId`、新增 `albumList`、`scripts/sync-schema.sh --relay`），将 API/Relay 变更与 UI 库重写分开提交，降低回归定位难度。若必须同分支，按下列阶段小 PR 推进。

### Phase 0：接入与验证基线

- 发布/安装三包 alpha 版本；在 `entry-client.tsx` 引入 `@animal-island/styles/animal.css` 与主题 CSS。
- 建立 `web/src/lib/notify.ts`（Notification 适配）、`web/src/styles/animal-theme.css`（light/dark token 覆盖）、图标映射策略（按当前 60+ 图标逐一对照库图标清单）。
- 保留旧 shadcn 文件但不再新增；准备页面/路由验收清单（`/`、`/album/$id` 阅读器、`/search`、`/tags`、`/tag/$id`、`/duplicates`、`/import`、`/tasks`、`/stats`、`/health`、`/settings`、新 `/admin/albums`）。
- 验证 `pnpm relay && pnpm build`、深色/浅色、键盘操作、移动端布局基线。

### Phase 1：应用壳与反馈/导航

- `App.tsx`：移除 `Toaster`（sonner），保留 ErrorBoundary/RelayEnvironment；确认 Notification 自动 Host 正常。
- `Header.tsx`（Sheet → Drawer）、`ThemeToggle.tsx`（data-theme 切换 + 新图标）、`LayoutToggle.tsx`、`TaskCenter.tsx`（Drawer/Scrollbar/Badge/Tag/Button）、`ErrorBoundary` 样式。
- 全局样式清理：`global.css` 移除 Tailwind/shadcn 主题入口，建立 app base/layout CSS（CSS Modules 或普通 CSS + `--animal-*` token）。

### Phase 2：弹窗、表单、标签与通知

- `AddAlbumButton.tsx`：Dialog → controlled `Modal`（`typewriter={false}` 评估）、Tabs → 库 Tabs、RHF/zod → animal Form/FormItem（或记录缺口）、Input/Button 映射。
- `MetadataEditor.tsx`、`TagsManagement.tsx`：`Textarea` 缺口处理（优先向组件库补组件；过渡用本地 `AppTextarea`）、Dialog/Table/Button/Input/Tag 映射、toast → notify 适配。
- `BulkImport.tsx`、`TagSelector.tsx`、`GalleryBulkActions.tsx`、`Duplicates.tsx`、`SettingsPage.tsx`、`HealthPage.tsx`：表单/提示/确认弹窗/徽标/按钮迁移；修正内部原生 input。
- 验收：所有 toast 行为等价（success/error/info）、Modal 焦点/Esc/遮罩关闭、表单错误态显示和提交成功/失败路径。

### Phase 3：列表、筛选与管理页面

- `Gallery.tsx`、`GalleryFilterPanel.tsx`、`AlbumSearch.tsx`、`TagAlbums.tsx`、`FavoritesPage.tsx`：Button/Input/Select/Tags/Pagination/Skeleton/Tabs/Scrollbar 替换；保留 Gallery 游标分页逻辑与过滤状态；评估 `NoData`/`Loading`/`Tooltip`。
- 新增 `AdminAlbums.tsx`（`albumList` offset 分页）：直接用 `Table` + `Pagination` + `Tag` + `Modal`（删除/确认）；路由 `routes/admin/albums.tsx`。
- `StatsPage.tsx`：Card → Card + Title/Divider/CountUp/Progress/Chart（按现有 stats 数据结构决定，不编造数据）；验证图表与暗色主题。
- 验证：筛选/分页/批量操作/无数据态/加载态/错误态。

### Phase 4：阅读器与图片展示

- `Album.tsx`、`AlbumBrowse.tsx`、`AlbumImage.tsx`、`ThumbnailStrip.tsx`、`Lightbox.tsx`、`AlbumEditSidebar.tsx`、`AlbumHeader.tsx`、`FavoriteHeart.tsx`、`Album.tsx` 等：保留虚拟化/双向加载/键盘导航逻辑；替换 Skeleton/Image/Drawer/Tooltip/Button/Input；图片组件使用库 `Image` 或保留现有 `<img>` + 库样式（按性能与预览需求决定，记录验证结果）。
- 验证大相册滚动性能、图片 lazy load、缩放/预览/双击/键盘操作、暗色主题下图片边框对比。

### Phase 5：清场与验收

- 删除 `web/src/components/ui/*`（shadcn）中不再使用的文件；移除依赖：`shadcn`、`radix-ui`、`sonner`、`lucide-react`、`class-variance-authority`、`tailwind-merge`、`tailwindcss`、`@tailwindcss/vite`、`tw-animate-css`、`@fontsource-variable/geist`；评估移除 `react-hook-form`/`@hookform/resolvers`/`zod`（取决于 Form 迁移）。
- 确认无任何 `@/components/ui`、`sonner`、`lucide-react`、Tailwind 类残留（`rg` 检查）；`web/package.json` 仅保留必要依赖；`pnpm install --frozen-lockfile && pnpm relay && pnpm build` 通过。
- 更新 README / 开发者说明中的组件库来源、主题覆盖、已知缺口和上游反馈链接。

## 6. 组件库能力验证计划（验证产出）

本重写同时作为 animal-island 的真实业务验证。建议在 telegrab 或组件库仓库维护验证记录：

### 6.1 覆盖矩阵

| 能力维度 | 验证内容 | 在 telegrab 中的场景 |
|---|---|---|
| 组件覆盖 | 44 组件中实际使用清单；缺失组件（Textarea、独立 Label、复杂 Select/多选等） | 表单/筛选/管理页/阅读器 |
| 受控/非受控 API | open/onClose、value/onChange、activeKey、分页、表单字段受控与受控回填、受控 Modal/Drawer 与 Relay 状态一致 | AddAlbumButton、MetadataEditor、TagsManagement、AlbumSearch、AdminAlbums |
| 样式/主题 | `animal.css` token 覆盖、深色主题自建、CSS layer 覆盖、字体、reset 冲突、组件分片按需加载体积 | 全站 light/dark 切换、构建产物体积对比 |
| 通知/反馈 | `Notification` 命令式 API、位置/时长/关闭、错误与成功提示、并发提示排队 | 全局 toast 替换（10+ 文件） |
| 表单 | `Form`/`FormItem` 规则校验、异步/嵌套字段、错误态与可访问性、与 Relay mutation 提交/重置集成 | AddAlbumButton、MetadataEditor、TagsManagement |
| 数据展示 | Table 自定义 render/rowKey/loading/pagination、Pagination 页面大小/总数/跳转、Chart 响应式/暗色、Scrollbar 嵌套滚动 | TagsManagement、AdminAlbums、StatsPage、TaskCenter |
| 弹层 | Modal/Drawer 的 Esc/遮罩/焦点回归/滚动锁定/移动端/嵌套、关闭后状态清理 | 全局弹窗、移动导航、侧栏、任务抽屉 |
| 图标 | 多色图标与 lucide 的视觉/尺寸/颜色/a11y 差异、按需导入构建体积 | 29 个文件、60+ 图标替换 |
| 可访问性 | 键盘全程可达、焦点可见、aria-label/aria-describedby、对比度（浅/深色）、屏幕阅读器语义 | 全部业务路由（可复用库的 axe/Playwright 思路） |
| 性能/工程 | 按需导入与 tree-shaking、首屏 JS/CSS 体积、Vite/React 19 类型检查、HMR、alpha 升级成本、无 Tailwind 下布局维护成本 | `pnpm build` 产物对比 + 阅读器大相册 |

### 6.2 反馈闭环（验证组件库）

- 在 telegrab 侧建立 `docs/plans/animal-island-verification.md`（或等价记录）：每个发现记录“场景/最小复现/预期/实际/是否库 bug 或 API 缺口/影响页面/临时绕过”。
- 对组件库自身：按库的契约流程（`tools/contracts/contracts/<组件>.ts` → `pnpm contracts` → 实现/测试/`pnpm check:contracts`/`pnpm test:component`）反馈修复或补充组件；优先候选：
  1. `Textarea` 组件（与 Input 同 token/status/受控 API）；
  2. 独立 `Label` 或 Form 外部标签规范；
  3. 深色主题 token 示例/官方主题（当前库明确未提供，telegrab 的 `animal-theme.css` 可作为参考）；
  4. 多选 Select/组合输入（如确需，先评估用现有 Checkbox + 本地筛选，不强行扩库）；
  5. `Card` 组合布局约定或文档 demo（当前无 Header/Content 子组件，使用方需重复布局）；
  6. `Notification` 与常见 toast 用法迁移指南。
- 版本升级策略：alpha 期间 pin 精确版本；组件库每次升级在 telegrab 跑类型检查/构建/关键页面回归；库的 breaking 变更同步更新本文档映射表。

## 7. 风险与应对

| 风险 | 影响 | 应对 |
|---|---|---|
| alpha 组件库 API/类名/样式变更 | 重写过程中返工、构建失败 | 精确锁版本；升级单独 PR；验证记录跟踪差异；不要同时升级多包之外的工具链 |
| 包来源不可复现（本地 `/mnt` 路径） | CI/其他机器无法构建 | 发 registry alpha 或内部 tarball；lockfile 中禁止绝对路径；本地联调用临时 link 不提交 |
| 无深色主题 | 现有 ThemeToggle 行为失效或对比度不足 | `animal-theme.css` 逐 token 覆盖；双主题截图/对比度检查；发现硬编码色值反馈库 |
| 缺失 Textarea/Label/多选/复杂组件 | 表单/筛选改造受阻 | 优先向库补组件（契约流程）；过渡用 token 化本地 wrapper；不要悄悄保留 shadcn |
| Tailwind/shadcn 与 animal-island 样式冲突 | 布局错乱、优先级混乱 | 分阶段迁移；`global.css` 去 Tailwind 入口；animal `@layer` 与应用非 layer 规则分层；最终全量删除旧样式 |
| 图标风格与语义差异大（多色手绘 vs 单色线性） | 视觉变化大、部分图标缺失 | 逐图标语义映射；缺失/语义不符记录为库图标缺口；保持可访问名 |
| 表单从 RHF/zod 迁到 animal Form | 校验逻辑/错误提示回归 | 先做单表单 PoC；复杂表单保留状态逻辑但用库控件；补手工/自动化回归清单 |
| 大型组件（AlbumBrowse/AddAlbumButton）改动面大 | 阅读器/导入核心路径回归 | 业务逻辑/hooks/Relay 不变，只替换视图层；按 Phase 4 单独验收；保留旧分支对照 |
| 无 Tailwind 后布局成本上升 | 开发效率下降、样式重复 | 抽象少量本地布局原语（Stack/Cluster/Page）用 CSS Modules；确认是否值得向组件库提议布局原语 |
| 性能/体积 | 全量样式/图标/alpha 引入导致包体变大 | 对比 `pnpm build` 产物；使用子路径导入/组件分片；图表与装饰组件按需动态加载；监控首屏 |

## 8. 验收标准

1. 全站页面与交互功能由 animal-island React 组件 + 应用自有布局 CSS 实现，无 shadcn/Radix/sonner/lucide/Tailwind 残留。
2. 所有业务路径（导入、解析/浏览、搜索、标签、任务、统计、健康、设置、管理列表 `albumList`、CBZ/图片阅读器）功能等价，无 Relay/TanStack 路由回归。
3. 浅色/深色主题、键盘操作、焦点可见性、错误/空/加载态通过人工验收；关键表单/弹层/toast 行为与旧版等价。
4. `pnpm install --frozen-lockfile && pnpm relay && pnpm build` 通过；无绝对路径依赖。
5. 产出组件库验证记录：已用组件清单、发现的问题/缺口与证据、已反馈/待反馈条目、升级与绕过策略；至少完成 Textarea 与深色主题方案的结论。
6. 评估并记录是否保留任何本地 wrapper（如 Textarea/布局/图标适配）及其理由，避免形成第二套组件库。

## 9. 实施状态（2026-12-28）

- Phase 0–5 主体已完成：`docId → albumId`/`albumList`、animal-island 三包接入、
  深色 token、通知/图标适配、壳层/弹层/表单/列表/管理页/阅读器组件迁移。
- 已删除 `web/src/components/ui/`，移除 shadcn/Radix/sonner/lucide/Tailwind/Geist/
  react-hook-form 等旧 UI 依赖；布局样式改为 `web/src/global.css` 应用自有 CSS。
- 组件库能力、缺口、行为验证与版本策略记录见
  [`animal-island-verification.md`](./animal-island-verification.md)。
- 遗留非阻塞项：`TaskManagement` 原生表格、`Textarea`/独立 `Label` 本地 token 封装，
  以及组件库上游的 `Textarea`/深色主题/`Card` 布局子组件/多选 `Select` 需求。
