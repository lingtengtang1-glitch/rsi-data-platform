import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Input, Modal, Select, Spin } from 'antd';
import request from '@/utils/axios';
import styles from './index.module.css';
import type { LoginProps } from './types';

import VisualDiagram, { VisualToolbarConfig } from '@horsecoder/visual-core';


import {
  VisualCanvasConfig,
  VisualElementConfig,
  VisualLinkConfig,
} from '@horsecoder/visual-core';
import StandardModelEntityWrapper from '@/components/StandardModelEntity/wrapper';
import StandardModelLinkWrapper from '@/components/StandardModelLink/wrapper';
import { getView, refreshCanvasLocked, refreshElementLocked, setView } from './handler/handler/diagramHandler';
import { buildViewState, TaskGraph } from './handler/handler/chainView';

import { first_test } from './test/first_test';
import { flowRun } from '@/src/flows/com.horsecoder.common.whuTalent.skillTesting.core/Run';
import { user_favorites_display } from './test/user_favorites_display';
import { career_coach_skill_test } from './test/career_coach_skill_test';

/** 长耗时接口（生成/运行流程）直连后端，避开 Next dev 代理的 socket hang up */
const API_BASE =
  typeof window !== 'undefined' && window.location && window.location.hostname
    ? 'http://' + window.location.hostname + ':33477'
    : 'http://127.0.0.1:33477';


/**
 * 组件布局: 登录
 */
const LoginPage: React.FC<LoginProps> = () => {



  // 内部数据: diagramRefInner(diagramRef)
  const diagramRef = useRef<any>(null);

  // 编排任务
  const [tasks, setTasks] = useState<{ name: string; title: string }[]>([]);
  const [taskName, setTaskName] = useState<string>('');
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<string>('');
  const [reportOpen, setReportOpen] = useState(false);

  // 自然语言生成
  const [requirement, setRequirement] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  const [genTip, setGenTip] = useState<string>('');
  const [generatedFlowId, setGeneratedFlowId] = useState<string>('');
  const [generatedFlowJson, setGeneratedFlowJson] = useState<string>('');

  // 重新拉取「已生成的流程」列表（来自引擎，过滤 FLOW_GEN_）
  const reloadTasks = async (selectName?: string) => {
    try {
      const res: any = await request(API_BASE + '/api/engine/flow/dynamic/list', { method: 'GET' });
      const all = res?.data?.value?.flows || [];
      const gens = all
        .filter((f: any) => (f.id || '').indexOf('/FLOW_GEN_') >= 0)
        .map((f: any) => ({ name: f.id, title: f.title || f.id.split('/').pop() }));
      setTasks(gens);
      const target = selectName || (gens.length > 0 ? gens[gens.length - 1].name : '');
      if (target) {
        setTaskName(target);
        setGeneratedFlowId(target);
        showFlowGraph(target);
      }
      return gens;
    } catch {
      return [];
    }
  };

  // 画某条「生成的流程」的结构
  const showFlowGraph = async (flowId: string) => {
    if (!flowId) return;
    try {
      const res: any = await request(
        API_BASE + '/api/engine/flow/dynamic/graph?flowId=' + encodeURIComponent(flowId),
        { method: 'GET' },
      );
      const graph: TaskGraph | undefined = res?.data?.value;
      if (graph && graph.nodes && graph.nodes.length > 0) {
        setView(diagramRef, buildViewState(graph));
      }
    } catch {
      /* 忽略 */
    }
  };

  // 需求 → 生成 flow（走引擎：示例→检索→LLM→addFlow→运行）
  const generateTask = async () => {
    const text = requirement.trim();
    if (!text) {
      setGenTip('请先输入需求描述');
      return;
    }
    setGenerating(true);
    setGenTip('正在生成（推理模型通常需要 1~3 分钟）…');
    try {
      const view: any = getView(diagramRef) || {};
      const structure = JSON.stringify({ requirement: text, elements: view.elements || [] });
      const res: any = await request(API_BASE + '/api/engine/flow', {
        method: 'POST',
        timeout: 900000,
        data: {
          flowId: '@com.horsecoder.common.whuTalent.skillTesting.core/FLOW_RUN',
          params: { structure },
        },
      });
      const raw = res?.data?.value?.result ?? res?.data?.value ?? res;
      let d: any = {};
      try {
        d = typeof raw === 'string' ? JSON.parse(raw) : raw;
      } catch (e) {
        d = { ok: false, error: String(raw) };
      }
      if (!d.ok) {
        setGenTip('');
        setReport(`生成失败：${d.error || '未知原因'}`);
        setReportOpen(true);
        return;
      }
      setGeneratedFlowId(d.flowId || '');
      setGeneratedFlowJson(d.flowJson || '');
      // 第二步：在引擎顶层运行生成的流程（不能嵌套在 FLOW_RUN 里，否则作用域会被覆盖）
      setGenTip(`已生成 ${d.flowId}，正在运行…`);
      const runUrl =
        API_BASE + '/api/engine/flow/dynamic/run?flowId=' +
        encodeURIComponent(d.flowId) +
        '&params=' +
        encodeURIComponent(JSON.stringify(d.params || {})) +
        '&resultName=' +
        encodeURIComponent(d.resultName || 'result');
      const runRes: any = await request(runUrl, { method: 'GET', timeout: 600000 });
      const runData = runRes?.data?.value || {};

      // 第三步：如果失败，进入修复环（错误回喂模型 → 新版本 → 重跑，最多 3 轮）
      let repairRows: string[] = [];
      let finalFlowId = d.flowId;
      let finalOk = !!runData.ok;
      let finalResult = runData.result;
      if (!runData.ok) {
        setGenTip(`首次运行失败，正在自动修复（最多 3 轮）…`);
        try {
          const repRes: any = await request(
            API_BASE + '/api/engine/flow/dynamic/repair?flowId=' +
              encodeURIComponent(d.flowId) + '&maxRounds=3',
            { method: 'POST', timeout: 1800000 },
          );
          const rep = repRes?.data?.value || {};
          finalFlowId = rep.finalFlowId || d.flowId;
          finalOk = !!rep.ok;
          finalResult = rep.finalResult;
          (rep.rounds || []).forEach((r: any) => {
            repairRows.push(
              `  第 ${r.round} 轮 | ${r.flowId.split('/').pop()} | ` +
                (r.ok ? `✅ ${r.result}` : `❌ ${String(r.error).slice(0, 160)}`) +
                (r.repairError ? ` | 修复失败: ${r.repairError}` : ''),
            );
          });
        } catch (e: any) {
          repairRows.push(`  修复调用失败: ${e?.message || e}`);
        }
      }

      setGenTip(
        `已生成并运行：${finalFlowId}（技能 ${d.skillsCount} 个，生成 ${Math.round(
          d.elapsedMs / 1000,
        )}s${repairRows.length ? `，修复 ${repairRows.length} 轮` : ''}）`,
      );
      setReport(
        [
          `流程: ${finalFlowId}`,
          `运行参数: ${JSON.stringify(d.params || {}, null, 2)}`,
          `运行结果: ${finalOk ? finalResult : '失败 - ' + (runData.error || '')}`,
          repairRows.length ? '\n---------- 修复轮次 ----------' : '',
          ...repairRows,
          '',
          '---------- 生成的 flow JSON ----------',
          d.flowJson,
        ].join('\n'),
      );
      setReportOpen(true);
      // 刷新下拉框并画出这条流程
      reloadTasks(finalFlowId);
    } catch (e: any) {
      setGenTip('');
      setReport(`生成失败：${e?.message || e}`);
      setReportOpen(true);
    } finally {
      setGenerating(false);
    }
  };

  // 把所选任务的链结构画到画布上
  const showGraph = async (name: string) => {
    if (!name) return;
    try {
      const res: any = await request(
        `/skillTesting-core/api/engine/task/graph?name=${encodeURIComponent(name)}`,
        { method: 'GET' },
      );
      const graph: TaskGraph | undefined = res?.data?.value;
      if (graph && graph.nodes && graph.nodes.length > 0) {
        setView(diagramRef, buildViewState(graph));
      }
    } catch {
      /* 后端未启动或无结构声明时保持原图 */
    }
  };

  // 加载「已生成的流程」
  useEffect(() => {
    reloadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 内部数据: 工具栏配置(toolbarConfig)
  const toolbarConfig: VisualToolbarConfig = useMemo(() => [], []);

  useEffect(() => {
    if (diagramRef.current) {
      refreshCanvasLocked(diagramRef, false);
      setView(diagramRef, career_coach_skill_test);
    };
  }, [])




  const elementConfig: VisualElementConfig = useMemo(
    () => ({
      components: {
        model: {
          component: StandardModelEntityWrapper,
          minSize: {
            width: 100,
            height: 55,
          },
        },
      },
    }),
    [],
  );

  const linkConfig: VisualLinkConfig = useMemo(
    () => ({
      components: {
        relation: {
          component: StandardModelLinkWrapper,
          hasArrow: true,
          showName: true,
        },
      },
    }),
    [],
  );

    const canvasConfig: VisualCanvasConfig = useMemo(
    () => ({
      toolbarConfig,
      elementConfig,
      linkConfig,
      globalConfig: {
        gridSize: 25,
      },
    }),
    [toolbarConfig, elementConfig, linkConfig],
  );


  return (
    <>
      <div
        className={styles.div}
        style={{
          flexDirection: 'column',
          alignItems: 'stretch',
          justifyContent: 'flex-start',
          gap: 8,
          padding: 8,
          boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'flex', gap: 8, marginBottom: 8, width: '100%' }}>
          <Input.TextArea
            rows={2}
            style={{ flex: 1 }}
            placeholder="用一句话描述需求，例如：帮我把旧的员工名单 PDF 和现在 Excel 对比，找出谁被删了、谁的工资改了"
            value={requirement}
            onChange={(e) => setRequirement(e.target.value)}
          />
          <Button
            type="primary"
            ghost
            loading={generating}
            onClick={generateTask}
            style={{ height: '100%' }}
          >
            {`生成编排`}
          </Button>
        </div>
        {genTip ? (
          <div style={{ fontSize: 12, color: '#666', marginBottom: 6, width: '100%' }}>{genTip}</div>
        ) : null}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <Select
          style={{ width: 260, marginRight: 8 }}
          placeholder="选择已生成的流程（先点上方「生成编排」）"
          value={taskName || undefined}
          onChange={(v) => {
            setTaskName(v);
            setGeneratedFlowId(v);
            showFlowGraph(v);
          }}
          options={tasks.map((t) => ({ label: t.title, value: t.name }))}
        />
        <Button
          className={styles.divButton0}
          type="primary"
          loading={running}
          onClick={async () => {
            if (generatedFlowId) {
              setRunning(true);
              try {
                const url =
                  API_BASE + '/api/engine/flow/dynamic/run?flowId=' +
                  encodeURIComponent(generatedFlowId) +
                  '&params=' + encodeURIComponent('{}');
                const res: any = await request(url, { method: 'GET', timeout: 600000 });
                const d = res?.data?.value || {};
                let rows: string[] = [];
                let finalOk = !!d.ok;
                let finalResult = d.result;
                let finalFlow = generatedFlowId;
                if (!d.ok) {
                  setGenTip('运行失败，正在自动修复（最多 3 轮）…');
                  try {
                    const repRes: any = await request(
                      API_BASE + '/api/engine/flow/dynamic/repair?flowId=' +
                        encodeURIComponent(generatedFlowId) + '&maxRounds=3',
                      { method: 'POST', timeout: 1800000 },
                    );
                    const rep = repRes?.data?.value || {};
                    finalOk = !!rep.ok;
                    finalResult = rep.finalResult;
                    finalFlow = rep.finalFlowId || generatedFlowId;
                    (rep.rounds || []).forEach((r: any) => {
                      rows.push(
                        `  第 ${r.round} 轮 | ${r.flowId.split('/').pop()} | ` +
                          (r.ok ? `✅ ${r.result}` : `❌ ${String(r.error).slice(0, 160)}`),
                      );
                    });
                  } catch (e: any) {
                    rows.push(`  修复调用失败: ${e?.message || e}`);
                  }
                  setGenTip('');
                }
                setGeneratedFlowId(finalFlow);
                setReport(
                  [
                    `流程: ${finalFlow}`,
                    `运行结果: ${finalOk ? finalResult : '失败 - ' + (d.error || '')}`,
                    rows.length ? '\n---------- 修复轮次 ----------' : '',
                    ...rows,
                  ].join('\n'),
                );
                setReportOpen(true);
                reloadTasks(finalFlow);
              } catch (e: any) {
                setReport(`运行失败：${e?.message || e}`);
                setReportOpen(true);
              } finally {
                setRunning(false);
              }
              return;
            }
            if (!taskName) {
              setReport('请先选择要运行的编排任务');
              setReportOpen(true);
              return;
            }
            setRunning(true);
            try {
              const view: any = getView(diagramRef) || {};
              const res: any = await flowRun({
                structure: JSON.stringify({ ...view, taskName }),
              });
              const value = res?.data?.value || res?.value || res;
              const text = value?.result;
              let shown = text;
              try {
                shown = JSON.stringify(JSON.parse(text), null, 2);
              } catch (e) {
                /* 不是 JSON 就原样显示 */
              }
              setReport(shown || '（没有返回报告）');
              setReportOpen(true);
            } catch (e: any) {
              setReport(`运行失败：${e?.message || e}`);
              setReportOpen(true);
            } finally {
              setRunning(false);
            }
          }}
        >
          {`运行`}
        </Button>
        </div>
      </div>
      <Modal
        title={`错误报告${taskName ? ` - ${taskName}` : ''}`}
        open={reportOpen}
        onCancel={() => setReportOpen(false)}
        footer={null}
        width={900}
      >
        {running ? (
          <Spin />
        ) : (
          <pre style={{ whiteSpace: 'pre-wrap', maxHeight: '65vh', overflow: 'auto', fontSize: 12 }}>
            {report}
          </pre>
        )}
      </Modal>
      <VisualDiagram
        // className={styles.divDiv0}
        ref={diagramRef}
        // {...props.actions.eventsDiv}
        canvasConfig={canvasConfig}
      />
    </>
  );
};

export default LoginPage;
