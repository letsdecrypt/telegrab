# animal-island 组件库验证记录

> 版本：`@animal-island/react@1.0.0-alpha.0`、`@animal-island/react-icons@1.0.0-alpha.0`、
> `@animal-island/styles@1.0.0-alpha.0`（`web/package.json` 精确锁定）。
> 场景：telegrab `web/` 全量 UI 重写（React 19 + Relay + TanStack Router）。
> 日期：2026-12-28。
> 上游记录：animal-island `docs/ADOPTION-FEEDBACK.md`（2026-12-28 已提交）。

## 1. 已使用组件清单

壳层与反馈：

- `Button`：主/次/文字/链接按钮、图标按钮、loading、danger、block、htmlType。
- `Drawer`：移动导航、任务中心、专辑编辑侧栏。
- `Modal`：新增专辑、标签管理、批量操作确认、重复专辑删除确认。
- `Notification`：通过 `src/lib/notify.ts` 统一适配 `toast.success/error/info/warning`。
- `Card`、`Title`、`Divider`、`Tag`、`Progress`、`NoData`。
- `Tabs`：新增专辑单条/CSV、收藏/历史。
- `Select`：图集排序、管理页状态筛选。
- `Input`、`Switch`、`Checkbox`。
- `Table`、`Pagination`：管理页 `albumList` 分页、标签管理。
- `Scrollbar`、`Skeleton`。

图标：

- `@animal-island/react-icons` 通过 `src/lib/icons.tsx` 统一映射原 lucide 语义图标；
  默认 `aria-hidden`，交互按钮提供 `ariaLabel` 或可见文本。

## 2. 组件库缺口与本地处理

| 缺口 | 影响 | telegrab 临时方案 | 建议 |
|---|---|---|---|
| 无 `Textarea` | 元数据编辑、批量导入、ComicInfo | `.animal-textarea`：原生 `<textarea>` + `--animal-*` token 样式（focus/disabled 状态） | 作为首个候选组件补入 `@animal-island/react` |
| 无独立 `Label` | 表单字段说明 | 原生 `<label>` + token/布局类；表单场景用 `htmlFor` 保持可访问性 | 可随 `Textarea` 一起补 `FieldLabel` 或文档化外部 label 约定 |
| 深色主题未内置 | ThemeToggle light/dark/system | `src/styles/animal-theme.css` 覆盖 55 个 `--animal-*` token，并设置 `color-scheme` | 将覆盖作为官方深色主题示例或 token 预设 |
| `Modal` 默认 `typewriter=true` | 表单/长内容逐字动画影响输入 | 所有业务 `Modal` 显式传 `typewriter={false}` | 文档中强调默认值；考虑表单场景默认关闭 |
| `Card` 无 Header/Content/Footer 子组件 | 迁移期页面结构需自绘 | 本地 div 布局 + `Title`/`Divider` | 提供组合示例或可选子组件 |
| `Select` 仅单值 | 标签多选筛选、批量标签 | 使用 `Checkbox` 列表 / 按钮 chips + 本地筛选 | 记录为后续组件需求，不强行扩库 |
| `Badge` 是角标，`Tag` 才是标签 | 旧 Badge 语义迁移 | 全部旧 `Badge` 业务语义改用 `Tag` | 在迁移文档中明确区分 |
| `Button` 无 `asChild` | 旧按钮包裹 Link | 显式 `<Link>` 或回调导航 | 保持显式组合，避免 Slot 复杂度 |
| `Tabs` 仅渲染当前 panel | 旧 Radix Tabs 所有 panel 挂载差异 | 接受按需挂载；本地状态仍保留在父组件 | 文档说明 panel 卸载行为 |
| `Drawer` 只有 `title` 无 description | 侧栏说明文案 | 内容区自行放说明文本 | 可选 `description` 提升 a11y `aria-describedby` |
| 单行 `Checkbox` 场景 | 图集选择、重复专辑勾选 | 单选项 `Checkbox` + `sr-only` 标签保留可访问名 | 可考虑提供独立 `CheckboxItem` 或支持 `aria-label` |

## 3. 已验证的行为与注意点

- **受控/非受控**：`Input` 使用原生 `ChangeEvent`；`Switch.onChange` 返回布尔值；
  `Checkbox.onChange` 返回完整值数组；`Select.onChange` 返回选项 key；`Tabs.onChange`
  返回 active key。业务状态均保持受控，未发现回填/重置异常。
- **弹层**：`Modal` / `Drawer` 的 Esc、遮罩关闭、焦点进入与返回、滚动锁在构建与代码路径
  检查中符合契约；表单弹层统一关闭 typewriter。
- **分页**：`Pagination` 的 `showSizeChanger`、`showTotal`、`pageSizeOptions` 与受控
  `current/pageSize/onChange` 正常配合服务端 offset 分页（`AdminAlbums`、`AlbumSearch`）。
- **表格**：`Table` 的 `columns.render`、`rowKey`、`striped` 可覆盖自定义操作列与标签列；
  无内置虚拟化列，`TaskManagement` 暂保留原生表格结构（已改用 `Tag`/`Button`/`Divider`/`Scrollbar`）。
- **通知**：`Notification` 自动挂载 Host，`App.tsx` 无需 `<Toaster/>`；适配层支持
  `toast.error(message, { description })` 双参数语义。
- **主题**：`html[data-theme]` 同步 `.light/.dark` 兼容类已完成过渡；`animal-theme.css`
  的深色 token 覆盖覆盖背景、文字、边框、主色、阴影、遮罩。
- **样式分层**：`@animal-island/styles/animal.css` 使用 `@layer animal.*`；应用
  `global.css` 的 reset 放在 `@layer animal.base`，避免未分层 reset 覆盖组件层样式；
  应用布局类位于组件层之外，可按需覆盖尺寸。

## 4. 构建与依赖验证

- 已移除：`shadcn`、`radix-ui`、`sonner`、`lucide-react`、`class-variance-authority`、
  `tailwind-merge`、`react-hook-form`、`@hookform/resolvers`、`tailwindcss`、
  `@tailwindcss/vite`、`tw-animate-css`、`@fontsource-variable/geist`。
- 已删除：`web/src/components/ui/` 全部旧 shadcn/adapter 文件。
- 布局样式改为 `web/src/global.css` 的应用自有 CSS（基于 `--animal-*`/shim 变量），
  Vite 不再加载 Tailwind 插件。
- 验证命令：
  - `cd web && pnpm install --frozen-lockfile`（锁文件可复现）
  - `cd web && pnpm relay && pnpm build` ✅
  - 后端 `cargo test --all-features`（58 passed）与 clippy `-D warnings` ✅

## 5. 本地联调与版本策略

- 仓库只锁定 npm 版本，不提交 `/mnt/...` 绝对路径。
- 本地调试可在 animal-island 构建后用 `pnpm pack` tarball 或 `pnpm link`；注意
  `@animal-island/core`/`messages` 的 `workspace:*` 可能要求 tarball/本地 registry。
- 修改并发布组件库时必须推进版本号（例如 `1.0.0-alpha.1`），同一已发布版本不可覆盖；
  alpha 使用 `--tag alpha` 发布，随后同步更新 `web/package.json` 精确版本与 lockfile。
