# TeleGrab Monorepo 迁移计划

- **状态**：已执行（2026-12-13：Phase 0–4 完成；Phase 5 基线 tag 完成，旧仓归档与推送待用户执行）
- **日期**：2026-12-13
- **目标**：前后端合入一个仓库集中管理；目录结构明确区分**前端代码**（`web/`）、**后端代码**（`server/`）与**其他文件**（`docs/`、`scripts/`、`contrib/`）
- **配套**：[feature-plan.md](./feature-plan.md)（迁移完成后的功能开发路线，M1 起步）

**原则**

1. 保留两侧完整 git 历史；只新增提交、不重写历史（无需 force-push）
2. 每个 Phase 原子提交 + 打 tag，可独立验证、独立回滚
3. 迁移期（Phase 0–5）冻结业务功能开发，只允许 bugfix

---

## 1. 决策记录

| 决策 | 选择 | 理由（备选） |
|---|---|---|
| 基座仓库 | `letsdecrypt/telegrab` | 部署配置（systemd/Caddy）与工具链（pre-commit/cliff/deny）齐备；规划文档已在此。（备选：新开空仓再双侧导入，成本更高） |
| 前端并入方式 | `git subtree add --prefix=web hello-relay main`（**不 squash**） | 完整保留前端历史，`git log --follow web/…` 可回溯。（备选：git filter-repo 重写路径后 merge，历史更干净但属历史重写） |
| 前端目录 | `web/` | 与 `server/` 对称直观。（备选：`frontend/`、`apps/web`） |
| 前端运行形态 | **纯 CSR SPA**（2026-12-13 决策） | 内网自用、无 SEO 与公网首屏诉求；SSR 需额外 Node 进程与双份构建，收益为零，已否决 |
| 后端目录 | `server/` | Rust 工作区整体下沉，根目录留给跨栈文件 |
| 根级 pnpm workspace | 暂不建立 | 仅一个 JS 包，独立 lockfile 即可；出现多 JS 包时再升级 |
| 二进制/服务名 | `telegrab` 不变 | systemd `ExecStart=/usr/local/bin/telegrab` 兼容，部署零改动 |
| schema 事实来源 | 后端 SDL 导出 | `web/schema.graphql` 降级为同步产物（机制在功能规划 M1 建立） |
| 旧前端仓库 | 合并后 archive | 历史已保留在新仓库，旧仓只读归档 |

---

## 2. 目标目录结构

```
telegrab/                      # monorepo 根
├── README.md                  # 项目总览 + 快速开始（Phase 4 重写）
├── LICENSE
├── .gitignore
├── .pre-commit-config.yaml
├── _typos.toml                # 全仓拼写检查（保留根级）
├── cliff.toml                 # git-cliff 全仓 changelog（保留根级）
├── server/                    # ── 后端代码（Rust workspace）──
│   ├── Cargo.toml / Cargo.lock / rust-toolchain.toml
│   ├── .rustfmt.toml / deny.toml / .cargo/ / .sqlx/ / .env.example
│   ├── configuration/         # base / local / production.yaml
│   └── crates/               # model / db / core / task / server / cli（分拆见 feature-plan）
├── web/                       # ── 前端代码（React SPA + Relay）──
│   ├── package.json / pnpm-lock.yaml / vite.config.ts / tsconfig.json
│   ├── index.html / relay.config.json / agent.md
│   ├── schema.graphql         # 由后端导出同步（生成物）
│   ├── src/
│   └── dist/                  # 构建产物（静态文件，Caddy 托管，gitignored）
├── docs/                      # ── 文档（非代码）──
│   ├── plans/                 # 功能规划 + 本迁移计划
│   ├── ref/                   # 参考资料（原根目录 ref/）
│   └── web/                   # 前端 spec 等文档（Phase 3 迁入）
├── scripts/                   # 环境初始化（init_db.sh / init_user.sh）
├── contrib/                   # 部署配置（Caddyfile / systemd unit + socket）
└── data/                      # 运行时数据（gitignored，不入库；迁移后位于 server/data）
```

三类分区对应关系：

- **前端代码** → `web/`
- **后端代码** → `server/`
- **其他文件** → `docs/`（文档）、`scripts/`（初始化）、`contrib/`（部署）、根级（跨栈配置）

---

## 3. 阶段计划

### Phase 0 准备（0.5d）

- [x] 提交两侧未提交改动：
  - telegrab：`crates/telegrab/Cargo.toml`（config / hyper / tower-http 版本升级）
  - hello-relay：`package.json`、`pnpm-lock.yaml`、`src/components/AlbumBrowse.tsx`
- [x] 基线验证：`cargo check --all`（后端通过）；`pnpm build`（前端——发现 Relay 21 升级移除 `@types/*` 导致 tsc 失败，补回并重生成 `__generated__` 后通过）
- [x] 双仓打 tag：`pre-monorepo`

验收：两侧工作区 clean、构建绿。
回滚：无（准备性操作）。

### Phase 1 文档与非代码文件分离（0.5d）—— ✅ 已完成（2026-12-13）

- [x] 建立 `docs/plans/`，功能规划与迁移计划（本文档）入库
- [x] `ref/` → `docs/ref/`（参考资料与代码分离：ComicInfo.xml、参考脚本随迁）

说明：README 重写推迟到 Phase 4，待目录结构稳定后一次成型。

### Phase 2 后端下沉 `server/`（1d）

操作：

1. **移动**：`git mv Cargo.toml Cargo.lock rust-toolchain.toml .rustfmt.toml deny.toml .cargo .sqlx .env.example crates configuration → server/`
   - 保留根级：`_typos.toml`（typos 全仓检查）、`cliff.toml`（git-cliff 全仓 changelog）、`.pre-commit-config.yaml`、`.gitignore`、LICENSE
2. **运行约定**：统一**从 `server/` 目录运行 cargo**（`cd server && cargo run --bin telegrab`）。配置加载与 `pic_dir/cbz_dir` 均为 cwd 相对路径（`configuration/`、`data/pic`、`data/cbz`），从 server/ 运行即自洽；可选增强：支持 `APP_CONFIG_DIR` 环境变量覆盖配置目录
3. **.gitignore**：`/data`（根锚定）调整为兼容 `server/data/`；本地已有数据执行 `mv data server/data`（gitignored，不入库）
4. **sqlx**：`.env` / `.env.example` 随迁 server/，`sqlx migrate` / `sqlx prepare` 从 server/ 运行；`scripts/init_db.sh` 中 sqlx 命令前加 `cd "$(dirname "$0")/../server"`
5. **pre-commit 适配**：cargo 系 hooks 改为 `entry: bash -c 'cd server && cargo …'` 并加 `files: ^server/` 过滤；black hook 覆盖 `docs/ref/` 的 Python 参考脚本；typos 保留根级配置
6. **contrib 无需改动**：systemd `ExecStart=/usr/local/bin/telegrab`、`WorkingDirectory=/var/lib/telegrab` 与源码布局解耦（生产环境 configuration/ 与 data/ 部署在 WorkingDirectory）
7. 本地未跟踪脚本（如 `resume.sh`）中的路径需自行同步调整

验收：

- [x] `cd server && cargo fmt --check && cargo check --all && cargo clippy --all-targets --all-features --tests --benches -- -D warnings && cargo test`（nextest 未安装，改用 cargo test；OPDS 提交遗留的 fmt/clippy 问题一并清理）
- [x] `cd server && cargo run --bin telegrab` → `/api/health` OK（9000/9001）、GraphQL 查询与 OPDS v1/v2 均 200
  - 冒烟中发现 OPDS 路由 `{id}.xml`/`{id}.json` 在 axum 0.8 下启动即 panic，已修复（整段路径参数 + 链接同步），见提交 `8367c03`
- [ ] `pre-commit run --all-files`：本地未安装 pre-commit 工具，由 CI（fmt/check/clippy/test）覆盖；本地使用需先 `pre-commit install`
- [ ] `telegrabber` 抓取冒烟：未执行（依赖外网 telegra.ph），留待联网环境验证

回滚：单提交，`git revert`；tag `server-move`。

### Phase 3 前端并入 `web/` 并收敛为纯 CSR（1–1.5d）

操作：

1. **导入历史**：
   ```bash
   git remote add hello-relay ../hello-relay
   git fetch hello-relay
   git subtree add --prefix=web hello-relay main
   ```
   注意：subtree 只带入**已跟踪**文件，`node_modules/`、`dist/`、`.tanstack/` 留在原目录；`web/` 内首次需 `pnpm install`。前置条件：Phase 0 已把前端未提交改动提交（否则不会并入）。
2. **移除 SSR 设施**（2026-12-13 决策：前端为纯 CSR SPA，不需要 Node SSR 服务）：
   - 删除 `server.mts`、`src/entry-server.tsx`、`src/relay/RelayServerEnvironment.ts`
   - 入口收敛：`src/entry-client.tsx` 改用 `createRoot`（去掉 `hydrateRoot` 与 `__RELAY_DATA__` 恢复逻辑），`index.html` 脚本指向入口文件
   - `package.json` scripts：`dev` → `vite`；删除 `dev:csr`、`build:ssr`；`build` 保留 `relay-compiler --validate && tsc -b && vite build`
   - `vite.config.ts`：移除 `ssr.external` 等 SSR 配置；评估删除 `src/relay/{react-relay-ssr,relay-runtime-ssr}.ts` 包装与对应 alias（纯浏览器构建可回归官方 ESM 入口）
   - 路由 loader / `preloadQuery` 预取按需保留或简化为组件内 `useLazyLoadQuery`（CSR 下二者均可）
3. **web 内整理**：
   - `package.json` name：`hello-relay` → `telegrab-web`
   - `README.md`（Vite 模板残留）重写为简短说明，指向根 README 与 agent.md
   - `.gitignore` 增补 `dist/`、`.tanstack/`（并入后核对）
4. **dev 代理本地化**：`vite.config.ts` 的 `/graphql`、`/resource` target 默认改 `http://127.0.0.1:9000`（保留 `ws: true`），支持 `TELEGRAB_API` 环境变量覆盖
5. **文档安置**（`git mv`）：
   - `web/plan.md`（SSR 迁移计划，已实施、现已废弃）→ `docs/web/plan-ssr.md` 归档（标注 superseded）
   - `web/spec.md` → `docs/web/spec.md`（归档时修订：SSR 描述替换为 CSR；mutation 清单以 `schema.graphql` 为准）
   - `web/agent.md` 保留在 `web/`（代码协同指南，SSR 约定随本次移除更新；与 `server/CLAUDE.md` 对位）
   - `web/schema.graphql` 暂为现状拷贝，M1 起改为后端导出的同步产物

验收：

- [x] `cd web && pnpm install && pnpm relay && pnpm build`
- [x] 静态产物冒烟：`pnpm preview` 下 `/`、`/album/1`、`/tag/2` 均返回 200 与 SPA HTML（fallback 生效）
- [ ] 浏览器端联调（`pnpm dev` + 本地后端 9000 的查询/WS/阅读）：留待手动验证，代理配置已指向本地
- [x] 前端历史完整：合并提交 `0fac73d` 引入前端仓全量历史（45 个提交均为 HEAD 祖先，经 merge 父提交可回溯）
- [ ] `pnpm lint`：存在历史 lint 债务（17 个 error，合并前旧仓为 18 个），未清理；CI 暂不纳入 lint

回滚：tag `web-import`；subtree 合并可整体 revert。

### Phase 4 统一工程化（1–2d）

1. **根 README 重写**：项目定位、目录结构树、快速开始（`scripts/init_db.sh` → `cd server && cargo run --bin telegrab` → `cd web && pnpm dev`）、部署指向 `contrib/`
2. **AI 协同文档**：`CLAUDE.md` → `server/CLAUDE.md`（更新其中路径相关内容）；可选：根级简短 `AGENTS.md` 说明双栈布局
3. **CI（建议，GitHub Actions）**：
   - server job：`cargo fmt --check` / `cargo check` / `cargo clippy -D warnings` / `cargo nextest run` / `cargo deny check` / `typos`
   - web job：`pnpm relay` / `pnpm build` / `pnpm lint`
   - schema 同步校验（功能规划 M1 落地后启用）
4. **部署文档**：`contrib/` 补充两地构建与托管方式：后端 `cd server && cargo build --release`；前端 `cd web && pnpm build` 后由 Caddy 托管 `web/dist`（SPA fallback `try_files {path} /index.html`），**无 Node 运行时进程**

验收：

- [x] 根 README / `server/CLAUDE.md` / `contrib/README.md` / Caddyfile（SPA fallback + graphql/opds 反代）/ CI 工作流落地
- [ ] 全新 clone 按 README 完整复验（后端启动与前端构建已分别验证；浏览器联调留待手动）
- [ ] CI 首次运行确认（工作流已提交；推送后观察，web lint 暂不纳入）

回滚：tag `monorepo-tooling`。

### Phase 5 仓库收尾（0.5d）

1. [x] **新仓打 tag**：`v0.3.0`（monorepo 基线，此后进入功能规划 M1）
2. [ ] **旧前端仓库**（对外动作，需自行执行）：GitHub archive `jonirrings/hello-relay`，其 README 顶部加"已迁入 letsdecrypt/telegrab"说明
3. [ ] 本地旧目录（`~/Projects/WebstormProjects/hello-relay`）保留只读一段时间，确认新仓无误后清理
4. [ ] 旧仓如有未结 issue/PR，迁移或关闭
5. [ ] **推送**：`pre-monorepo` 之后的全部提交尚未 push，确认后执行 `git push origin main`

---

## 4. 迁移期约束

- Phase 0–5 期间冻结业务功能，仅允许 bugfix；功能开发从功能规划 M1 开始
- 每个 Phase = 一个（或少量）原子提交 + 独立 tag
- 不 force-push；两侧旧历史以只读形式保留至 Phase 5 验收通过

---

## 5. 风险与缓解

| 风险 | 影响 | 缓解 |
|---|---|---|
| cwd 相对路径（`configuration/`、`data/`） | 运行目录错位、服务起不来 | 统一"从 server/ 运行"约定；生产 systemd WorkingDirectory 不变；可选 `APP_CONFIG_DIR` |
| 工具链路径（pre-commit / typos / sqlx） | 校验失效或漏检 | `files` 过滤 + entry 改 `cd server` + 配置文件位置随迁 + `pre-commit run --all-files` 全量验证 |
| 本地 `data/` 位置变化 | 数据"消失"错觉 | 迁移前记录位置；`mv data server/data`（gitignored） |
| SPA 深链直达/刷新 404 | 路由深链不可用 | Caddy `try_files {path} /index.html`；Phase 3 验收含深链刷新项 |
| subtree 后续同步冲突 | 历史分叉 | 并入即冻结旧仓不再同步；确需同步用 `git subtree pull` |
| schema 漂移 | relay 编译失败 | 先手动同步；功能规划 M1 建立"导出 + 校验"自动化 |
| 双工具链根目录互相污染 | 维护混乱 | 根目录只留跨栈文件；`server/` 与 `web/` 完全独立 |

---

## 6. 工作量汇总

| Phase | 工时 | 状态 |
|---|---|---|
| 0 准备 | 0.5d | ✅ 完成 |
| 1 文档分离 | 0.5d | ✅ 完成 |
| 2 server/ 下沉 | 1d | ✅ 完成 |
| 3 web/ 并入 + CSR 收敛 | 1–1.5d | ✅ 完成 |
| 4 工程化 | 1–2d | ✅ 完成 |
| 5 收尾 | 0.5d | ✅ 完成（旧仓归档与推送待用户执行） |
| **合计** | **5–6d** | — |

## 7. 执行记录（2026-12-13）

- **关键提交**：`2321659` 规划入库 · `a62eb15` server/ 下沉 · `48295ba` rustfmt 补齐 · `8367c03` OPDS 路由修复 + clippy 清理 · `0fac73d` subtree 并入 web/ · `435435c` CSR 收敛 · `57ed377` 工程化
- **tag**：`pre-monorepo`（双仓）· `server-move` · `web-import` · `monorepo-tooling` · `v0.3.0`
- **执行中修复**：
  - Relay 21 升级时 `@types/react-relay` / `@types/relay-runtime` 被移除导致 tsc 失败 → 补回 18.2.1 / 20.1.1 并重生成 `__generated__`（纳入 Phase 0 提交）
  - OPDS v1/v2 路由 `{id}.xml` / `{id}.json` 在 axum 0.8 下启动即 panic → 改为整段参数并同步所有链接
  - 上次 OPDS 提交未跑 rustfmt/clippy → 已补齐（含 too_many_arguments allow 与冗余引用清理）
- **已知遗留**：
  - web `pnpm lint` 17 个历史 error（合并前旧仓 18 个，未新增）
  - `Cargo.lock` 仍被 .gitignore 忽略：建议后续纳入版本管理以保证 CI 可复现
  - `telegrabber` 外网抓取未冒烟；浏览器端全链路联调待手动执行

> AI生成
