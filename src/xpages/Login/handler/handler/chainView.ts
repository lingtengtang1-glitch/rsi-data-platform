import type { ViewState } from '@horsecoder/visual-core';

/**
 * 把后端返回的「任务链结构」转换成画布能渲染的 ViewState。
 * <p>
 * 画布（VisualDiagram）通过 ref 的 setView(viewState) 渲染，
 * 每个元素 type='model' 由 StandardModelEntityWrapper 渲染成彩色方块，
 * 方块标题取 pendant.data.detail.model.modelTitle。
 */

export type GraphNode = {
  id: string;
  skill: string;
  label: string;
};

export type GraphEdge = {
  from: string;
  to: string;
};

export type TaskGraph = {
  taskName: string;
  title: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
};

const FAMILY = 'com.horsecoder.skill';

/** 方块配色 */
const PALETTE = [
  '#5cdbd3', '#ffc53d', '#b37feb', '#69c0ff',
  '#ff9c6e', '#95de64', '#ffadd2', '#85a5ff',
];

const NODE_W = 170;
const NODE_H = 80;

/** 简单布局：每行 3 个，蛇形错开 */
function layout(index: number): { x: number; y: number } {
  const perRow = 3;
  const gapX = 300;
  const gapY = 200;
  const row = Math.floor(index / perRow);
  const col = index % perRow;
  const offset = row % 2 === 1 ? 90 : 0;
  return { x: 220 + col * gapX + offset, y: 120 + row * gapY };
}

export function buildViewState(graph: TaskGraph): ViewState {
  const nodes = graph?.nodes || [];
  const edges = graph?.edges || [];

  const pos: Record<string, { x: number; y: number }> = {};
  const idOf = (raw: string) => `@${FAMILY}/${raw}`;

  const elements = nodes.map((n, i) => {
    const { x, y } = layout(i);
    pos[n.id] = { x, y };
    const id = idOf(n.id);
    return {
      id,
      name: n.label,
      type: 'model',
      color: PALETTE[i % PALETTE.length],
      x,
      y,
      select: false,
      locked: false,
      pendant: {
        data: {
          type: 'model',
          detail: {
            id,
            model: {
              module: 'sys',
              modelTitle: n.label,
              name: n.id,
              id,
              pk: ['id'],
              fields: [],
              order: '',
            },
            component: { id, modelId: id, isCollapse: false, x, y },
            fields: [],
            familyId: FAMILY,
            thirdParty: false,
            size: { width: NODE_W, height: NODE_H },
          },
        },
      },
    };
  });

  const links = edges.map((e, i) => {
    const from = pos[e.from];
    const to = pos[e.to];
    const id = idOf(`link-${i}`);
    const points =
      from && to
        ? [
            { x: from.x + NODE_W / 2, y: from.y + NODE_H },
            { x: from.x + NODE_W / 2, y: from.y + NODE_H + 30 },
            { x: to.x + NODE_W / 2, y: from.y + NODE_H + 30 },
            { x: to.x + NODE_W / 2, y: to.y },
          ]
        : [];
    const color = '#8c8c8c';
    return {
      id,
      name: `${e.from} → ${e.to}`,
      color,
      type: 'relation',
      points,
      fromElementId: idOf(e.from),
      toElementId: idOf(e.to),
      pendant: {
        data: {
          type: 'relation',
          detail: {
            id,
            relation: {
              relationType: 'ONE2ONE',
              modelMainKey: ['result'],
              relationName: `chainLink${i}`,
              modelMainId: idOf(e.from),
              modelRelatedKey: ['input'],
              modelRelatedId: idOf(e.to),
              relationTitle: `${e.from} → ${e.to}`,
              id,
            },
            link: { id, relationId: id, color },
            thirdParty: false,
          },
        },
      },
    };
  });

  return { elements, links } as unknown as ViewState;
}
