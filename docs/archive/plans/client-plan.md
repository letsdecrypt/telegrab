# 客户端方案（桌面 + 移动）

> 状态：W1 web PWA 已完成（提交 69afeb9，SW 实测激活）；D1 桌面冒烟已通过（monorepo 内 `client/`，gpui-kit 1.0 编译并启动成功）。移动端原生（安卓/iOS）**仅列计划，待启动**。

## 1. 决策

| 决策点 | 结论 | 理由 |
|---|---|---|
| 图片下载 | **服务端执行**，客户端纯消费者 | 复用现有抓取/归档/去重链路；客户端零抓取逻辑 |
| 内核复用 | **不内嵌 telegrab-core** | 客户端无本地模式，与 web 版等价（远程消费） |
| 桌面端技术栈 | **gpui-kit**（GPUI 0.3 组件库） | Rust 原生、GPU 渲染、长图滚动是强项；组件生态已可用 |
| 移动端 | **web PWA（已完成）+ 原生客户端（计划中）** | PWA 覆盖轻量场景；原生覆盖阅读器深度体验 |
| 原生移动端选型 | 三选一（待定）：① **Compose Multiplatform**（一套 Kotlin 出 Android+iOS 原生 UI，2025-05 iOS 已稳定）——单人开发最优；② SwiftUI + Jetpack Compose 双原生代码库——平台感最强、成本最高；③ Flutter——最快上线但非原生语言。Rust 爱好者折中：Rust 共享内核（GraphQL/图片解码/CBZ）经 UniFFI + 原生 UI 壳 | 移动端无生产级 Rust GUI 库（gpui-kit 不支持 iOS/Android）；原生语言即 Swift + Kotlin，组件库（SwiftUI / Compose）2026 均成熟 |
| 产品定位 | **漫画阅读器**：用户自行提供服务器（自托管书库），App 不内置/分发任何内容 | 类目上属于工具/阅读器而非内容分发，审核风险低；服务器地址是用户配置项（设置页），与桌面端一致 |
| 后端 | 不变（GraphQL + /resource + OPDS/PSE） | 客户端只新增 HTTP 消费端 |

## 2. 架构

```
telegrab（服务端，抓取/归档/存储）──HTTP──┬── web PWA（现有 React 演进）✅
                                        ├── client/ 桌面（gpui-kit，远程模式）
                                        ├── 移动端原生（计划中，Compose Multiplatform 或双原生）
                                        │    ├── Android
                                        │    └── iOS
                                        └── 远期：鸿蒙 gpui 移植 / 其它端
```

- 桌面端：`client/`（Rust crate），GraphQL 客户端由 web/schema.graphql 生成 typed 请求；图片走 /resource；阅读器竖读/横读/RTL/双页/进度记忆
- web 端：manifest + SW + 图标；功能零回归
- 原生移动端：按最终选型定目录——Compose Multiplatform → 单 `mobile/`（一套 Kotlin 双端）；双原生代码库 → `ios/` + `android/`；鸿蒙暂不预建目录（gpui 移植成熟度待观察，立项再说）
- GraphQL 请求层与桌面端共享 schema 生成的类型定义

## 3. 阶段

| 阶段 | 内容 | 验收 | 预估 |
|---|---|---|---|
| W1 web PWA | manifest、SW（app shell 缓存）、图标、可安装 | 加到主屏幕可用、离线壳可开 | ✅ 已完成 |
| D1 桌面冒烟 | gpui-kit 最小应用：连后端、渲染专辑封面 | 三平台构建通过 | ✅ 编译/启动通过（headless 无法开窗截图） |
| D2 桌面 MVP | 画廊 + 阅读器（功能对齐 web） | 滚动流畅、进度记忆 | 2–3 周（业余） |
| D3 桌面打磨 | 主题、设置（服务器地址/token）、自更新 | 与 web 体验对齐 | 1 周 |
| M1 原生冒烟 | 最小应用：画廊列表 + 单本阅读（竖读） | Android 模拟器 + iOS 模拟器运行 | 1–2 周 |
| M2 原生 MVP | 横读/RTL、双页、缩略图条、进度记忆、收藏（本地） | 功能对齐 web，滚动 60fps+ | 3–4 周（业余） |
| M3 原生打磨 | 设置（服务器地址/token）、深色模式、OPDS 导入、图标/上架 | 双端上架（或 TestFlight/内分发） | 1–2 周 |

## 4. 风险

- GPUI 0.x API churn：锁定 gpui-kit 版本，升级隔离
- gpui-kit Windows/Linux 成熟度弱于 macOS（Argus 证明 Windows 可用）
- Flutter 若选：最快上线但非原生语言；漫画阅读器需自研图片虚拟化（ListView 够用，密集长图滚动需实测调优）
- iOS 分发：App Store 审核按"漫画阅读器（用户自备服务器、无内置内容）"归类，风险低；TestFlight/内分发兜底
- 内容合规边界：App 不内置任何书库/推荐源，首次启动必须由用户配置服务器地址才可使用
- PWA 图片缓存策略保守（仅运行时缓存已访问图），避免存储膨胀
- 鸿蒙 gpui 移植（2026-03 两个应用跑通）作为远期选项，成熟度待观察

> AI生成
