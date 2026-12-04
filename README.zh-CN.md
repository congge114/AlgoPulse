# Algo Viz Sandbox — 算法与微型神经网络步进可视化沙盒

[English](./README.md) | **简体中文**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Vitest](https://img.shields.io/badge/Vitest-4-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)

纯浏览器端运行、零后端依赖的 **60fps 确定性算法与微型神经网络（Micro-MLP）交互式步进可视化沙盒**。支持在 Windows / macOS / Linux 三端主流浏览器（Chrome / Edge / Safari / Firefox）中零配置打开，内置 **时间旅行调试（Time-Travel Debugging）**、**Web Worker AST 隔离代码沙盒** 与 **应用内中英文一键切换**。

---

## 核心特性

### 1. 确定性执行追踪与 `O(1)` 时间旅行调试
- **执行与渲染彻底解耦**：所有算法内核（`src/core/tracer`）均为零 DOM 依赖的纯 TypeScript 模块，仅吐出不可变 `StepSnapshot` 事件流（含代码行号、局部变量表、最小堆/公式/梯度等辅助结构及高亮集合）。
- **关键帧 + 增量 Diff 内存压缩**：每 `K = 64` 步存储全量关键帧，其余帧通过结构共享写时复制（Copy-on-Write）仅记录变更路径 `StatePatchOp`，并配合 `128` 帧 LRU 缓存，实现万步级追踪下的瞬间拖动回溯（`0.25x ~ 4x` 变速、单步前进/后退、进度条任意跳转）。
- **切屏防跳帧保护**：播放循环对帧间隔 `deltaTime` 做上限钳位（默认 `0.1s`），避免切换浏览器标签页后瞬间跳过大量步骤。

### 2. 三大内置交互式可视化模块
- **图论与路径搜索（Graph & Grid）**
  - 支持自由拖拽节点、增删有向/无向带权边、在网格模式下连续拖涂/擦除障碍物。
  - 实时演示 **Dijkstra**（含最小堆状态）、**A\***（支持 Manhattan / Euclidean 启发函数切换，自动按边权缩放保持可采纳性）与 **Edmonds-Karp 最大流**（残量网络 BFS、反向退流与增广流动画）。
- **动态规划（2D Dynamic Programming）**
  - 内置 **编辑距离（Edit Distance，支持完整 Unicode 码点）** 与 **0-1 背包（0-1 Knapsack）**。
  - 二维状态转移表热力着色、贝塞尔曲线前驱依赖箭头（区分胜出转移与候选转移）、具体数值代入后的状态转移公式与最优路径回溯高亮。
- **微型神经网络（Micro-MLP）**
  - 内置 **XOR / Linear Separable / Circle** 三套确定性数据集（Mulberry32 固定种子初始化），支持在线调节隐藏层神经元数量（1~2 层，每层 2~6 个神经元）、学习率与训练轮数。
  - 细粒度拆解每步 **前向传播（Forward）→ 损失计算（Loss）→ 反向传播（Backward）→ SGD 参数更新（Update）**，画布实时展示激活值强度、权重正负色/粗细编码及前向/反向发光脉冲。
  - 配套响应式 **SVG 实时损失曲线**，支持鼠标点击或键盘方向键直接跳转至任意 Epoch 对应快照。

### 3. 安全在线代码沙盒（AST 白名单 + Watchdog 强杀重建）
- 支持在编辑器中修改当前算法的核心判断规则（启发函数、DP 转移决策、MLP 学习率调度）并热更新重绘，同时随时间轴高亮当前执行行。
- **AST 级安全编译**：基于 `acorn` 对用户输入进行抽象语法树白名单校验，遮蔽 `fetch`、`WebSocket`、`globalThis`、`importScripts` 等危险全局对象，并自动注入行号标记与步数配额熔断。
- **死循环超时强杀与重建（Terminate & Respawn）**：主线程 `WorkerPoolManager` 内置 `2000ms` Watchdog 与 `runId` 竞态隔离；一旦检测到死循环，立即调用 `worker.terminate()` 终止卡死线程并自动拉起全新 Worker 实例。

---

## 系统架构

```mermaid
flowchart LR
    UI["React Workbench UI<br/>(TimelineBar / Inspector / CodeSandbox / i18n)"]
    TIMELINE["TimelineEngine<br/>(rAF 变速调度 + useSyncExternalStore)"]
    STORE["SnapshotStore<br/>(K=64 Keyframe + Diff + 128 LRU)"]
    POOL["WorkerPoolManager<br/>(Watchdog 2s 强杀重建 + runId 隔离)"]
    WORKER["Web Worker<br/>(Acorn AST Guard + Pure TS Tracers)"]
    RENDER["60fps HiDPI Canvas & SVG<br/>(双层缓存 + 脏标记 RenderLoop)"]

    UI -->|"编辑参数 / 热更新代码"| POOL
    POOL -->|"RUN_TRACER"| WORKER
    WORKER -->|"StepSnapshot[] / RUN_ERROR"| POOL
    POOL -->|"loadTrace()"| TIMELINE
    TIMELINE <--> STORE
    TIMELINE -->|"不可变 StepSnapshot"| UI
    TIMELINE -->|"当前帧状态"| RENDER
```

---

## 快速开始

### 环境要求
- **Node.js** `>= 22.12.0`
- **npm** `>= 10`

### 安装与运行（Windows PowerShell / macOS Zsh / Linux Bash 通用）

```bash
# 1. 安装依赖
npm ci

# 2. 启动本地开发服务器
npm run dev

# 3. 类型检查
npm run typecheck

# 4. 运行自动化单元测试
npm test

# 5. 构建生产静态产物（输出至 dist/，所有资源均为相对路径 ./）
npm run build

# 6. 本地预览生产构建
npm run preview
```

---

## 工程目录结构

```text
algo-viz-sandbox/
├── .github/workflows/
│   ├── ci.yml                     # Ubuntu / macOS / Windows 三端自动 CI 矩阵
│   └── deploy-pages.yml           # GitHub Pages 一键自动部署工作流
├── src/
│   ├── core/                      # 纯 TypeScript 内核（零 DOM 依赖）
│   │   ├── types/                 # StepSnapshot / Graph / DP / Neural / Timeline / Worker 协议
│   │   ├── timeline/              # SnapshotStore、diffEngine、TimelineEngine
│   │   └── tracer/                # Dijkstra / A* / MaxFlow / EditDistance / Knapsack / Micro-MLP
│   ├── worker/                    # Web Worker 隔离沙盒、Acorn AST 守卫、WorkerPoolManager
│   ├── renderer/                  # HiDPICanvas、RenderLoop、Graph/DP/Neural 渲染器、SVG 损失曲线
│   ├── ui/                        # 三栏工作台、时间轴控制条、变量监视器、代码沙盒、中英文 i18n
│   └── __tests__/                 # Vitest 单元测试（快照压缩、图论、DP、MLP、Worker 超时熔断）
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 部署到 GitHub Pages

本仓库已内置 [.github/workflows/deploy-pages.yml](./.github/workflows/deploy-pages.yml) 且 `vite.config.ts` 配置了 `base: './'`：
1. 将代码推送至 GitHub 仓库的 `main` 分支；
2. 进入仓库 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**；
3. 每次推送到 `main` 分支后，GitHub Actions 会自动构建并发布在线演示地址。

---

## License

本项目基于 [MIT License](./LICENSE) 开源。
