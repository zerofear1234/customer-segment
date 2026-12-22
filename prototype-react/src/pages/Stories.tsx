import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { BaseEdge, Background, BackgroundVariant, Handle, MarkerType, Position, ReactFlow, getSmoothStepPath } from '@xyflow/react'
import type { Edge, EdgeProps, Node, NodeProps } from '@xyflow/react'
import { Button, Flex } from 'antd'
import {
  ApiOutlined, BellOutlined, CaretRightOutlined, PauseCircleOutlined, CheckCircleOutlined, ClockCircleOutlined, CloudUploadOutlined, CopyOutlined, DatabaseOutlined, EditOutlined, EyeOutlined, FileSearchOutlined,
  FilterOutlined, GiftOutlined, HistoryOutlined, InboxOutlined, LayoutOutlined, NumberOutlined, PauseOutlined, PlayCircleOutlined, ReloadOutlined, SafetyOutlined, SendOutlined,
  SettingOutlined, StopOutlined, SyncOutlined, TagOutlined, TeamOutlined, UnorderedListOutlined, SaveOutlined, SwapOutlined, AppstoreOutlined,
} from '@ant-design/icons'
import { PageHead } from '../components/ui'

type Lane = 'user' | 'admin' | 'sys' | 'pmc'
const LANE: Record<Lane, { name: string; color: string; bg: string }> = {
  user: { name: 'Người dùng', color: '#0213B0', bg: '#F3F6FF' },
  admin: { name: 'Quản trị viên', color: '#B25E09', bg: '#FFF7EC' },
  sys: { name: 'Hệ thống', color: '#2E7D32', bg: '#F2F9F2' },
  pmc: { name: 'Nơi nhận', color: '#7B3FA0', bg: '#F8F2FB' },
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
      { lane: 'admin', icon: 'out', title: 'Nơi nhận', sub: 'PMC hoặc CRM: làm sau được', to: '/admin/outputs' },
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
    id: 'pmc', title: 'Gửi sang PMC', goal: 'Dùng cho CTKM. Đưa danh sách khách vào PMC, gán CTKM làm trong PMC.',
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
    id: 'crm', title: 'Gửi sang CRM', goal: 'Dùng khi không làm CTKM. Đưa danh sách khách sang CRM.',
    nodes: [
      { lane: 'user', icon: 'out', title: 'Bật gửi CRM', sub: 'Làm sau khi đã có mã', to: '/' },
      { lane: 'sys', icon: 'safe', title: 'Kiểm tra dung lượng', sub: 'Quá lớn thì chia nhỏ', to: '/' },
      { lane: 'sys', icon: 'send', title: 'Gửi danh sách', sub: 'Khách thêm và khách bớt' },
      { lane: 'pmc', icon: 'save', title: 'CRM nhận', sub: 'Cập nhật danh sách khách' },
      { lane: 'user', icon: 'ok', title: 'Dùng trong CRM', sub: 'Theo cách CRM đang làm' },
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
type SData = { n: SNode; st: St; pick: () => void; picked: boolean; i: number }
function StepNode({ data }: NodeProps<Node<SData>>) {
  const { n, st, pick, picked, i } = data
  const L = LANE[n.lane]
  return (
    <div className={`sn ${st}${picked ? ' picked' : ''}`} style={{ ['--c' as string]: L.color }} onClick={pick}>
      <Handle id="tl" type="target" position={Position.Left} /><Handle id="tr" type="target" position={Position.Right} /><Handle id="tt" type="target" position={Position.Top} />
      <Handle id="sr" type="source" position={Position.Right} /><Handle id="sl" type="source" position={Position.Left} /><Handle id="sb" type="source" position={Position.Bottom} />
      <span className="sn-ic">{st === 'ok' ? <CheckCircleOutlined /> : ICON[n.icon]}</span>
      <div className="sn-tx"><span className="sn-no">Bước {i + 1} · {L.name}</span><b>{n.title}</b><span>{n.sub}</span></div>
      {st === 'run' && <i className="sn-bar" />}
    </div>
  )
}
/** Cạnh có các chấm chạy dọc đường khi bước đang diễn ra. */
function FlowEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, markerEnd, data }: EdgeProps) {
  const [path] = getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, borderRadius: 18 })
  const st = (data as { st: St }).st
  const color = st === 'ok' ? '#458C4A' : st === 'run' ? '#0213B0' : '#C6CEE6'
  return (
    <>
      <BaseEdge id={id} path={path} markerEnd={markerEnd} style={{ stroke: color, strokeWidth: st === 'idle' ? 2 : 3, strokeDasharray: st === 'run' ? '7 6' : undefined }} />
      {st === 'run' && [0, 0.4, 0.8].map((d) => <circle key={d} r="6" fill="#0213B0" visibility="hidden"><set attributeName="visibility" to="visible" begin={`${d}s`} fill="freeze" /><animateMotion dur="1.3s" begin={`${d}s`} repeatCount="indefinite" path={path} /></circle>)}
    </>
  )
}
const types = { step: StepNode }
const edgeTypes = { flow: FlowEdge }
const NW = 250, GX = 90, ROW = 190

export default function Stories() {
  const nav = useNavigate()
  const [sid, setSid] = useState(STORIES[0].id)
  const story = STORIES.find((s) => s.id === sid)!
  const total = story.nodes.length
  const [step, setStep] = useState(0) // 0..total-1 đang chạy, total và total+1 là xong, rồi lặp lại
  const [playing, setPlaying] = useState(true)
  const [picked, setPicked] = useState<number | null>(null)
  const [w, setW] = useState(1000)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => { setStep(0); setPicked(null); setPlaying(true) }, [sid])
  useEffect(() => {
    if (!playing) return
    const t = window.setInterval(() => setStep((s) => (s + 1 > total + 1 ? 0 : s + 1)), 1400)
    return () => window.clearInterval(t)
  }, [playing, total])
  useEffect(() => {
    const el = box.current; if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  const cols = Math.min(4, Math.max(2, Math.floor((w - 40) / (NW + GX))))
  const rows = Math.ceil(total / cols)
  const height = Math.max(440, rows * ROW + 100)
  const stOf = (i: number): St => (step >= total || i < step ? 'ok' : i === step ? 'run' : 'idle')
  const pos = (i: number) => { const r = Math.floor(i / cols), c = i % cols; return { r, x: (r % 2 ? cols - 1 - c : c) * (NW + GX), y: r * ROW + 74, rev: r % 2 === 1 } }

  const { nodes, edges } = useMemo(() => {
    const sn: Node[] = story.nodes.map((n, i) => { const p = pos(i); return { id: `n${i}`, type: 'step', position: { x: p.x, y: p.y }, data: { n, st: stOf(i), i, picked: picked === i, pick: () => { setPicked(i); setStep(i); setPlaying(false) } }, width: NW } })
    const es: Edge[] = story.nodes.slice(1).map((_, k) => {
      const i = k + 1, a = pos(i - 1), b = pos(i)
      const st: St = step >= total || i < step ? 'ok' : i === step ? 'run' : 'idle'
      const color = st === 'ok' ? '#458C4A' : st === 'run' ? '#0213B0' : '#C6CEE6'
      const down = b.r !== a.r
      return { id: `e${i}`, source: `n${i - 1}`, target: `n${i}`, type: 'flow', sourceHandle: down ? 'sb' : a.rev ? 'sl' : 'sr', targetHandle: down ? 'tt' : a.rev ? 'tr' : 'tl', data: { st }, markerEnd: { type: MarkerType.ArrowClosed, color } }
    })
    return { nodes: sn, edges: es }
  }, [story, step, picked, cols]) // eslint-disable-line

  const cur = story.nodes[Math.min(picked ?? step, total - 1)]
  const used = (['user', 'admin', 'sys', 'pmc'] as Lane[]).filter((l) => story.nodes.some((n) => n.lane === l))
  return (
    <>
      <PageHead title="Luồng nghiệp vụ" meta={<span>Tự chạy liên tục. Bấm vào một bước để dừng tại đó.</span>} />
      <Flex gap={8} wrap style={{ marginBottom: 14 }}>
        {STORIES.map((s) => <button key={s.id} className={`pill${s.id === sid ? ' on' : ''}`} onClick={() => setSid(s.id)}>{s.title}</button>)}
      </Flex>
      <div className="flow-card">
        <div ref={box} className="canvas" style={{ height }}>
          <div className="cv-top">
            <div><b style={{ fontSize: 17 }}>{story.title}</b><div className="muted small">{story.goal}</div></div>
            <Flex gap={12} align="center" wrap>
              {used.map((l) => <span key={l} className="small" style={{ color: LANE[l].color }}>● {LANE[l].name}</span>)}
              <Button size="small" type="text" icon={playing ? <PauseCircleOutlined /> : <PlayCircleOutlined />} onClick={() => { setPicked(null); setPlaying(!playing) }}>{playing ? 'Dừng' : 'Chạy tiếp'}</Button>
            </Flex>
          </div>
          <ReactFlow key={`${sid}-${cols}-${Math.round(w / 100)}`} nodes={nodes} edges={edges} nodeTypes={types} edgeTypes={edgeTypes} fitView fitViewOptions={{ padding: 0.12, maxZoom: 1.1 }} minZoom={0.4} maxZoom={1.2}
            nodesConnectable={false} nodesDraggable={false} elementsSelectable={false} panOnDrag={false} zoomOnScroll={false} zoomOnPinch={false} zoomOnDoubleClick={false} preventScrolling={false} proOptions={{ hideAttribution: true }}>
            <Background variant={BackgroundVariant.Dots} gap={22} size={1.4} color="#D5DCEF" />
          </ReactFlow>
        </div>
        <Flex align="center" justify="space-between" gap={12} wrap style={{ marginTop: 12 }}>
          <span><b>{cur.title}</b> <span className="muted">· {cur.sub}</span></span>
          {cur.to && <Button size="small" onClick={() => nav(cur.to!)}>Mở màn hình</Button>}
        </Flex>
      </div>
    </>
  )
}
