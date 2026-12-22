import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Background, Handle, MarkerType, Position, ReactFlow } from '@xyflow/react'
import type { Edge, Node, NodeProps } from '@xyflow/react'
import { SRC, estimate, groupCount, joinOf, nf, ruleText } from '../data'
import type { Group } from '../data'

/** Sơ đồ chỉ để xem: không kéo, không zoom. Tự co lại vừa khung mỗi khi khung đổi kích thước. */
export const FIXED = { panOnDrag: false, zoomOnScroll: false, zoomOnPinch: false, zoomOnDoubleClick: false, panOnScroll: false, nodesDraggable: false, elementsSelectable: false, preventScrolling: false } as const
/** Khung sơ đồ: dựng lại khi bề rộng đổi để sơ đồ luôn vừa khung. */
export function FlowBox({ height, children }: { height: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  useEffect(() => {
    const el = ref.current; if (!el) return
    let t: number | undefined
    const ro = new ResizeObserver(() => { window.clearTimeout(t); t = window.setTimeout(() => setW(Math.round(el.clientWidth / 20)), 120) })
    ro.observe(el)
    return () => { ro.disconnect(); window.clearTimeout(t) }
  }, [])
  return <div ref={ref} className="rf-box" style={{ height }}><div key={w} style={{ width: '100%', height: '100%' }}>{children}</div></div>
}
/* ---------- Sơ đồ điều kiện ---------- */
type GData = { g: Group; count: number }
function GroupNode({ data }: NodeProps<Node<GData>>) {
  const { g, count } = data
  return (
    <div className={`fnode ${g.mode}`} style={{ minWidth: 260 }}>
      <h4>{g.mode === 'out' ? 'NOT · ' : ''}{SRC[g.src].name}</h4>
      {g.conds.map((c, i) => <div key={i} className="mono" style={{ padding: '1px 0' }}>{i > 0 ? (c.join === 'OR' ? 'OR ' : 'AND ') : ''}{ruleText(g, c)}</div>)}
      {!g.conds.length && <div className="sub">Chưa có điều kiện</div>}
      <div className="sub" style={{ marginTop: 6 }}><span className="big" style={{ color: g.mode === 'out' ? 'var(--bad)' : 'var(--blue)' }}>{nf(count)}</span> keys</div>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}
type RData = { final: number; verify: number; excluded: number }
function ResultNode({ data }: NodeProps<Node<RData>>) {
  return (
    <div className="fnode ok" style={{ minWidth: 190 }}>
      <Handle type="target" position={Position.Left} />
      <h4>Kết quả</h4>
      <div className="big">{nf(data.final)}</div>
      <div className="sub">key đủ điều kiện, trong đó {nf(data.verify)} cần xác minh</div>
    </div>
  )
}
const condTypes = { cond: GroupNode, result: ResultNode }

export function ConditionFlow({ groups, conns }: { groups: Group[]; conns: ('AND' | 'OR')[] }) {
  const { nodes, edges } = useMemo(() => {
    const e = estimate(groups, conns)
    const rowH = 150
    const nodes: Node[] = groups.map((g, i) => ({ id: `g${i}`, type: 'cond', position: { x: 0, y: i * rowH }, data: { g, count: groupCount(g) } }))
    nodes.push({ id: 'r', type: 'result', position: { x: 520, y: Math.max(0, ((groups.length - 1) * rowH) / 2) }, data: { final: e.final, verify: e.verify, excluded: e.excluded } })
    const edges: Edge[] = groups.map((g, i) => {
      const out = g.mode === 'out'
      const lab = out ? 'NOT' : i === 0 || !groups.slice(0, i).some((x) => x.mode === 'in') ? '' : joinOf(groups, i) === 'OR' ? 'OR' : 'AND'
      return {
        id: `e${i}`, source: `g${i}`, target: 'r', label: lab, animated: false,
        style: { stroke: out ? '#B73B1D' : '#0213B0', strokeWidth: 1.8, strokeDasharray: out ? '6 4' : undefined },
        labelStyle: { fontSize: 11, fontWeight: 700, fill: out ? '#B73B1D' : '#0213B0' }, labelBgPadding: [4, 2], labelBgBorderRadius: 4,
        markerEnd: { type: MarkerType.ArrowClosed, color: out ? '#B73B1D' : '#0213B0' },
      }
    })
    return { nodes, edges }
  }, [groups, conns])
  return (
    <FlowBox height={Math.max(280, groups.length * 150 + 60)}>
      <ReactFlow nodes={nodes} edges={edges} nodeTypes={condTypes} fitView fitViewOptions={{ padding: 0.15, maxZoom: 1 }} nodesConnectable={false} {...FIXED} proOptions={{ hideAttribution: true }}>
        <Background gap={20} color="#E2EAF8" />
        
      </ReactFlow>
    </FlowBox>
  )
}

/* ---------- Sơ đồ chạy: Preview → Build → Output ---------- */
export type NodeState = 'idle' | 'run' | 'ok' | 'bad' | 'wait'
type PData = { title: string; sub?: string; state: NodeState; detail?: string; left?: boolean; right?: boolean }
const LAB: Record<NodeState, string> = { idle: 'Chưa chạy', run: 'Đang chạy', ok: 'Thành công', bad: 'Lỗi', wait: 'Chờ đối soát' }
function StepNode({ data }: NodeProps<Node<PData>>) {
  return (
    <div className={`fnode ${data.state}`} style={{ minWidth: 190 }}>
      {data.left !== false && <Handle type="target" position={Position.Left} />}
      <h4>{data.title}</h4>
      {data.sub && <div className="sub">{data.sub}</div>}
      <div style={{ marginTop: 6 }}><span className={`st ${data.state === 'idle' ? 'off' : data.state === 'run' ? 'info' : data.state}`}>{LAB[data.state]}</span></div>
      {data.detail && <div className="sub" style={{ marginTop: 4 }}>{data.detail}</div>}
      {data.right !== false && <Handle type="source" position={Position.Right} />}
    </div>
  )
}
const pipeTypes = { step: StepNode }

export function PipelineFlow({ states, outs, keys, approval, schedule, errors }: {
  states: Record<string, NodeState>; outs: string[]; keys?: number; approval: boolean; schedule?: string; errors?: Record<string, string>
}) {
  const { nodes, edges } = useMemo(() => {
    const ns: Node[] = []; const es: Edge[] = []
    const add = (id: string, x: number, y: number, d: PData) => ns.push({ id, type: 'step', position: { x, y }, data: d as any })
    const link = (a: string, b: string, active?: boolean, bad?: boolean) => es.push({ id: `${a}-${b}`, source: a, target: b, animated: active, style: { stroke: bad ? '#B73B1D' : '#0213B0', strokeWidth: 1.8 }, markerEnd: { type: MarkerType.ArrowClosed, color: bad ? '#B73B1D' : '#0213B0' } })
    add('create', 0, 70, { title: 'Tạo segment', sub: schedule ? `Theo lịch ${schedule}` : 'Segment tĩnh', state: states.create ?? 'idle' })
    add('preview', 270, 70, { title: 'Xem trước', sub: 'Bitmap trên ClickHouse, giữ 30 phút', state: states.preview ?? 'idle' })
    add('build', 540, 70, { title: 'Build', sub: 'Sao chép bitmap, ghi thay đổi', state: states.build ?? 'idle', detail: keys !== undefined && states.build === 'ok' ? `${nf(keys)} key` : undefined })
    link('create', 'preview', states.preview === 'run'); link('preview', 'build', states.build === 'run')
    let prev = 'build'; let x = 810
    if (approval) {
      add('approve', x, 70, { title: 'Đối soát', sub: 'Tùy chọn, bạn tự xác nhận', state: states.approve ?? 'idle' })
      link('build', 'approve', states.approve === 'run'); prev = 'approve'; x += 270
    }
    const h = Math.max(1, outs.length)
    outs.forEach((o, i) => {
      const y = 70 + (i - (h - 1) / 2) * 120
      add(`o${i}`, x, y, { title: `Output: ${o}`, sub: 'Một tin nhắn Kafka mỗi lần build', state: states[`o${i}`] ?? 'idle', detail: errors?.[`o${i}`], right: false })
      link(prev, `o${i}`, states[`o${i}`] === 'run', states[`o${i}`] === 'bad')
    })
    return { nodes: ns, edges: es }
  }, [states, outs, keys, approval, schedule, errors])
  return (
    <FlowBox height={Math.max(200, outs.length * 120 + 100)}>
      <ReactFlow nodes={nodes} edges={edges} nodeTypes={pipeTypes} fitView fitViewOptions={{ padding: 0.12, maxZoom: 1 }} nodesConnectable={false} {...FIXED} proOptions={{ hideAttribution: true }}>
        <Background gap={20} color="#E2EAF8" />
        
      </ReactFlow>
    </FlowBox>
  )
}

/* ---------- Sơ đồ chung (nền tảng, V3) ---------- */
type BData = { title: string; sub?: string; tone?: 'in' | 'out' | 'ok' | 'wait'; tag?: string }
function BoxNode({ data }: NodeProps<Node<BData>>) {
  return (
    <div className={`fnode ${data.tone ?? ''}`} style={{ minWidth: 170, maxWidth: 230 }}>
      <Handle type="target" position={Position.Left} id="l" /><Handle type="target" position={Position.Top} id="t" /><Handle type="source" position={Position.Right} id="r" /><Handle type="source" position={Position.Bottom} id="b" />
      <h4>{data.title}{data.tag && <span className="prop">{data.tag}</span>}</h4>
      {data.sub && <div className="sub">{data.sub}</div>}
    </div>
  )
}
const boxTypes = { box: BoxNode }
export function MapFlow({ nodes, edges, height = 420 }: { nodes: { id: string; x: number; y: number; data: BData }[]; edges: { a: string; b: string; label?: string; dashed?: boolean; v?: boolean }[]; height?: number }) {
  const ns: Node[] = nodes.map((n) => ({ id: n.id, type: 'box', position: { x: n.x, y: n.y }, data: n.data as any }))
  const es: Edge[] = edges.map((e, i) => ({
    id: `m${i}`, source: e.a, target: e.b, sourceHandle: e.v ? 'b' : 'r', targetHandle: e.v ? 't' : 'l', label: e.label, style: { stroke: '#0213B0', strokeWidth: 1.6, strokeDasharray: e.dashed ? '6 4' : undefined },
    labelStyle: { fontSize: 11, fill: '#4A5073' }, markerEnd: { type: MarkerType.ArrowClosed, color: '#0213B0' },
  }))
  return (
    <FlowBox height={height}>
      <ReactFlow nodes={ns} edges={es} nodeTypes={boxTypes} fitView fitViewOptions={{ padding: 0.12, maxZoom: 1 }} nodesConnectable={false} {...FIXED} proOptions={{ hideAttribution: true }}>
        <Background gap={20} color="#E2EAF8" />
        
      </ReactFlow>
    </FlowBox>
  )
}
