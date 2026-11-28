import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Modal, Select, Spin } from 'antd';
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

  // 加载可用任务
  useEffect(() => {
    request('/skillTesting-core/api/engine/task/list', { method: 'GET' })
      .then((res: any) => {
        const list = res?.data?.value || [];
        setTasks(list);
        if (list.length > 0) {
          setTaskName((prev) => prev || list[0].name);
          showGraph(list[0].name);
        }
      })
      .catch(() => { /* 后端未启动时静默 */ });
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
      >
        <Select
          style={{ width: 260, marginRight: 8 }}
          placeholder="选择要运行的编排任务"
          value={taskName || undefined}
          onChange={(v) => {
            setTaskName(v);
            showGraph(v);
          }}
          options={tasks.map((t) => ({ label: t.title, value: t.name }))}
        />
        <Button
          className={styles.divButton0}
          type="primary"
          loading={running}
          onClick={async () => {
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
