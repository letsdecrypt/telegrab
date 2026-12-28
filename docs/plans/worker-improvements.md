# Worker 任务队列改进方案

> **实施状态（2026-12-28）**：以下多为改造前差距分析；已落地的核心项包括：任务超时 + 临时文件原子写入、按类型并发上限与优先级调度、持久化指数退避重试（`next_run_at` 迁移）、Dead 状态、CAS 状态转换、服务端（TaskType+目标）去重、`broadcast Lagged` 处理、进程重启 rehydrate、缓存失效钩子、队列单元测试。
>
> **未完成项**：GraphQL 暂把 Dead 映射为 `FAILED`，前端 `TaskStatus` 尚未暴露 `DEAD`；`taskStore` 的 `setTasks` 仅新增不更新、`cleanupCompleted` 删除 `FAILED`（`worker-improvements.md` §8 的前端低风险修复未执行）；worker 健康摘要接入心跳与更细指标仍为可选增强。
>
> 本文档分析 telegrab 当前 worker 任务队列实现与业界主流方案的差距，给出改进路径。
> 与 DFE 改造基本正交，可独立执行第一批修复；第二批（并发/重试/死信/缓存失效）在 DFE flow/fx 迁移后进行，避免与 worker 调用点重写冲突。
> 配套：`dfe-business-model.md`（流程/TaskType 映射/状态机）、`dfe-cache-plan.md`（缓存失效钩子）、`dfe-test-plan.md`、`infrastructure-improvements.md`。

## 1. 当前实现概述

### 1.1 架构

```
API/Worker → QueueState（内存 VecDeque + DashMap + broadcast + 可选 DB pool）
  → TaskWorker（多 worker 共享队列）
    → process_queue_with_guard（取出任务 → 注册 active → 处理 → 标记完成/失败 → 持久化）
```

### 1.2 核心组件

| 组件 | 文件 | 职责 |
|---|---|---|
| `QueueState` | `telegrab-task/src/queue.rs` | 内存队列（VecDeque）+ 活跃任务表（DashMap）+ task_store + 事件广播 + 可选 DB 持久化 |
| `TaskWorker` | `telegrab-task/src/worker.rs` | 取出任务 → 注册活跃 → 处理 → 清理/更新 |
| `persist::rehydrate` | `telegrab-task/src/persist.rs` | 启动时从 DB 恢复任务（Processing → Pending 重置，open 重入队，历史加载） |
| `watcher` | `telegrab-task/src/watcher.rs` | 文件系统监控 CBZ 目录 |
| `Task` | `telegrab-model/src/entity/task.rs` | 任务实体（id、类型、状态、重试计数） |

**部署/配置事实**：`worker.count` 在 `configuration.rs` 中有自定义反序列化：`0`（或非正数）明确表示“自动使用可用 CPU 核数”（`cached_cpu_count()`），不是不启动 worker；`base.yaml` 的 `worker.count: 0` 即自动模式。

### 1.3 任务类型（内部名 ↔ GraphQL 名 ↔ 流程）

| 内部 Rust `TaskType` | GraphQL `TaskType` | 触发 | 执行者 | 对应流程 |
|---|---|---|---|---|
| `HtmlParse { id }` | `ALBUM_PARSE` | 导入后自动入队 | Worker | 1b |
| `HtmlParseAll` | `HTML_PARSE_ALL` | 手动批量解析 | Worker | 1b（批量） |
| `DocDownload { id }` | `ALBUM_DOWNLOAD` | 用户点“下载”/任务链 | Worker | 2a |
| `PicDownload { id }` | `IMAGE_DOWNLOAD` | web 懒加载 / 封面下载 | Worker | 3 / 1b |
| `CbzArchive { id }` | `CBZ_ARCHIVE` | 下载完成后入队 | Worker | 2b |
| `ScanDir` | `SCAN_DIR` | 启动/手动扫描 | Worker | 维护 |
| `RemoveCbz { id }` | `REMOVE_CBZ` | 用户删除 CBZ | Worker | 维护 |
| `FSCbzAdded { path }` | `FS_CBZ_ADDED` | 文件系统监控 | Worker | watcher |
| `FSCbzRemoved { path }` | `FS_CBZ_REMOVED` | 文件系统监控 | Worker | watcher |

> `TaskType::DocDownload` 内部名在 album 命名迁移中**暂时保留**，避免破坏 `task.task_type` jsonb 历史数据；若将来重命名为 `AlbumDownload`，需配套 serde alias/数据迁移（见业务建模 §6）。

## 2. 与业界主流对比

对比对象：BullMQ（Node.js）、Celery（Python）、Sidekiq（Ruby）、Temporal（Go）。

### 2.1 差距总览

| # | 能力 | 当前 | 业界主流 | 严重度 |
|---|---|---|---|---|
| 1 | 任务超时 | 无整任务级超时（单 HTTP 有 reqwest 总 timeout） | 每任务独立超时/取消 | **致命** |
| 2 | 按类型并发控制 | 所有类型共享队列 | 按类型限制并发数 | **高** |
| 3 | 任务去重 | 入队有部分手工检查，无统一服务层去重 | 幂等键防重复入队 | **高** |
| 4 | 失败退避重试 | 仅手动重试（`max_retries` 字段已存在未用于自动重试） | 指数退避自动重试 | **中** |
| 5 | 优先级队列 | FIFO | 多优先级队列 | **中** |
| 6 | 死信队列 | 无 | 超限失败入 DLQ | **中** |
| 7 | 任务调度 | 无 | 延迟任务/定时任务 | 低 |
| 8 | 任务依赖 | 硬编码在 worker 中 | 声明式依赖链 | 低 |
| 9 | 运行中取消 | 仅 pending 可取消 | 运行中可中断 | 低 |
| 10 | Worker 心跳 | 无应用层健康上报（有 systemd 生命周期） | 定期心跳上报 | **中** |
| 11 | 指标可观测 | 无 | 队列深度/耗时/吞吐 | 低 |
| 12 | 任务分组 | 无 | 批量原子完成 | 低 |

---

## 3. 逐项分析与改进

### 3.1 任务超时（致命）

**当前事实（修正旧文档）**：
- `telegrab-core/src/fetch/mod.rs` 构造 HTTP client 时设置了 `.timeout(Duration::from_secs(config.timeout_secs))`（默认 60s）和 `.connect_timeout(30s)`。reqwest 的 `timeout` 覆盖从请求开始到响应体读取完成，**“连接建立后服务端 hang 住 reqwest 可能不触发超时”的说法不正确**。
- 真正缺少的是**整个任务级时间预算/取消**：`DocDownload` 顺序下载大量图片可能超长；`HtmlParseAll`/`ScanDir` 可能遍历大量条目；worker 卡住时没有 deadline。
- 特别注意：`CbzArchive` 使用 `tokio::task::spawn_blocking` 执行 zip 打包，用 `tokio::time::timeout` 包裹整个任务**不能取消已进入 blocking 线程的打包**（drop `JoinHandle` 只是分离任务），超时标记失败后旧打包线程仍可能继续写同一个 zip 文件，重试会产生并发写冲突。

**改进**：
```rust
// 概念：按任务类型设置整个任务的预算；超时后协作取消 + 清理，不依赖杀死 spawn_blocking
fn task_timeout(task_type: &TaskType) -> Duration {
    match task_type {
        TaskType::CbzArchive { .. } => Duration::from_secs(600),
        TaskType::DocDownload { .. } => Duration::from_secs(300),
        TaskType::HtmlParseAll => Duration::from_secs(600),
        TaskType::ScanDir => Duration::from_secs(300),
        _ => Duration::from_secs(120),
    }
}
```

实现要点：
- 在 `process_queue_with_guard` 中创建超时 future，并传入协作取消标志（`CancellationToken`/`AtomicBool`）给下载循环/遍历循环/打包前检查；超时时标记任务失败/可重试，**释放 active task / TaskGuard**，并广播事件。
- 下载写临时文件 + 原子 rename（`download_file` 产出的半文件不得覆盖最终文件）；打包写 `.tmp` 后 atomic rename；超时后重试需保证不会与旧任务同时写同一目标。
- `spawn_blocking` 内部也可检查取消标志/分块操作；若无法中断，至少保证临时文件名唯一且只有成功完成后 rename，避免破坏最终文件。
- 超时错误与普通失败区分（错误信息含超时秒数/任务类型），记录日志并递增重试计数策略（见 3.4）。
- 单元测试使用可控短超时/暂停时间或小任务验证；集成测试验证超时后 worker 可继续处理后续任务。

### 3.2 按类型并发控制（高）

**问题**：所有 `TaskType` 共享同一个 `VecDeque`，worker 无差别取出。如果入队 1000 个 `PicDownload`（懒加载），`HtmlParse` 和 `CbzArchive` 任务被饿死。

**改进**：按类型分队列 + 并发上限 + 优先级遍历。设计需满足：
- 使用现有 `TaskTypeKind`（与 9 个 TaskType 对应，含 `HtmlParseAll`、`ScanDir`、`RemoveCbz`、`FSCbzAdded`、`FSCbzRemoved`），不要遗漏；
- 并发计数与 active task 生命周期绑定（dequeue 时 +1，任务完成/失败/超时/guard Drop 时 -1），避免只增不减；
- 不要在持有 `DashMap` Ref 时 `.await`（把 `Arc<RwLock<VecDeque<Task>>>` clone 出来再 await），不要对临时值取可变引用；
- 配置覆盖**所有**类型（未列出类型使用安全默认上限，不能默认 `usize::MAX` 导致懒加载占满 worker）：

```yaml
worker:
  concurrency:
    html_parse: 2
    html_parse_all: 1
    doc_download: 2
    pic_download: 10
    cbz_archive: 1
    scan_dir: 1
    remove_cbz: 2
    fs_cbz_added: 2
    fs_cbz_removed: 2
```

- 优先级遍历建议顺序：`HtmlParse` / `HtmlParseAll` → `DocDownload` → `CbzArchive` → 维护类 → `PicDownload`（或根据业务调整；确保不会被低优先级任务饿死，同时不要长期饿死 `PicDownload`；可在每轮轮询/分时间片）。
- `TaskTypeKind` 可从 `TaskType` 映射，避免两套枚举漂移。

### 3.3 任务去重（高）

**问题**：对同一 album 两次下载入队可能创建两个任务；当前 `find_doc_in_queue`/`find_pic_in_queue` 只线性扫描 `tasks`（pending 队列），不覆盖已出队正在执行的任务；`enqueue_task` resolver 处有手工检查但其他调用方（`addAlbums`、`enqueueAlbums`、worker 封面任务、retry）没有统一去重。

**改进**：入队前统一查 pending + active + task_store，返回已有任务而非新建；由 QueueState 内部持锁保证并发 enqueue 的原子检查（或串行化 enqueue 路径）。

**去重键定义（必须覆盖全部 TaskType）**：

| TaskType | 去重键 | 备注 |
|---|---|---|
| `HtmlParse { id }` | `("html_parse", album_id)` | 同 album 解析只保留一个 pending/active |
| `HtmlParseAll` | 全局单例 | 已有 `is_parse_all_active` 可复用，需同时覆盖 pending |
| `DocDownload { id }` | `("doc_download", album_id)` | |
| `CbzArchive { id }` | `("cbz_archive", album_id)` | |
| `PicDownload { id }` | `("pic_download", pic_id)` | |
| `RemoveCbz { id }` | `("remove_cbz", cbz_id)` | |
| `FSCbzAdded { path }` | `("fs_cbz_added", path)` | path 规范化后比较 |
| `FSCbzRemoved { path }` | `("fs_cbz_removed", path)` | 同上 |
| `ScanDir` | 全局单例 | 已有 `is_scan_active` |

**语义**：
- `enqueue` 目前返回 `()`；若要返回已有任务或错误，需改为如 `Result<EnqueueOutcome, String>`（`Created(Task) | Existing(Task)`），并同步更新：
  - `GraphQL enqueueTask`/`enqueueAlbums`/`addAlbums`
  - worker 内部入队（封面下载、归档后续任务）
  - 持久化：返回 Existing 时不插入重复 task 行；Created 执行 DB insert + 内存入队。
- 并发保护：QueueState 内用 `Mutex`/锁保护“查重 + 插入”临界区，避免两个并发请求同时通过检查。
- 去重只作用于未完成任务（Pending/Processing）；已完成/失败/取消任务允许按用户操作重试/重新入队（重试本身有状态校验）。
- 重启后 `rehydrate` 重新加载 Pending/Processing 任务，需要重建去重索引（若使用）；DB 中可考虑未来加部分唯一索引作为跨重启保险，但优先内存锁 + 正确恢复。

### 3.4 失败退避重试（中）

**问题**：任务失败后 `mark_failed`，只能手动 `retry_task`；`max_retries: 3` 字段存在但未用于自动重试。

**改进（修正旧文档漏洞）**：
- **必须持久化待重试状态**：旧示例 `tokio::spawn(sleep)` 后只 `push_memory`，进程重启会丢失等待中的重试，且 DB 里仍可能记录 Failed，`rehydrate` 不会重新入队。应采用持久化字段（如 DB 增加 `next_run_at`/`available_at` 与状态 `Pending` 带延迟）或启动时扫描 `Failed` 且 `retry_count < max_retries` 的任务重新调度；至少在内存睡眠期间把状态先持久化为 Pending/带重试时间，并处理重启恢复。
- 失败分类：网络超时/临时 5xx 等可重试；4xx/非法 URL/解析永久错误/数据损坏不自动重试（直接 Failed 或 Dead 需产品定义），避免死循环。
- 退避：`base_delay * 2^(retry_count-1)`（如 1s, 2s, 4s, 8s 上限 2min），加少量 jitter；注意 `mark_requeued()` 会 `retry_count += 1`，若首次失败后调用，log/backoff 用递增后的值（第一次重试等待 2s 而非 1s，需要明确或调整顺序）。
- `retry_count` 与 `max_retries` 语义：自动重试耗尽后进入 `Dead`（见 3.6）；手动 retry 是否重置计数/允许恢复 Dead 需明确并在 domain `task_rules` 实现。
- 任务处理需幂等（下载跳过已有文件、DB 更新可重入、CBZ 临时文件+rename），否则重试会放大副作用。

```rust
// 概念示例：状态转换先持久化，再延迟入队；重启由 rehydrate 恢复
fn handle_failure(queue: &QueueState, mut task: Task, error: String) {
    if can_auto_retry(task.retry_count, task.max_retries) && is_transient(&error) {
        task.mark_requeued();
        task.error = Some(error);
        // 持久化 Pending + next_run_at（或依赖启动重调度），不要只丢进内存 sleep
        queue.persist_state(&task);
        queue.schedule_delayed(task, backoff(task.retry_count));
    } else if task.retry_count >= task.max_retries {
        task.mark_dead();
        queue.persist_state(&task);
    } else {
        task.mark_failed(error);
        queue.persist_state(&task);
    }
}
```

### 3.5 优先级队列（中）

**问题**：`VecDeque` FIFO，`HtmlParseAll`、`ScanDir`、`PicDownload` 平等。

**改进**：见 3.2 的按类型并发 + 优先级遍历；不引入显式 priority 字段（按类型优先级更简单易解释）。若要给单任务优先级，需在 Task/TaskType 增加字段并同步持久化，当前无需求。

### 3.6 死信队列（中）

**问题**：失败任务留在 `task_store` 中，无告警、无清理策略；`auto_cleanup` 实际只清理部分终态（见 4.6）。

**改进**：统一自动重试耗尽后的终态。建议新增 `TaskStatus::Dead`（或保留 `Failed` 并单独 `dead_lettered` 标记；**本文档建议 `Dead`**）：
- 在 model `TaskStatus` 增加 `Dead`，DB `task.status` 为 text，无需新增迁移列（但需确认历史数据与读写映射）；
- 更新 `telegrab-db/task.rs::status_to_str/status_from_str`、`find_recent_finished`、`find_open`、`reset_processing`、cleanup/prune 逻辑；
- GraphQL `TaskStatus` enum 通过 derive 自动增加 `DEAD` → 触发 schema sync check → 必须同步 `web/schema.graphql`、前端 `taskStore.ts` 的 `TaskStatus` 联合类型/统计/清理逻辑、`useTaskSubscription` 等；
- `auto_cleanup`/清理任务对 Dead 记录告警（限频日志/指标），是否自动清理 Dead 需明确策略（建议保留较长时间或人工确认后再删）；
- 手动 `retryTask` 是否允许重试 Dead 任务需在 GraphQL 文档/前端提示中明确；旧 `retry_task` 允许 Failed/Cancelled，扩展时同步状态转换规则 `domain/task_rules`；
- 测试覆盖：达到 max_retries → Dead、重启后 Dead 历史可见、清理不误删未完成、GraphQL/前端能显示 Dead。

### 3.7 Worker 健康上报（中）

**问题**：worker 没有应用层健康状态；无法区分“worker 正常等待任务”“worker 卡死”与“队列堆积”。但 infrastructure 文档已有一个集中式 `sd_notify` watchdog 心跳任务（在 api/main 中），**不要每个 worker 再单独发 WATCHDOG=1**。

**改进**：
- `QueueState` 暴露只读健康摘要：各类型 pending 数、active 数、worker 数、最近任务完成/失败时间等。
- 由 api/main 的集中式心跳任务（`infrastructure-improvements.md` §2.3.3）在发送 `WATCHDOG=1` 时，可附带 `STATUS=...` 摘要（通过共享状态读取），或暴露 metrics/日志；不要在 worker `start()` 里另起 sd_notify 循环（避免重复心跳、`self` 生命周期/`mut interval` 编译问题，以及多个 worker 互相覆盖 STATUS）。
- 若需要区分 worker 卡死：可记录每个 worker 最后循环时间戳/当前任务开始时间；心跳任务检测超过阈值无进展可在日志/健康状态中告警（不一定要杀进程）。
- 非 systemd 环境：健康摘要通过 `/api/health` 或日志输出即可。

### 3.8-3.12 低优先级项

| # | 能力 | 改进方向 | 建议 |
|---|---|---|---|
| 7 | 任务调度 | `next_run_at` + 轮询/延迟队列 | 按需，重试需要时在 3.4 中引入持久化调度 |
| 8 | 任务依赖 | 声明式 `depends_on` 字段 | 不建议——当前流程 `HtmlParse → PicDownload/DocDownload → CbzArchive` 在 worker/api 中显式编排已足够 |
| 9 | 运行中取消 | 取消标志 + worker 检查点 | 按需，当前 pending 取消已够用；若做到需与 3.1 超时协作取消共用机制 |
| 11 | 指标可观测 | `metrics` crate 暴露 Prometheus 指标 | 按需；至少先有结构化日志与健康摘要 |
| 12 | 任务分组 | `TaskGroup` + 原子完成 | 不建议——当前无批量原子完成场景 |

---

## 4. 其他设计缺陷

审查代码时发现以下非任务队列类缺陷（事实已按当前源码核对）：

### 4.1 `panic = "abort"` 与 worker panic 冲突

**问题**：release profile `panic = "abort"`，worker 中任何 `unwrap`/`expect`/`panic!`/`unreachable!` 都会 abort 整个进程。`ActiveTaskGuard` 的 Drop 不会在 abort 时执行——进程直接消失。

**影响**：worker 处理畸形数据时 panic → 整个进程 abort → systemd 重启 → 用户看到服务中断。

**改进**：见基础设施改进文档 §2（进程崩溃可观测性）与本文 §4.11/§6.1；保持 `panic=abort` 的同时清理 panic 路径，并为启动/panic 日志/systemd 配置补齐（注意不是 `catch_unwind` 隔离）。`ActiveTaskGuard` 仅在 unwind 场景有效，abort 场景依靠 `persist::rehydrate` 的 Processing→Pending 恢复，需确保恢复幂等。

### 4.2 `update_task` 竞态/guard 顺序（依赖 4.9）

**问题**：当前 `process_queue_with_guard` 先 `task.mark_processing()` + `update_task`，返回 true（因为当前实现恒 true，见 4.9）后才 `register_active_task` 和创建 `ActiveTaskGuard`。旧文档说“`update_task` 返回 false 时 active 未清理”的路径在当前实现下不会发生，因为 `update_task` 永远返回 true；一旦按 4.9 实现 CAS，该窗口才会出现。

**改进**：
- 先实施 4.9 的原子状态转换（CAS）；
- 在 CAS 成功/或先注册 active 后，立即建立 guard，确保任何提前返回都由 guard 清理 active_tasks；
- 推荐顺序（在 CAS 返回 true 后创建 `ActiveTaskGuard`，或先建 guard 再 CAS 并在失败时提前 drop 清理）：
  ```rust
  // 版本 A：先注册 active + guard，再 CAS；CAS 失败时 guard Drop 清理 active
  self.queue_state.register_active_task(&task, self.worker_id).await;
  let _active_guard = ActiveTaskGuard { queue_state: self.queue_state.clone(), task_id: task.id.clone() };
  task.mark_processing();
  if !self.queue_state.update_task_cas(&task).await {
      return Ok(Some(false)); // guard Drop 清理 active_tasks
  }
  ```
- 注意 active 计数（3.2）也要在 guard Drop/完成时递减，避免只注册不清理。
- 增加并发/重复任务测试。

### 4.3 `rehydrate` 与 `Cancelled` 状态

**现状**：`reset_processing` 只将 `Processing → Pending`，不恢复 `Cancelled`。这是正确行为（Cancelled 不应自动恢复）；`retry_task` 可手动将 Failed/Cancelled 重置为 Pending。**此项不是缺陷**，保留行为并补测试（重启后 Cancelled 保持、Failed/Cancelled 手动重试可恢复、Pending/Processing 自动重入队）。

### 4.4 `find_doc_in_queue` / `find_pic_in_queue` 线性扫描

**问题**：遍历整个 `tasks` VecDeque，O(n)；且只查 pending 队列，不包含 active tasks/task_store，与 3.3 去重需求不匹配。

**改进**：为每种类型维护索引（例如 `DashMap<DedupKey, TaskId>` 或按类型 HashSet<i32>），并在 enqueue/dequeue/完成/取消/清理/重试/rehydrate 时同步维护。索引必须覆盖 pending + active（或至少查询两处）；维护路径要集中避免遗漏。若短期不想引入索引，至少让 `find_*` 同时检查 `tasks`、`active_tasks`、`task_store` 并正确处理锁顺序。

### 4.5 `broadcast::channel(1024)` 容量与慢订阅者（修正）

**问题**：`broadcast::channel(1024)` 固定容量。**tokio broadcast 的 `send` 是非阻塞的，不会阻塞发送方，也不会让发送方丢消息**；如果订阅者消费慢，接收端会收到 `RecvError::Lagged(n)`，表示该订阅者跳过了 n 条事件。旧文档“send 可能阻塞或丢弃”及“改为 mpsc”是不准确的（mpsc 是单消费者模型，无法直接支持多个 GraphQL subscription 的 fan-out）。

**改进**：
- 在 GraphQL subscription resolver 中正确处理 `Lagged`（记录 warn、触发前端重新拉取 `tasks`/`activeTasks` 或重建流），保证丢失中间事件后客户端可恢复；
- 事件本身可精简（`TaskAdded/Updated` 携带必要字段），对高频进度事件限频/合并；容量可按业务事件峰值估算（如 `max(1024, max_total_tasks * 2)`），但不能代替 Lagged 处理；
- 如需每订阅者独立缓冲，可在 subscription 层为每个连接建独立 channel/队列并做背压，而不是把全局 broadcast 换 mpsc；
- 测试 Lagged 场景（慢订阅者不阻塞 worker/API）。

### 4.6 `auto_cleanup` 清理策略（修正事实）

**问题（实际代码）**：`cleanup_completed_tasks(keep_recent)`：
- 对 `Completed`：按 `created_at` 保留最近 `keep_recent` 条，其余删除；
- 对 `Failed`：仅在 `task_store.len() > max_total_tasks` 时裁剪最老的失败任务；
- `Cancelled`：当前永不清理；
- 删除后调用 DB `delete_by_ids`；DB 侧还有 `prune_completed` 只按 Completed 清理；
- memory 与 DB 的清理规则不完全一致（例如 DB 中 Failed/Cancelled 历史与内存不一致），重启恢复使用 `find_recent_finished`（Completed/Failed/Cancelled）。

**改进**：明确统一的终态保留策略：`Completed` 按 keep_recent；`Failed`/`Cancelled`/`Dead` 按 TTL 或最大数量保留可配置；清理时同时更新内存 `task_store` 与 DB（事务/幂等）；`Dead` 清理记录告警。文档/测试按实际策略验证，不要写成“只看 Completed”。

### 4.7 `worker.count: 0` 含义（已验证，非缺陷）

**事实**：`configuration.rs::deserialize_worker_count` 明确：`0`/非正数 → `cached_cpu_count()`（`available_parallelism()`，失败回退 4）。`base.yaml` 的 `count: 0` 就是“自动使用 CPU 核数”。**旧文档“0 含义不明/可能不启动”是误判**。

**建议**：在配置文档（`docs/configuration.md`）中说明该语义并加配置解析单测；无需修改行为。

### 4.8 `GracefulShutdown` 与 `QueueState` 的 active 计数（重新评估）

**现状**：`GracefulShutdown.active_tasks`（AtomicUsize）由 `TaskGuard` 管理；`QueueState.active_tasks`（DashMap）由 `register_active_task`/`unregister_active_task` + `ActiveTaskGuard` 管理。两个 guard 都在 `process_queue_with_guard` 内：`TaskGuard` 覆盖整个任务处理函数，`ActiveTaskGuard` 在 `Some(task)` 分支内创建与清理（且正常路径显式 `unregister_active_task`）。

**风险**：`wait_for_completion` 只等 `GracefulShutdown.active_tasks`；若两者生命周期/清理出现偏差（例如未来 guard 顺序调整、panic/abort 恢复、active 注册在 guard 创建前），关闭流程不会等 `QueueState` 剩余条目。旧文档对具体竞态窗口的时序描述不准确，但“双计数器存在不同步风险”本身成立。

**改进**：优先合并为单一计数源（例如 active task 表即事实源，`GracefulShutdown` 读取它或由同一 guard 维护两者）；若保留双计数器，`wait_for_completion` 同时检查两者，并加测试覆盖正常完成/失败/提前返回/超时路径。

### 4.9 `update_task` 总是返回 `true`（当前实现）

**事实**：`queue.rs::update_task` 目前无条件返回 `true`，不做状态匹配/冲突检测（尽管日志文案提到可能被其他 worker 处理）。

**改进**：实现 CAS（Compare-And-Swap）语义——只有当前状态符合允许的转换且期望版本匹配时才更新，避免重复/并发 worker 覆盖终态：
- 内存侧在 `task_store` 上以锁/DashMap `entry` 原子比较旧状态（如 Pending→Processing、Processing→Completed/Failed/Cancelled/Pending retry 等）；
- 同时更新 DB 时使用条件 UPDATE（`WHERE id=$1 AND status=$expected`）或事务，检查 rows_affected；内存与 DB 失败策略需明确（DB 失败记录告警/重试，避免内存与持久化长期不一致）；
- `Task` 可增加 `version`/`updated_at` 字段做乐观锁，或依赖 status 转换表；
- 与 4.2 顺序修复、3.3 去重、3.4 重试一起测试。

### 4.10 Worker 忙循环

**现状**：`wait_for_task(Some(5s))` 在无任务时最多等 5 秒（或 notify），若 notify 后任务被其他 worker 取走，`process_queue_with_guard` 返回 `Ok(Some(false))`，外层继续循环；由于 `wait_for_task` 有 5s 超时，一般不会形成 100% CPU 忙循环，旧文档描述偏严重。但在高并发 notify 抖动/错误循环下可能有无效轮询。

**改进**：可做轻量退避（如 `Ok(Some(false))` 后 short sleep/让出），并把 `wait_for_task` 与 worker 循环错误处理限频；不是高优先级，需压测验证。

### 4.11 Worker/相关代码中的 `unwrap`/`expect`/`panic!`（在 `panic=abort` 下杀进程）

已核对当前源码（行号可能随改动变动）：

| 文件 | 位置/代码 | 风险 |
|---|---|---|
| `watcher.rs` | 约 58, 71：`path.file_name().unwrap()` | 异常路径名可能 None（根路径等） |
| `worker.rs` | 约 342：`save_dir.to_str().unwrap()` | 非 UTF-8 路径 panic |
| `worker.rs` | 约 399, 431：`file.file_name().unwrap()` | 文件系统条目异常 |
| `queue.rs` | 约 322-337：`self.task_store.get(a).unwrap()` | 排序过程中任务被清理/移除 |
| `core/src/fetch/mod.rs` | 约 270, 278, 290：`Selector::parse(...).expect(...)` | 常量 selector 理论安全，但 panic=abort 下仍杀进程 |
| `core/src/service/tag_suggestion.rs` | 多处 `Regex::new(...).unwrap()`（LazyLock） | 理论上常量正则安全，但可用 `expect`/预编译错误处理 |
| `telegrab-db/task.rs` | `status_from_str` 的 `unreachable!` | DB 未知/旧状态字符串直接 abort（见 6.1） |

**改进**：全部改为 `Result` 传播或安全默认值（`file_name().map(...).unwrap_or_else`；`to_str().unwrap_or("/unknown")`；排序前过滤/克隆 ID 避免持锁 unwrap）；`Selector`/`Regex` 可保留 `expect` 但需接受其初始化失败即编程错误，或改为 `LazyLock<Result<...>>` 降级。优先修复运行时可触发路径（watcher/worker/queue/task status），并加鲁棒性测试。

### 4.12 `get_tasks` 返回全量任务无分页

**事实**：`QueueState::get_tasks` 返回 `task_store` 全部任务，GraphQL `tasks: [Task!]!` 无参数（与业务建模流程 6 一致）。如果积累大量历史任务，查询/序列化开销大。

**改进**：若增加分页（`tasks(limit, offset)` 或 cursor），需作为独立 GraphQL schema 变更同步前端、Relay 重新生成和测试；优先结合 4.6 清理策略控制 `task_store`/DB 历史数量；或后端限制默认返回数量并带 `hasMore`。不要与 5.1/5.8 分页统一混在一起。

### 4.13 OPDS 和资源服务无认证

**事实**：GraphQL mutation 有 `AdminAuth`（`X-Admin-Token`）保护；queries/subscriptions 公开；OPDS feed（`/opds/v1/*`、`/opds/v2/*`）和资源服务（`/resource/pic/*`、`/resource/cbz/*`）无认证。**私网部署可接受，不改代码**；若未来公网部署需增加认证/反向代理保护。

### 4.14 GraphQL 请求体大小限制

**现状**：未在应用中显式配置 GraphQL 路由请求体大小限制（axum 可能提供框架默认 `DefaultBodyLimit`，具体以当前版本/路由配置为准，需验证），批量导入极大 JSON 可能消耗内存/CPU。

**改进**：显式设置 GraphQL body limit（如 1–2MB）并在超大请求返回 413；私网可暂缓，但建议在安全加固时明确配置，避免依赖默认行为。

### 4.15 GraphQL API 无速率限制

**现状**：无速率限制；私网部署可接受。若公网部署，增加反向代理限流/应用层限流，避免大量 `addAlbums`/`enqueueTask` 压垮 DB/worker。

### 4.16 图片下载无磁盘空间检查

**问题**：worker 下载前不检查磁盘空间；磁盘满会失败并可能留下半下载文件。

**改进**：下载前检查 `save_dir` 所在挂载剩余空间（`statvfs`/`fs2`），低于阈值返回明确错误并保留半文件清理；所有下载写临时文件后原子 rename，失败/超时清理 tmp；补测试（可用 mock/小配额或单元测试检查逻辑）。

### 4.17 CBZ 归档无并发控制——同一 album 可被多个任务归档

**问题**：多个 `CbzArchive` 任务可同时入队（用户重复入队/重试），worker 同时写同一个 CBZ 文件。

**改进**：由 3.3 服务端去重（`("cbz_archive", album_id)` 覆盖 pending+active）阻止重复入队；归档写唯一临时文件并最终原子 rename；若已有其他归档任务正在运行，新任务应返回已有或排队，不并发写同一目标。

### 4.18 `fetch/mod.rs` 的 `Selector::parse` 每次调用都重新解析

**问题**：`parse_telegraph_post` 每次调用都 `Selector::parse("h1")`、`Selector::parse("time")`、`Selector::parse("img")`；常量 selector 重复解析。

**改进**：用 `LazyLock` 缓存 `Selector`（见 4.11 关于 panic 的注意）；这属于性能优化，可随 DFE 把解析逻辑迁到 domain 时一并处理（domain `parse_telegra_html` 内用 `LazyLock` 常量 selector）。

---

## 5. 其他设计缺陷（GraphQL / OPDS / 前端 / 配置）

### 5.1 `albums` query 的 legacy_path 与 offset 分页混合

**问题**：`albums` query 在无过滤且 `sort_by = Id` 时使用 legacy cursor path（cursor = album_id 行 ID 语义），有过滤时切换到 offset path（cursor = 行偏移量 `offset_to_cursor`）；两种 cursor 语义不同，从无过滤翻到有过滤时可能分页错乱。

**建议（修正）**：**不要统一为 offset 分页**——业务建模明确 `albums` 是用户游标/Relay Connection（流程 5），`albumList` 是管理员 offset（流程 5b）；前端 Gallery 使用 `usePaginationFragment`/Relay Connection，删除游标分页是破坏式 API 改造。正确做法是：统一 `albums` 内部的 cursor 语义（例如过滤/无过滤都使用同一 offset-cursor 编码或统一稳定键集分页），并保留 `AlbumsConnection` 接口；如确需评估 offset 统一，单独立 RFC 并同步前端/schema/Relay。

### 5.2 列表查询的 count + list 两次 DB 往返

**问题**：`albums`/`albumList` 每次请求先 count 再 list，两次 DB 往返；大表 count 可能慢。

**改进**：
- 短期：可选缓存层（`dfe-cache-plan.md`）缓存列表/结果与 count（写后版本失效）；或仅缓存 count 短 TTL；
- 长期：如前端需要精确 total（Relay Connection/`AlbumSearchResult`），保留 count 但可评估合并/窗口函数/覆盖索引；如可改为 `hasNextPage` 则调整 schema/前端（需独立评估）。

### 5.3 DataLoader 的 LruCache 容量 1000 固定

**问题**：`attach_request_loaders` 为每请求创建多个 DataLoader，LruCache 容量固定 1000；图集库 >1000 时同请求内可能重复查询。

**改进**：按实体类型差异化配置容量（album 10000，tag 500 等），或改为不依赖请求内缓存容量（评估内存）；属于 GraphQL 性能优化。

### 5.4 `batch_add_tags_to_album` / `batchTagAlbums` 逐条插入

**事实**：`batch_add_tags_to_album` 对每个 tag 查询/插入；`batch_tag_albums` 对 album×tag 嵌套循环逐条 insert/remove；批量打标签 100 album × 5 tag = 500 次往返。

**改进**：用批量 SQL（`INSERT ... SELECT ... UNNEST(...) ON CONFLICT DO NOTHING`、批量删除），一次/少量 DB 往返；注意归属 DFE 后 api 事务 + fx 实现；补并发/重复关联测试。

### 5.5 OPDS feed 无缓存

**问题**：OPDS feed 每次请求查 DB 生成 XML/JSON，阅读器可能轮询；另外当前未按 status 过滤（见业务建模流程 8 需修正为 `status >= 2`）。

**改进**：先修正 status 过滤（`status >= 2`）；再接可选缓存（OPDS feed 短 TTL + 写后版本失效，见 `dfe-cache-plan.md`）。

### 5.6 `database.auto_migrate: true` 生产环境风险

**问题**：`base.yaml` 中 `auto_migrate: true`，`production.yaml` 未覆盖，生产启动会尝试自动迁移；迁移失败可能导致 schema 不完整/服务不可用，且与显式备份/回滚流程冲突。

**改进**：生产 `production.yaml` 设 `auto_migrate: false`，部署脚本显式 `sqlx migrate run`（先备份，失败 fail-fast）；开发环境保持 `true`；配合基础设施 §1 的迁移集中与测试。

### 5.7 无数据库连接池监控

**问题**：`PgPool` 无连接池状态监控（活跃连接数、等待队列、获取超时）；耗尽时请求阻塞无告警。

**改进**：定期（如 60s）记录/暴露 `pool.size()/num_idle()/max_size()` 等（当前 sqlx 版本 API 以实际为准），或暴露 metrics；阈值告警；日志限频。

### 5.8 前端 Relay 游标分页与 offset 分页混用

**问题**：前端 Gallery 用 `usePaginationFragment`（游标分页），AlbumSearch 用 `useLazyLoadQuery` + page/pageSize（offset 分页）；两种分页共存增加复杂度。

**建议（修正）**：业务建模明确两种分页并存——`albums` 用户浏览保持游标/Relay Connection，`albumSearch`/`albumList` 管理员/搜索保持 offset。**不要为了简化而删除 Gallery 游标分页**；可以在设计系统/查询层封装两种分页 hooks，统一 UI 分页控件接口，降低使用复杂度。

### 5.9 GraphQL schema 中 `albums` query 参数过多

**事实修正**：`albums` query 实际有 **13 个参数**（`after, before, first, last, order, title, status, tagIds, dateFrom, dateTo, minCount, maxCount, sortBy`），不是旧文档的 11 个；且现有 schema 字段是 camelCase（`tagIds`/`dateFrom` 等），不是 snake_case。

**改进**：用 Input Object（`AlbumFilterInput` / `AlbumPaginationInput`）封装可读性更好，但这是 **GraphQL schema 破坏式/兼容式变更**：需同步前端所有 query（Gallery、Search 等）、Relay 重新生成、测试；建议作为独立 GraphQL 演进 RFC，保留旧参数兼容窗口，不与 DFE/worker 队列改进捆绑。

### 5.10 `useEnqueueTask` 的 `useEffect` 依赖/组件重挂载问题

**事实**：`useEffect` 依赖 `[commitMutation, id, status, isRequested, markAsRequested]`；`downloadStore` 为内存 zustand store，组件重挂载/页面刷新可能丢失 `requestedIds` 导致重复入队（服务端去重是关键兜底，见 3.3）。

**改进**：`downloadStore` 持久化到 sessionStore/localStorage（注意过期/清理），或在 `useEnqueueTask` 用 ref 标记；同时依赖服务端 3.3 去重。与旧 §7.5 为同一问题，合并不再重复。

---

## 6. 其他设计缺陷（数据库 / SQL / 安全）

### 6.1 `task.rs` 中的 `unreachable!` 在 `panic = "abort"` 下杀进程

**问题**：`telegrab-db/src/task.rs::status_from_str` 对未知状态 `unreachable!("unknown task status {other}")`。若 DB 中有未知/旧状态字符串（手工修改、enum 扩展/回滚不匹配、迁移错误），读取任务时直接 panic/abort。且 `decode_all` 的 `filter_map(Task::try_from)` **无法捕获该 panic**（panic 发生在 `status_from_str` 内而非返回 Err），所以“行解码失败跳过”的保护失效。

**改进**：`status_from_str` 返回 `Option<TaskStatus>`/`Result`；`Task::try_from` 对未知状态返回 `serde::de::Error` 或自定义错误，由 `decode_all` 记录 warn 并跳过/标记；API 查询/持久化状态转换时也校验；补未知状态行测试。

### 6.2 SQL 拼接中的 `AssertSqlSafe` 绕过安全检查

**问题**：`telegrab-db/src/doc.rs` 的 `find_page`、`find_cursor_with_cursor`、`find_cursor_no_cursor` 使用 `AssertSqlSafe(format!(...))` 拼接 SQL。虽然 `sort_clause`/`pagination_clause` 目前由 service 生成（非直接用户输入），但绕过 sqlx 安全检查，生成逻辑若有 bug 会引入注入。

**改进**：DFE 后按命名约定 §3.2 使用 `SortSpec`/`PageWindow` 结构体，fx 内部用白名单 match + `QueryBuilder` bind 参数，彻底去掉 `AssertSqlSafe` 字符串拼接；加排序/分页/特殊字符测试。

### 6.3 `find_page` 接收 SQL 片段——SQL 知识泄漏到 service 层

**问题**：`find_page(pool, sort_clause: &str, pagination_clause: &str)` 接收 SQL 片段；`service::doc::get_docs` 中生成 ORDER BY/LIMIT/OFFSET 字符串，SQL 知识不在 fx。违反 DFE。

**改进**：见命名约定 §3.2——fx 接收 `SortSpec`/`PageWindow` 等结构，内部映射 SQL；同时清理 OPDS/其他调用 `find_page` 的 SQL 片段拼接（`telegrab-db/src/opds.rs` 的 `sort_clause`/`pagination_clause` 也需迁移）。

### 6.4 tag.rs 的手动 `FromRow` 映射易失同步

**问题**：`tag.rs` 中 `AlbumTagRow`/`TagAlbumRow` 手动 `FromRow` 与 `From<...> for Tag/Doc` 手动映射，DB schema 变化需手动同步。

**改进**：DFE 后 entity 直接 derive `FromRow`（或用 `#[sqlx(rename = ...)]` 对齐列），删除手动中间结构体；涉及查询结果多表字段时用明确的 select alias，补测试。

### 6.5 OPDS 代码在 `telegrab-db` crate 中而非独立模块

**问题**：`telegrab-db/src/opds.rs` 的 `PaginatedDocs`/查询逻辑与 doc/pic/tag CRUD 混在一起；且当前查询未过滤 `status >= 2`。

**改进**：DFE 后 OPDS 查询改为 fx 的过滤查询（`status >= 2`），XML/JSON 生成留在 api/opds；删除 `telegrab-db/src/opds.rs` 或将其收拢为 fx/db 查询函数；补状态过滤测试（含 status=3）。

### 6.6 前端 `@dangerously_unaliased_fixme` Relay workaround

**问题**：`AlbumBrowse.tsx` 中 `@dangerously_unaliased_fixme` 是 Relay 已知 workaround，未来版本可能移除/改变行为。

**改进**：跟踪 Relay 版本更新（当前 `react-relay`/`relay-compiler` 21.0.1 锁定），在升级时重新验证并移除/替换该 workaround；结合前端改造测试。

---

## 7. 其他设计缺陷（前端）

### 7.1 Relay WebSocket 无限重试无上限

**事实**：`RelayEnvironment.ts` 中 `retryAttempts: Infinity` + `shouldRetry: () => true`，指数退避最大 30 秒，服务器持续不可用时前端无限重连。

**改进**：设最大重试次数（如 10 次）并提示用户网络不可用（可提供手动重连）；注意与后台自动刷新协作。

### 7.2 HTTP fetch 无超时

**事实**：`fetchFn` 中 `fetch(HTTP_ENDPOINT, ...)` 无超时设置，服务器 hang 住时 UI 请求无限等待。

**改进**：用 `AbortController` + 超时（如 30s），超时后 toast/错误边界提示并允许重试；确保清理 timeout。

### 7.3 `adminTokenHeaders()` 每次请求读 localStorage

**事实**：`adminTokenHeaders()` 每次 GraphQL 请求都 `localStorage.getItem`，频繁请求有性能/同步开销（且多处依赖 global localStorage，测试/SSR 需注意）。

**改进**：`adminTokenStore` 内存态 + subscription 同步变更，请求时读取缓存值；变更时更新 localStorage。

### 7.4 前端无全局加载状态

**问题**：用户操作后无即时反馈，依赖 GraphQL 响应更新 UI；慢请求不知是否提交。

**改进**：mutation 乐观更新（注意失败回滚）或全局 loading/进度提示（可复用现有任务面板/Toast）。

### 7.5 与 §5.10 重复

`useEnqueueTask` 的 `useEffect`/重挂载去重问题已在 §5.10 统一描述，此处不再重复，避免文档两处漂移。

---

## 8. 其他设计缺陷（前端状态管理）

### 8.1 `taskStore` 的 `cleanupCompleted` 删除 FAILED 任务

**事实**：`removeCompletedFromStore` 删除 `COMPLETED` 和 `FAILED` 任务；`cleanupCompleted` 本地清理后用户无法查看失败详情。

**改进**：本地只删除 `COMPLETED`，保留 `FAILED`（及未来 `DEAD`），由服务端策略/用户手动清理或重试；与服务端 `cleanupCompleted` 策略区分（本地仅镜像清理，服务端是事实源）。

### 8.2 `taskStore` 的 `setTasks` 不更新已有任务

**事实**：`setTasks` 中 `if (!state.tasks.has(task.id))` 只添加新任务，不更新已有任务；subscription 推送更新后的任务需依赖 `setTask`，若使用 `setTasks` 会保留旧状态。

**改进**：`setTasks` 改为 upsert（`state.tasks.set(task.id, task)`，有则覆盖/合并）；补 store 单测。

### 8.3 测试覆盖基线（修正）

**事实**：全项目 38 个 `#[test]`/`#[tokio::test]` 分布在 **8 个文件**：`service/doc.rs`、`service/tag_suggestion.rs`、`telegrab-core/tests/{archiver,parser,tag_suggestion}.rs`、`schema/helper.rs`、`schema/stats_query.rs`、`telegrab-task/tests/queue.rs`。已有部分无 DB 集成测试（parser/archiver/tag_suggestion/queue），但**没有 PostgreSQL/API 集成测试**；CI 已有 `cargo test -- --ignored` 步骤（当前无 `#[ignore]` 测试）。

**改进**：测试补齐见 `dfe-test-plan.md`；文档/汇报中用准确基线，避免“无任何集成测试/4 个文件”的误导。

---

## 9. 推荐改进路径

### 第一批（立即，独立于 DFE，2-3 天）

| # | 改进 | 工作量 | 依赖 | 备注 |
|---|---|---|---|---|
| 4.9 | `update_task` CAS（内存+DB 条件更新） | 中 | 无（与 4.2 一起设计） | 先做状态转换/单元测试 |
| 4.2 | guard 顺序修复 | 小 | 4.9 | 与 4.9 同批，不能单独声称修复竞态 |
| 3.3 | 服务端去重（覆盖全部 TaskType、pending+active+store） | 中 | 4.4/4.9 可并行 | 需改 `enqueue` 签名并更新调用方 |
| 4.4 | 类型/去重索引（避免线性扫描） | 小 | 3.3 | 与去重共用索引 |
| 4.5 | broadcast Lagged 处理 + 事件精简 | 小 | 无 | 不改 mpsc |
| 3.1 | 任务超时（协作取消 + 原子文件写） | 中 | 需先补临时文件/rename | 不依赖 DFE，但先做下载/归档原子性 |
| 4.6/4.7 | cleanup 行为修正/文档化 worker.count | 小 | 无 | 4.7 仅为文档化与测试 |
| 4.11 部分 | 运行时路径 unwrap 清理（watcher/worker/queue/status_from_str） | 小 | 无 | 可按文件小步提交 |
| 4.5/7.x | 前端低风险修复（fetch timeout、WS重试上限、taskStore upsert/保留 FAILED） | 小 | 无 | 独立分支 |

### 第二批（DFE flow/fx 迁移后同步，3-5 天）

| # | 改进 | 工作量 | 依赖 |
|---|---|---|---|
| 3.2 | 按类型并发控制 + 全类型配置 | 中 | DFE crate/flow 迁移后（worker 调用点已稳定） |
| 3.4 | 持久化退避重试（含重试分类/幂等） | 中 | 3.6 终态、3.9 CAS/任务表 |
| 3.6 | 死信状态 Dead + schema/前端/DB 同步 | 中 | 3.4、模型/DTO、前端 store |
| 3.7 | Worker 健康摘要接入集中心跳 | 小 | 基础设施 §2.3.3 |
| 缓存失效钩子 | worker 提交后失效 album/列表/OPDS 缓存（PicDownload/DocDownload/解析/归档/删除/修复） | 小 | `dfe-cache-plan.md`、DFE flow 迁移 |
| 4.8 | active 计数单一来源/关闭等待修正 | 小 | 任务运行时稳定 |
| 4.12/5.x | 任务分页/批量 SQL/DataLoader 容量等按需 | 中 | 独立 GraphQL/性能 RFC |

### 第三批（按需）

| # | 改进 | 工作量 | 建议 |
|---|---|---|---|
| 3.5 | 优先级队列 | 中 | 3.2 并发控制已覆盖，按类型优先级即可 |
| 4.16 | 磁盘空间检查/预分配 | 小 | 下载链路稳定后 |
| 5.5 | OPDS 缓存 | 小 | 依赖可选缓存层（`dfe-cache-plan.md`） |
| 5.9 | GraphQL Input Object 重构 | 中 | 单独立 RFC，同步前端/schema |
| 5.1 | albums cursor 语义统一 | 中 | 单独立 RFC，保持 Relay Connection |
| 3.8-3.12 | 其余低优先级项 | 按需 | 不阻塞 |
