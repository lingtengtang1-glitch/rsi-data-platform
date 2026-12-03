# 前端：自然语言生成技能编排 + 画布展示

> Next.js 页面：输入一句需求 → 后端生成 flow JSON → 引擎执行 → 画布画出流程图 + 弹窗展示结果。

---

## 一、页面功能

| 区域 | 功能 |
|---|---|
| 顶部输入框 | 输入自然语言需求 |
| 「生成编排」按钮 | 调后端生成 flow（1~3 分钟），生成后自动运行 |
| 下拉框 | 列出已生成的流程（`FLOW_GEN_*`），选中即画图 |
| 「运行」按钮 | 运行选中的流程（约 7 秒，失败自动修复） |
| 画布 | 展示技能链流程图（彩色方块 + 连线） |
| 弹窗 | 显示 flow JSON、运行结果、修复轮次 |

---

## 二、和上游的差异

| 项 | 上游 | 现在 |
|---|---|---|
| 页面功能 | 只有任务下拉框 + 运行 | 增加需求输入、生成、画图 |
| 请求方式 | 全部走 Next 代理 `/skillTesting-core/*` | **生成/运行直连 `http://<host>:33477`**（代理会在长请求上 socket hang up） |
| 下拉框数据 | `/api/engine/task/list`（手工任务） | `/api/engine/flow/dynamic/list` 过滤 `FLOW_GEN_*` |
| 运行入口 | `flowRun({structure})` | `GET /api/engine/flow/dynamic/run`（自动补参数） |

---

## 三、关键文件

```
src/
├─ xpages/Login/
│  ├─ index.tsx                         ★ 页面：需求输入 / 生成 / 运行 / 画布
│  └─ handler/handler/
│     ├─ chainView.ts                   ★ flow 图结构 → 画布 ViewState
│     └─ diagramHandler.ts              画布 setView 封装
└─ utils/axios/                         请求封装
```

后端接口（直连 33477）：

| 方法 | 路径 | 用途 |
|---|---|---|
| POST | `/api/engine/flow` | 生成编排（body: `{flowId: FLOW_RUN, params:{structure}}`） |
| GET | `/api/engine/flow/dynamic/list` | 已生成流程列表 |
| GET | `/api/engine/flow/dynamic/graph?flowId=` | 流程图结构 |
| GET | `/api/engine/flow/dynamic/run?flowId=&params=` | 运行 |
| POST | `/api/engine/flow/dynamic/repair?flowId=&maxRounds=3` | 失败修复并重跑 |

---

## 四、启动

```bash
# 1. 画布库必须与前端同父目录，目录名保持 rsi-flow-visual
git clone https://github.com/lingtengtang1-glitch/rsi-data-visual.git rsi-flow-visual
git clone https://github.com/lingtengtang1-glitch/rsi-data-platform.git

cd rsi-data-platform
pnpm install
pnpm dev          # http://localhost:3000
```

要求：后端在 **33477** 运行（前端长请求直连该端口，后端已开 CORS）。

---

## 五、使用

```
1. 打开 http://localhost:3000（改过代码后 Ctrl+Shift+R 强刷）
2. 输入：提取 PDF 表格，重算 Excel，再比对出差异
3. 点「生成编排」→ 等待 1~3 分钟
   → 弹窗：flow JSON + 运行结果（含修复轮次，如果有）
   → 画布：自动画出流程图
4. 下拉框选择历史生成的流程 → 点「运行」→ 7 秒返回结果
```

---

## 六、已知问题

| 问题 | 说明 |
|---|---|
| 页面必须强刷 | 改了前端代码后旧 bundle 仍在浏览器里 |
| 长请求必须直连 | 走 Next 代理会 `socket hang up`（已改直连） |
| 画布初始内容 | 页面加载时画的是内置示例图，选中流程后才替换 |
| TypeScript 报错 | 项目原有 85 个类型错误（`StandardModelEntity*` 等），不影响 dev |

---

## 七、相关仓库

| 仓库 | 地址 |
|---|---|
| 后端 | https://github.com/lingtengtang1-glitch/rsi-data-spring-boot |
| 前端（本仓库） | https://github.com/lingtengtang1-glitch/rsi-data-platform |
| 画布库 | https://github.com/lingtengtang1-glitch/rsi-data-visual |
| 流程引擎 | https://github.com/lingtengtang1-glitch/rsi-flow |
