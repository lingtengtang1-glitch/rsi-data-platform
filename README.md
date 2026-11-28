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
