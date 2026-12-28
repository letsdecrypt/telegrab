# 文档交叉验证请求（历史快照）

> **历史文档（2026-12-28 标注）**：本文是 DFE 改造前向另一个 AI 发出的交叉验证请求，文中“6 crate workspace”“38 个测试/无 DB/API 集成测试”“当前无缓存”“Doc 命名待迁移”等均为当时状态，现已过时。当前实现与验证结果见根 README、`docs/plans/design-decisions.md` §5 与 `docs/plans/dfe-test-plan.md`；本文仅保留作历史参考。
>
> 本文档用于向另一个 AI 提出请求，对 telegrab DFE 改造方案文档集进行交叉验证。
> 将本文档连同 `docs/plans/` 下的全部文档一起提供给另一个 AI。

---

## 1. 项目背景

**telegrab** 是一个自托管图集管理系统，抓取 telegra.ph 页面图片并归档为 CBZ。

- **后端**：Rust workspace（6 crate），axum + async-graphql + sqlx（PostgreSQL）
- **前端**：React SPA（Vite + Relay + TanStack Router）
- **部署**：systemd + Caddy，私网部署
- **核心流程**：从 telegra.ph 导入漫画 → 解析标题和图片 URL → 下载图片 → 打包 CBZ → 在线浏览 / CBZ 阅读器 / OPDS 阅读器

**DFE（Domain–Flow–Effects）架构**：四层分层——domain（纯业务规则）、flows（编排）、fx（具体操作）、api（入口），详见 [DFE 宣言](https://dfe.gnbit.com/en/manifest/)。

---

## 2. 文档清单

以下 9 份文档位于 `docs/plans/`，需要交叉验证：

| # | 文档 | 内容 | 大小 |
|---|---|---|---|
| 1 | `dfe-business-model.md` | 9 个业务流程建模（导入/解析/下载/懒加载/标签/浏览/管理列表/任务/OPDS），DFE 分层与 crate 映射，album 命名迁移，状态机 | 19KB |
| 2 | `dfe-naming-conventions.md` | 分层命名约定、SQL 生成收归方案、模块组织、完整重命名对照表 | 16KB |
| 3 | `dfe-test-plan.md` | 分层测试策略（domain 纯函数、flows 纯计划/真实 PG、fx 真实 PG 临时建删、api 集成测试、可选缓存测试） | 20KB |
| 4 | `dfe-frontend-plan.md` | 前端改造（doc→album 命名、新增 albumList API、GraphQL schema 同步、TanStack 路由修正） | 9KB |
| 5 | `infrastructure-improvements.md` | 9 项基础设施改进（迁移管理、进程崩溃可观测性、错误处理统一、健康检查、编译性能、配置文档化、依赖审计、结构化日志、可选缓存） | 13KB |
| 6 | `worker-improvements.md` | Worker 任务队列改进（12 项业界差距 + 代码缺陷 + 前端缺陷） | 35KB |
| 7 | `dfe-cache-plan.md` | 可选缓存层（Garnet/Redis RESP）设计：启动接入与失败降级、DFE 分层位置、键/TTL/版本失效、测试 | 新增 |
| 8 | `design-decisions.md` | 设计取舍、与旧版文档差异说明、不做/延后事项、实现顺序 | 新增 |
| 9 | `animal-island-ui-rewrite.md` | 使用自研 animal-island 组件库重写前端 UI：集成/主题、组件映射、缺口清单、分阶段迁移、组件库能力验证矩阵 | 新增 |

---

## 3. 验证维度

请从以下 5 个维度交叉验证文档集：

### 3.1 一致性

文档之间是否存在矛盾或冲突？

验证点：
- 业务流程编号（1a/1b/2a/2b/3/4/5/5b/6/7/8）在各文档中引用是否一致
- DFE 分层映射（domain/flows/fx/api）在命名约定、测试方案、前端方案中引用是否一致
- crate 布局（telegrab-domain/model/fx/flows/api/task/telegrabber）在各文档中是否一致
- album 命名迁移方案在业务建模、命名约定、前端方案中是否一致（含 SQL 列 rename/task JSON）
- flows 只读/返回计划、api/worker 负责事务与副作用的边界在各文档与测试方案中是否一致（不再使用 DbPort/FetchPort）
- 前端方案中 `albumList` API 与业务建模中流程 5b 的定义是否一致
- 基础设施改进中的"进程崩溃可观测性"与 worker 改进中的"panic = abort"分析是否一致
- CI 配置（`.github/workflows/ci.yml`）与测试方案中的 PG service/`-- --ignored` 配置是否一致
- 可选缓存层（`dfe-cache-plan.md`）的分层归属、版本失效矩阵、失败降级与业务/测试/worker 文档是否一致

### 3.2 完整性

是否有遗漏的业务流程、API、配置项或改进项？

验证点：
- 9 个业务流程是否覆盖所有用户操作（导入、下载、懒加载、标签、浏览、管理、任务、OPDS）
- GraphQL API 表面是否完整（query/mutation/subscription）
- 前端改造是否覆盖所有受影响文件与组件库重写范围（含 Textarea/Theme/Notification/图标/表格/弹层缺口）
- crate 重命名是否覆盖所有 crate 和依赖关系
- 测试方案是否覆盖所有 DFE 层
- worker 改进是否覆盖所有 TaskType
- 基础设施改进是否覆盖部署、配置、安全、可观测性

### 3.3 正确性

文档中的技术方案是否可行？是否有事实错误？

验证点：
- DFE 四层职责定义是否与 [DFE 宣言](https://dfe.gnbit.com/en/manifest/)一致（flows 不持久化/不触发外部动作）
- album 命名迁移的 SQL（`ALTER TABLE ... RENAME COLUMN`）与 task_type JSON 兼容是否正确
- 真实 PG 临时建删方案（唯一库名 + `CREATE DATABASE` + `DROP DATABASE`）是否并发安全
- `tokio::time::timeout` 包裹任务处理与 `spawn_blocking` 取消/原子文件写入是否可行
- `sd-notify` 与 systemd `Type=notify`/`WatchdogSec`/socket 激活配置是否可用
- GraphQL subscription 的 broadcast channel/Lagged 处理方案是否正确
- 前端 Relay codegen 与 `scripts/sync-schema.sh --relay` 流程是否正确
- animal-island 组件库接入（alpha 包、styles 入口、主题 token 覆盖、组件 API 映射）与页面改造是否可行
- 可选缓存层（Garnet/Redis RESP）的 fail-open 降级、版本失效与 DFE 分层是否合理

### 3.4 可行性

改造方案是否可执行？是否有被低估的工作量？

验证点：
- crate 重命名（6 crate 改名 + 目录重组）工作量是否被低估
- 逐流程迁移的顺序是否合理（1a→1b→2→3→4→5→5b→6→8）
- 前端改造依赖后端 schema 先改，这个依赖链是否可执行
- 测试方案依赖 DFE 分层完成，是否在正确的时间点引入
- worker 改进第一批（超时/去重/竞态修复）是否可独立执行
- 基础设施改进的优先级排序是否合理

### 3.5 风险

是否有未识别的风险或盲点？

验证点：
- album 命名迁移对 DB 外键、SQL 字符串、task JSON、GraphQL/前端的连锁影响是否完整
- DFE 改造期间系统是否需要停机/回滚方案是否明确
- 测试方案中的"真实 PG 临时建删"在多测试并发时是否安全
- 前端 `pnpm relay` 重新生成是否可能引入破坏性变更
- animal-island alpha API 变更、无深色主题、缺失 Textarea/Label、移除 Tailwind/shadcn 及本地路径依赖是否带来回归/构建风险
- worker 改进与 DFE 改造的执行顺序是否有冲突
- 可选缓存接入失败、运行中断线/数据损坏/失效失败时是否安全降级且不影响业务正确性

---

## 4. 输出格式

请按以下格式输出验证结果：

### 4.1 一致性问题

| # | 文档 A | 文档 B | 矛盾描述 | 建议 |
|---|---|---|---|---|
| 1 | dfe-business-model.md §3 | dfe-naming-conventions.md §2.3 | ... | ... |

### 4.2 完整性遗漏

| # | 遗漏项 | 所在文档 | 建议补充位置 |
|---|---|---|---|
| 1 | ... | ... | ... |

### 4.3 正确性错误

| # | 文档 | 位置 | 错误描述 | 修正建议 |
|---|---|---|---|---|
| 1 | ... | §x | ... | ... |

### 4.4 可行性风险

| # | 文档 | 位置 | 风险描述 | 缓解建议 |
|---|---|---|---|---|
| 1 | ... | §x | ... | ... |

### 4.5 总体评价

- 文档集整体质量评分（1-10）
- 最关键的 3 个问题
- 建议的修正优先级

---

## 5. 上下文补充

如果另一个 AI 需要更多上下文，以下信息可能有用：

- **当前代码结构**：6 crate workspace（telegrab-model、telegrab-db、telegrab-core、telegrab、telegrab-task、telegrabber）
- **当前分层**：service（telegrab-core）→ repository（telegrab-db），service 大量透传
- **当前 API**：GraphQL（唯一业务 API）+ REST（图片/CBZ 资源服务）+ OPDS（独立 feed）
- **当前部署**：systemd + Caddy，私网，无 Docker
- **当前测试**：38 个测试分布在 8 个文件（含 telegrab-core/tests 与 telegrab-task/tests 的无 DB 集成测试），无 DB/API 集成测试；CI 已有 Postgres service 和 `cargo test --all-features -- --ignored` 步骤
- **当前缓存**：无；可选缓存设计见 `dfe-cache-plan.md`（Garnet/Redis RESP，配置后尝试接入，失败自动降级）
- **已知问题**：生产环境出现"服务莫名其妙停了，journalctl 无有效日志"（panic = abort + worker panic）

---

## 6. 使用方式

将本文档 + `docs/plans/` 下全部 9 份文档提供给另一个 AI，提示词示例：

```
请阅读以下文档集，对 telegrab DFE 改造方案进行交叉验证。
验证维度：一致性、完整性、正确性、可行性、风险。
按第 4 节格式输出结果。

文档清单：
1. dfe-business-model.md
2. dfe-naming-conventions.md
3. dfe-test-plan.md
4. dfe-frontend-plan.md
5. infrastructure-improvements.md
6. worker-improvements.md
7. dfe-cache-plan.md
8. design-decisions.md
9. animal-island-ui-rewrite.md
```
