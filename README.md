# Algo Viz Sandbox — Algorithm & Micro-MLP Stepping Visualization Sandbox

**English** | [简体中文](./README.zh-CN.md)

[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Vitest](https://img.shields.io/badge/Vitest-4-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)

A **60fps deterministic algorithm & micro neural network (Micro-MLP) interactive stepping visualization sandbox** that runs 100% in the browser with zero backend dependencies. Opens seamlessly across Chrome, Edge, Safari, and Firefox on Windows, macOS, and Linux, featuring **O(1) Time-Travel Debugging**, a **Web Worker AST-isolated code sandbox**, and a built-in **EN / 中文 UI language switcher**.

---

## Core Features

### 1. Deterministic Execution Tracing & `O(1)` Time-Travel Debugging
- **Complete Execution–Rendering Decoupling**: All algorithm kernels (`src/core/tracer`) are pure, DOM-free TypeScript modules that emit immutable `StepSnapshot` streams (capturing code lines, local variable watches, auxiliary structures such as min-heaps/formulas/gradient tables, and highlight sets).
- **Keyframe + Incremental Diff Compression**: Stores full snapshots every `K = 64` steps and structural-sharing `StatePatchOp` deltas in between, backed by a `128`-frame LRU cache for instant `O(1)` amortized scrubbing across tens of thousands of steps (`0.25x ~ 4x` playback speed, step forward/backward, and arbitrary timeline seeking).
- **Tab-Switch Stall Guard**: Clamps frame `deltaTime` (default `0.1s`) in the `requestAnimationFrame` loop so returning from a background browser tab never skips steps.

### 2. Three Built-In Interactive Visualization Modules
- **Graph & Pathfinding (Graph & Obstacle Grid)**
  - Freely drag nodes, add/remove directed or undirected weighted edges, and click-and-drag to paint/erase obstacle walls on a grid.
  - Visualizes **Dijkstra** (with live min-heap frontier), **A\*** (toggleable Manhattan / Euclidean heuristics with automatic edge-weight admissibility scaling), and **Edmonds–Karp Max-Flow** (residual BFS, reverse-arc flow cancellation, and animated augmenting flow).
- **2D Dynamic Programming**
  - Built-in **Edit Distance** (full Unicode code-point support) and **0–1 Knapsack**.
  - Renders a heat-mapped 2D DP table with curved Bezier predecessor dependency arrows (distinguishing chosen vs. candidate transitions), substituted transition formulas, and optimal path backtracking.
- **Micro Neural Network (Micro-MLP)**
  - Built-in deterministic **XOR / Linear Separable / Circle** datasets (seeded Mulberry32 PRNG), with live controls for hidden layer topology (1–2 layers, 2–6 neurons each), learning rate, and epoch budget.
  - Steps through **Forward → Loss → Backward → Update (SGD)** per sample, animating directional forward/backward signal pulses, activation intensity, and weight sign/magnitude encoding.
  - Interactive **SVG Training Loss Curve** supporting click-to-seek and keyboard navigation to jump directly to any epoch's snapshot.

### 3. Safe Live-Coding Sandbox (AST Allowlist + Watchdog Terminate & Respawn)
- Edit the active algorithm's core decision rule in the live code editor (A* heuristic, DP transition rule, or MLP learning-rate schedule) and hot-reload with synchronized execution-line highlighting.
- **AST-Level Security Guard**: Parses user code with `acorn` against a strict numeric-JS allowlist, shadowing dangerous globals (`fetch`, `WebSocket`, `globalThis`, `importScripts`, etc.) and injecting line tracking plus a step-budget guard.
- **Infinite-Loop Watchdog (Terminate & Respawn)**: `WorkerPoolManager` enforces a `2000ms` Watchdog timeout and `runId` race-condition isolation; hung workers are immediately terminated via `worker.terminate()` and replaced with a fresh Worker instance.

---

## System Architecture

```mermaid
flowchart LR
    UI["React Workbench UI<br/>(TimelineBar / Inspector / CodeSandbox / i18n)"]
    TIMELINE["TimelineEngine<br/>(rAF Speed Scheduler + useSyncExternalStore)"]
    STORE["SnapshotStore<br/>(K=64 Keyframes + Diff + 128 LRU)"]
    POOL["WorkerPoolManager<br/>(2s Watchdog Terminate & Respawn + runId)"]
    WORKER["Web Worker<br/>(Acorn AST Guard + Pure TS Tracers)"]
    RENDER["60fps HiDPI Canvas & SVG<br/>(Dual-Layer Cache + Dirty-Flag RenderLoop)"]

    UI -->|"Edit params / Hot reload"| POOL
    POOL -->|"RUN_TRACER"| WORKER
    WORKER -->|"StepSnapshot[] / RUN_ERROR"| POOL
    POOL -->|"loadTrace()"| TIMELINE
    TIMELINE <--> STORE
    TIMELINE -->|"Immutable StepSnapshot"| UI
    TIMELINE -->|"Active frame state"| RENDER
```

---

## Quick Start

### Prerequisites
- **Node.js** `>= 22.12.0`
- **npm** `>= 10`

### Commands (Identical on Windows PowerShell, macOS Zsh, and Linux Bash)

```bash
# 1. Install dependencies
npm ci

# 2. Start local dev server
npm run dev

# 3. Typecheck
npm run typecheck

# 4. Run automated unit tests
npm test

# 5. Build production bundle (emits relative ./ assets to dist/)
npm run build

# 6. Preview production build locally
npm run preview
```

---

## Project Structure

```text
algo-viz-sandbox/
├── .github/workflows/
│   ├── ci.yml                     # Ubuntu / macOS / Windows 3-OS CI matrix
│   └── deploy-pages.yml           # Automated GitHub Pages deployment
├── src/
│   ├── core/                      # Pure TypeScript kernel (zero DOM dependencies)
│   │   ├── types/                 # StepSnapshot / Graph / DP / Neural / Timeline / Worker protocols
│   │   ├── timeline/              # SnapshotStore, diffEngine, TimelineEngine
│   │   └── tracer/                # Dijkstra / A* / MaxFlow / EditDistance / Knapsack / Micro-MLP
│   ├── worker/                    # Isolated Web Worker, Acorn AST guard, WorkerPoolManager
│   ├── renderer/                  # HiDPICanvas, RenderLoop, Graph/DP/Neural renderers, SVG LossCurve
│   ├── ui/                        # Workbench layout, TimelineBar, Inspector, CodeSandbox, EN/ZH i18n
│   └── __tests__/                 # Vitest suite (snapshots, graph, DP, Micro-MLP, worker watchdog)
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Deploy to GitHub Pages

This repository includes [.github/workflows/deploy-pages.yml](./.github/workflows/deploy-pages.yml) and configures `base: './'` in `vite.config.ts`:
1. Push your code to the `main` branch on GitHub.
2. Open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. Every push to `main` automatically builds and publishes the live interactive demo.

---

## License

Licensed under the [MIT License](./LICENSE).
