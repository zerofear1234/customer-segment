import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { BaseEdge, Background, Handle, MarkerType, Position, ReactFlow, getSmoothStepPath } from '@xyflow/react'
import type { Edge, EdgeProps, Node, NodeProps } from '@xyflow/react'
import { Button, Flex } from 'antd'
import {
  ApiOutlined, BellOutlined, CaretRightOutlined, CheckCircleOutlined, ClockCircleOutlined, CloudUploadOutlined, CopyOutlined, DatabaseOutlined, EditOutlined, EyeOutlined, FileSearchOutlined,
  FilterOutlined, GiftOutlined, HistoryOutlined, InboxOutlined, LayoutOutlined, NumberOutlined, PauseOutlined, PlayCircleOutlined, ReloadOutlined, SafetyOutlined, SendOutlined,
  SettingOutlined, StopOutlined, SyncOutlined, TagOutlined, TeamOutlined, UnorderedListOutlined, SaveOutlined, SwapOutlined, AppstoreOutlined,
} from '@ant-design/icons'
import { PageHead } from '../components/ui'

type Lane = 'user' | 'admin' | 'sys' | 'pmc'
const LANE: Record<Lane, { name: string; color: string; bg: string }> = {
  user: { name: 'Người dùng', color: '#0213B0', bg: '#F3F6FF' },
  admin: { name: 'Quản trị viên', color: '#B25E09', bg: '#FFF7EC' },
  sys: { name: 'Hệ thống', color: '#2E7D32', bg: '#F2F9F2' },
  pmc: { name: 'PMC', color: '#7B3FA0', bg: '#F8F2FB' },
}
const ICON: Record<string, ReactNode> = {
  ns: <TagOutlined />, link: <ApiOutlined />, data: <DatabaseOutlined />, out: <SendOutlined />, page: <LayoutOutlined />, on: <PlayCircleOutlined />, team: <TeamOutlined />,
  pick: <AppstoreOutlined />, filter: <FilterOutlined />, eye: <EyeOutlined />, edit: <EditOutlined />, code: <NumberOutlined />, calc: <SyncOutlined />, ok: <CheckCircleOutlined />,
  list: <UnorderedListOutlined />, hist: <HistoryOutlined />, warn: <BellOutlined />, clock: <ClockCircleOutlined />, wait: <FileSearchOutlined />, diff: <SwapOutlined />, save: <SaveOutlined />,
  send: <CloudUploadOutlined />, safe: <SafetyOutlined />, gift: <GiftOutlined />, sku: <InboxOutlined />, copy: <CopyOutlined />, stop: <StopOutlined />, set: <SettingOutlined />,
}
interface SNode { lane: Lane; icon: string; title: string; sub: string; to?: string }
interface Story { id: string; title: string; goal: string; nodes: SNode[] }

const STORIES: Story[] = [
  {
    id: 'create', title: 'Tạo segment', goal: 'Từ điều kiện chọn khách đến một segment có mã riêng.',
    nodes: [
      { lane: 'user', icon: 'page', title: 'Chọn page', sub: 'Nơi làm việc của bạn', to: '/new' },
      { lane: 'user', icon: 'filter', title: 'Đặt điều kiện', sub: 'Thông tin, doanh số, CTTB', to: '/new' },
      { lane: 'sys', icon: 'calc', title: 'Đếm thử', sub: 'Ra số khách ngay', to: '/new' },
      { lane: 'user', icon: 'eye', title: 'Xem kết quả', sub: 'Chưa ổn thì sửa lại', to: '/new' },
      { lane: 'user', icon: 'edit', title: 'Đặt tên và lịch', sub: 'Chọn SKU áp dụng', to: '/new' },
      { lane: 'sys', icon: 'code', title: 'Cấp mã segment', sub: 'Mỗi segment một mã', to: '/new' },
      { lane: 'sys', icon: 'list', title: 'Lập danh sách khách', sub: 'Lưu để dùng', to: '/new' },
      { lane: 'user', icon: 'ok', title: 'Có segment', sub: 'Xem trong danh sách', to: '/' },
    ],
  },
  {
    id: 'setup', title: 'Thiết lập', goal: 'Quản trị viên chuẩn bị để mọi người tạo được segment.',
    nodes: [
      { lane: 'admin', icon: 'ns', title: 'Loại mã khách', sub: 'Khai báo nhóm khách', to: '/admin/namespaces' },
      { lane: 'admin', icon: 'link', title: 'Kết nối', sub: 'Nguồn dữ liệu, nơi nhận', to: '/admin/connections' },
      { lane: 'sys', icon: 'safe', title: 'Kiểm tra kết nối', sub: 'Lỗi thì báo ngay' },
      { lane: 'admin', icon: 'data', title: 'Dữ liệu được dùng', sub: 'Thông tin, doanh số, CTTB', to: '/admin/sources' },
      { lane: 'admin', icon: 'out', title: 'Nơi nhận', sub: 'PMC, Loyalty: làm sau được', to: '/admin/outputs' },
      { lane: 'admin', icon: 'team', title: 'Lập page', sub: 'Gán dữ liệu và người dùng', to: '/admin/pages' },
      { lane: 'admin', icon: 'on', title: 'Mở cho dùng', sub: 'Page sang trạng thái hoạt động', to: '/admin/pages' },
    ],
  },
  {
    id: 'track', title: 'Theo dõi', goal: 'Tìm segment, xem kết quả và lịch sử.',
    nodes: [
      { lane: 'user', icon: 'list', title: 'Danh sách', sub: 'Lọc và tìm', to: '/' },
      { lane: 'user', icon: 'pick', title: 'Mở segment', sub: 'Bấm một dòng', to: '/' },
      { lane: 'user', icon: 'eye', title: 'Kết quả', sub: 'Số khách, danh sách khách', to: '/' },
      { lane: 'user', icon: 'filter', title: 'Điều kiện', sub: 'Đọc lại cách chọn khách', to: '/' },
      { lane: 'user', icon: 'hist', title: 'Lịch sử', sub: 'Các lần chạy gần nhất', to: '/history' },
      { lane: 'sys', icon: 'warn', title: 'Báo lỗi', sub: 'Lần chạy lỗi được gom lại', to: '/history' },
    ],
  },
  {
    id: 'refresh', title: 'Làm mới theo lịch', goal: 'Segment tự cập nhật theo lịch.',
    nodes: [
      { lane: 'user', icon: 'clock', title: 'Đặt lịch', sub: 'Hằng ngày, tuần, tháng', to: '/new' },
      { lane: 'sys', icon: 'clock', title: 'Đến giờ', sub: 'Tự bắt đầu' },
      { lane: 'sys', icon: 'wait', title: 'Chờ dữ liệu mới', sub: 'Chạy sau 06:30', to: '/schedule' },
      { lane: 'sys', icon: 'set', title: 'Xếp lượt', sub: 'Không chạy dồn một lúc', to: '/schedule' },
      { lane: 'sys', icon: 'calc', title: 'Tính lại', sub: 'Theo điều kiện cũ' },
      { lane: 'sys', icon: 'diff', title: 'So với lần trước', sub: 'Thêm và bớt bao nhiêu khách' },
      { lane: 'sys', icon: 'save', title: 'Lưu lịch sử', sub: 'Ghi lại lần chạy', to: '/history' },
      { lane: 'user', icon: 'eye', title: 'Xem số mới', sub: 'Số khách đã cập nhật', to: '/' },
    ],
  },
  {
    id: 'pmc', title: 'Gửi sang PMC', goal: 'Đưa danh sách khách vào PMC. Gán CTKM làm trong PMC.',
    nodes: [
      { lane: 'user', icon: 'out', title: 'Bật gửi PMC', sub: 'Làm sau khi đã có mã', to: '/' },
      { lane: 'sys', icon: 'safe', title: 'Kiểm tra dung lượng', sub: 'Quá lớn thì chia nhỏ', to: '/' },
      { lane: 'sys', icon: 'send', title: 'Gửi danh sách', sub: 'Khách thêm và khách bớt' },
      { lane: 'pmc', icon: 'save', title: 'PMC nhận', sub: 'Lưu theo mã segment' },
      { lane: 'pmc', icon: 'code', title: 'Mã trong PMC', sub: 'Cần xác nhận ai tạo' },
      { lane: 'pmc', icon: 'gift', title: 'Gán vào CTKM', sub: 'Làm trong PMC' },
    ],
  },
  {
    id: 'sku', title: 'Bộ SKU', goal: 'Dùng lại một danh sách SKU nhiều lần.',
    nodes: [
      { lane: 'user', icon: 'copy', title: 'Dán danh sách SKU', sub: 'Dán từ Excel', to: '/sku' },
      { lane: 'sys', icon: 'safe', title: 'Kiểm tra mã', sub: 'Bỏ mã trùng và mã sai', to: '/sku' },
      { lane: 'user', icon: 'save', title: 'Lưu bộ SKU', sub: 'Có phiên bản', to: '/sku' },
      { lane: 'user', icon: 'filter', title: 'Dùng trong điều kiện', sub: 'Nút Bộ SKU ở ô SKU', to: '/new' },
      { lane: 'user', icon: 'sku', title: 'Chọn SKU áp dụng', sub: 'Tất cả, theo bộ, hoặc dán', to: '/new' },
      { lane: 'sys', icon: 'ok', title: 'Ghi vào segment', sub: 'Để làm CTKM đúng SKU' },
    ],
  },
  {
    id: 'life', title: 'Sửa và ngừng', goal: 'Điều kiện không sửa trực tiếp. Muốn đổi thì nhân bản.',
    nodes: [
      { lane: 'user', icon: 'pick', title: 'Mở segment', sub: 'Từ danh sách', to: '/' },
      { lane: 'user', icon: 'edit', title: 'Đổi tên', sub: 'Mã không đổi', to: '/' },
      { lane: 'user', icon: 'copy', title: 'Nhân bản', sub: 'Chép điều kiện để chỉnh', to: '/new' },
      { lane: 'sys', icon: 'code', title: 'Tạo bản mới', sub: 'Mã mới, bản cũ giữ nguyên' },
      { lane: 'user', icon: 'stop', title: 'Ngừng bản cũ', sub: 'Kiểm tra CTKM trong PMC trước', to: '/' },
      { lane: 'sys', icon: 'ok', title: 'Dừng chạy và gửi', sub: 'Lịch sử vẫn giữ' },
    ],
  },
]

type St = 'idle' | 'run' | 'ok'
type SData = { n: SNode; st: St; pick: () => void; picked: boolean }
function StepNode({ data }: NodeProps<Node<SData>>) {
  const { n, st, pick, picked } = data
  const L = LANE[n.lane]
  return (
    <div className={`sn ${st}${picked ? ' picked' : ''}`} style={{ ['--c' as string]: L.color }} onClick={pick}>
      <Handle type="target" position={Position.Left} /><Handle type="source" position={Position.Right} />
      <span className="sn-ic">{st === 'ok' ? <CheckCircleOutlined /> : ICON[n.icon]}</span>
      <div className="sn-tx"><b>{n.title}</b><span>{n.sub}</span></div>
    </div>
  )
}
function LaneNode({ data }: NodeProps<Node<{ lane: Lane; w: number; h: number }>>) {
  const L = LANE[data.lane]
  return <div className="sn-lane" style={{ width: data.w, height: data.h, background: L.bg, ['--c' as string]: L.color }}><i />{L.name}</div>
}
/** Cạnh có chấm chạy dọc đường khi bước đang diễn ra. */
function FlowEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, data }: EdgeProps) {
  const [path] = getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, borderRadius: 14 })
  const st = (data as { st: St }).st
  const color = st === 'ok' ? '#458C4A' : st === 'run' ? '#0213B0' : '#C6CEE6'
  return (
    <>
      <BaseEdge id={id} path={path} markerEnd={markerEnd} style={{ stroke: color, strokeWidth: st === 'idle' ? 1.6 : 2.4, strokeDasharray: st === 'run' ? '6 5' : undefined }} />
      {st === 'run' && <circle r="5" fill="#0213B0"><animateMotion dur="1s" repeatCount="indefinite" path={path} /></circle>}
    </>
  )
}
const types = { step: StepNode, lane: LaneNode }
const edgeTypes = { flow: FlowEdge }
const LH = 118, CW = 206, NW = 184

export default function Stories() {
  const nav = useNavigate()
  const [sid, setSid] = useState(STORIES[0].id)
  const story = STORIES.find((s) => s.id === sid)!
  const total = story.nodes.length
  const [step, setStep] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [picked, setPicked] = useState<number | null>(null)
  const [w, setW] = useState(1000)
  const box = useRef<HTMLDivElement>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => { setStep(-1); setPlaying(false); setPicked(null) }, [sid])
  useEffect(() => {
    window.clearInterval(timer.current)
    if (!playing) return
    timer.current = window.setInterval(() => setStep((s) => { if (s + 1 >= total) { setPlaying(false); return total } return s + 1 }), 1200)
    return () => window.clearInterval(timer.current)
  }, [playing, total])
  useEffect(() => {
    const el = box.current; if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  const lanes = useMemo(() => (['user', 'admin', 'sys', 'pmc'] as Lane[]).filter((l) => story.nodes.some((n) => n.lane === l)), [story])
  const boardW = total * CW + 24
  const zoom = Math.min(1, Math.max(0.85, w / boardW))
  const height = lanes.length * LH * zoom + 8
  const stOf = (i: number): St => (step >= total || i < step ? 'ok' : i === step ? 'run' : 'idle')

  const { nodes, edges } = useMemo(() => {
    const ln: Node[] = lanes.map((l, i) => ({ id: `lane-${l}`, type: 'lane', position: { x: 0, y: i * LH }, data: { lane: l, w: boardW, h: LH - 8 }, draggable: false, selectable: false, zIndex: -1 }))
    const sn: Node[] = story.nodes.map((n, i) => ({ id: `n${i}`, type: 'step', position: { x: 14 + i * CW, y: lanes.indexOf(n.lane) * LH + 30 }, data: { n, st: stOf(i), picked: picked === i, pick: () => setPicked(i) }, width: NW }))
    const es: Edge[] = story.nodes.slice(1).map((_, k) => {
      const i = k + 1, st = stOf(i) === 'run' ? 'run' : step >= total || i < step ? 'ok' : 'idle'
      return { id: `e${i}`, source: `n${i - 1}`, target: `n${i}`, type: 'flow', data: { st }, markerEnd: { type: MarkerType.ArrowClosed, color: st === 'ok' ? '#458C4A' : st === 'run' ? '#0213B0' : '#C6CEE6' } }
    })
    return { nodes: [...ln, ...sn], edges: es }
  }, [story, lanes, step, picked, boardW]) // eslint-disable-line

  useEffect(() => {
    const i = Math.min(Math.max(step, 0), total - 1)
    box.current?.scrollTo({ left: Math.max(0, (14 + i * CW) * zoom - 160), behavior: 'smooth' })
  }, [step]) // eslint-disable-line

  const cur = story.nodes[picked ?? Math.min(Math.max(step, 0), total - 1)]
  const play = () => { if (step >= total || step < 0) setStep(0); setPlaying(true) }
  return (
    <>
      <PageHead title="Luồng nghiệp vụ" meta={<span>Bấm chạy để xem từng bước.</span>} />
      <Flex gap={8} wrap style={{ marginBottom: 14 }}>
        {STORIES.map((s) => <button key={s.id} className={`pill${s.id === sid ? ' on' : ''}`} onClick={() => setSid(s.id)}>{s.title}</button>)}
      </Flex>
      <div className="flow-card">
        <Flex justify="space-between" align="center" gap={12} wrap style={{ marginBottom: 12 }}>
          <div><b style={{ fontSize: 16 }}>{story.title}</b><div className="muted small">{story.goal}</div></div>
          <Flex gap={8}>
            {playing ? <Button icon={<PauseOutlined />} onClick={() => setPlaying(false)}>Tạm dừng</Button> : <Button type="primary" icon={<CaretRightOutlined />} onClick={play}>{step >= total ? 'Chạy lại' : step < 0 ? 'Chạy' : 'Tiếp tục'}</Button>}
            <Button icon={<ReloadOutlined />} disabled={step < 0} onClick={() => { setPlaying(false); setStep(-1) }}>Đặt lại</Button>
          </Flex>
        </Flex>
        <div ref={box} className="flow-scroll">
          <div style={{ width: boardW * zoom, height }}>
            <ReactFlow key={`${sid}-${zoom.toFixed(2)}`} nodes={nodes} edges={edges} nodeTypes={types} edgeTypes={edgeTypes} defaultViewport={{ x: 0, y: 0, zoom }} minZoom={zoom} maxZoom={zoom}
              nodesConnectable={false} nodesDraggable={false} elementsSelectable={false} panOnDrag={false} zoomOnScroll={false} zoomOnPinch={false} zoomOnDoubleClick={false} preventScrolling={false} proOptions={{ hideAttribution: true }}>
              <Background gap={22} color="#EEF2FB" />
            </ReactFlow>
          </div>
        </div>
        <Flex align="center" justify="space-between" gap={12} wrap style={{ marginTop: 12 }}>
          <span><b>{cur.title}</b> <span className="muted">· {cur.sub}</span></span>
          {cur.to && <Button size="small" onClick={() => nav(cur.to!)}>Mở màn hình</Button>}
        </Flex>
      </div>
    </>
  )
}
