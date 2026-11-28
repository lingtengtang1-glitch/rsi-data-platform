> 📖 **项目总说明（先看这个）**：[项目总说明](https://github.com/lingtengtang1-glitch/rsi-data-spring-boot/blob/main/OVERVIEW.md) —— 课题、四个仓库关系、运行步骤、核心成果

# 改动说明（相对上游）

本文件说明：本仓库相对**从上游（xiong）拉取时的原始状态**，做了哪些添加与修改。

---

## 一、上游基线

| 项 | 值 |
|---|---|
| 上游仓库 | `https://github.com/ymxiong/rsi-skill-platform` |
| 基线提交 | `ff97757`（作者 ymxiong，2026-11-23，`feat: skills`） |
| 上游分支 | `origin/dev_main` |
| 当前分支 | `dev_main` |
| 当前 HEAD | `ff97757`（**与上游一致，没有新增提交**） |

---

## 二、改动规模

```
1 个文件变更，新增 74 行，删除 4 行
```

改动全部集中在：

```
src/xpages/Login/index.tsx
```

---

## 三、这个文件改了什么

原页面只有一个「运行」按钮，点击后调用 `flowRun({structure})`，**发完请求就不管了**，看不到结果。

改动后：

| 改动点 | 说明 |
|---|---|
| 新增任务下拉框 | 启动时调用 `GET /api/engine/task/list` 拉取任务列表，显示在 `Select` 里 |
| 改造「运行」按钮 | 点击后把选中任务的 `taskName` 塞进 `structure`，调用 `FLOW_RUN`，**等待返回并弹窗显示报告** |
| 新增报告弹窗 | 用 antd `Modal` 显示后端返回的 `result`（JSON 报告），带滚动 |
| 新增状态管理 | `tasks` / `taskName` / `running` / `report` / `reportOpen` |

关键代码（简化）：

```tsx
// 启动时拉任务列表
useEffect(() => {
  request('/skillTesting-core/api/engine/task/list', { method: 'GET' })
    .then((res) => setTasks(res?.data?.value || []));
}, []);

// 点「运行」→ 带 taskName → 显示报告
const view = getView(diagramRef) || {};
const res = await flowRun({ structure: JSON.stringify({ ...view, taskName }) });
setReport(JSON.stringify(JSON.parse(res?.data?.value?.result), null, 2));
setReportOpen(true);
```

---

## 四、未提交的改动

| 类型 | 内容 |
|---|---|
| 已修改（未提交） | `src/xpages/Login/index.tsx` |

---

## 五、仓库外的改动（不进 git，但要知道）

### `node_modules` 里的补丁

```
node_modules/.pnpm/rc-align@4.0.15_.../node_modules/rc-align/es/Align.js
node_modules/.pnpm/rc-align@4.0.15_.../node_modules/rc-align/lib/Align.js
    childNode.ref  →  childNode.props.ref
```

**原因**：React 19 移除了 `element.ref`，`rc-align@4.0.15` 仍在读它，导致运行时报：

```
Accessing element.ref was removed in React 19. ref is now a regular prop.
```

**注意**：`node_modules` 不进版本库，因此**换机器 `pnpm install` 后这个补丁会丢**，报错会重现。
建议后续用 `patch-package` 固化成 patch 文件。

---

## 六、如何验证

```powershell
# 1. 看改动
git status
git diff src/xpages/Login/index.tsx

# 2. 启前端（需要后端在 33477 运行）
cd D:\skills_research\rsi-skill-platform
pnpm dev

# 3. 打开 http://localhost:3000
#    下拉框选任务 → 点「运行」→ 应弹出报告
```

---

## 七、注意事项

1. **依赖后端**：页面依赖 `GET /api/engine/task/list` 与 `FLOW_RUN`，后端没起时下拉框为空（代码里做了静默处理，不报错）。
2. **开发代理**：`/skillTesting-core/*` 在 dev 模式重写到 `http://127.0.0.1:33477/*`，所以后端端口必须是 33477。
3. **rc-align 补丁会丢**（见第五节）。

---

## 相关仓库

| 仓库 | 地址 | 说明 |
|---|---|---|
| 后端 | https://github.com/lingtengtang1-glitch/rsi-data-spring-boot | 技能桥接、错误报告生成、任务编排 |
| 前端 | https://github.com/lingtengtang1-glitch/rsi-data-platform | 任务选择、运行触发、报告展示（本仓库） |
| 画布框架 | https://github.com/lingtengtang1-glitch/rsi-data-visual | 技能链可视化组件库 |
| 流程框架 | https://github.com/lingtengtang1-glitch/rsi-flow | 流程引擎（`cc.eamon.open:flow-*`） |
---

## 环境依赖

### 运行环境

| 依赖 | 版本 |
|---|---|
| Node.js | 20+（本项目在 Node 24 下验证） |
| pnpm | 9+ |

### 安装与启动

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

### 目录约定（重要）

`package.json` 里画布库是本地路径依赖：

```json
"@horsecoder/visual-core": "file:../rsi-flow-visual"
```

因此两个仓库必须放在**同一父目录**，且画布库目录名保持 `rsi-flow-visual`：

```bash
git clone https://github.com/lingtengtang1-glitch/rsi-data-visual.git rsi-flow-visual
git clone https://github.com/lingtengtang1-glitch/rsi-data-platform.git
```

（或者克隆成 `rsi-data-visual` 后，把 `package.json` 里的路径改成 `file:../rsi-data-visual`）

### 后端依赖

页面需要后端在 **33477** 端口运行（dev 模式把 `/skillTesting-core/*` 重写到该端口）。
后端启动参数需指定 Python 解释器，详见后端仓库 README。

### 已知补丁（node_modules，不进版本库）

`rc-align@4.0.15` 读取了 React 19 已移除的 `element.ref`，会导致报错：

```
Accessing element.ref was removed in React 19.
```

修复方式：把 `node_modules/.../rc-align/{es,lib}/Align.js` 中的 `childNode.ref` 改为 `childNode.props.ref`。
`pnpm install` 后需要重新打补丁。