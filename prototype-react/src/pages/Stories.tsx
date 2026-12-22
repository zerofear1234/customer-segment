import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Background, Handle, MarkerType, Position, ReactFlow } from '@xyflow/react'
import type { Edge, Node, NodeProps } from '@xyflow/react'
import { Button, Card, Flex } from 'antd'
import { CaretRightOutlined, PauseOutlined, ReloadOutlined } from '@ant-design/icons'
import { FIXED } from '../components/Flows'
import { PageHead } from '../components/ui'

type Lane = 'user' | 'admin' | 'sys' | 'pmc'
const LANE: Record<Lane, { name: string; bg: string }> = {
  user: { name: 'Người dùng (Marketing)', bg: '#F5F8FF' },
  admin: { name: 'Quản trị viên', bg: '#FFF8F0' },
  sys: { name: 'Hệ thống segment', bg: '#F4FAF4' },
  pmc: { name: 'PMC', bg: '#F8F3FB' },
}
interface SNode { id: string; lane: Lane; col: number; title: string; sub: string; note: string; to?: string }
interface Story { id: string; title: string; who: string; goal: string; nodes: SNode[]; edges: [string, string, string?][] }

const STORIES: Story[] = [
  {
    id: 'setup', title: 'Thiết lập nền tảng', who: 'Quản trị viên', goal: 'Chuẩn bị để người dùng tạo được segment: dữ liệu nguồn, nơi nhận và quyền.',
    nodes: [
      { id: 'a1', lane: 'admin', col: 0, title: 'Tạo namespace', sub: 'Ví dụ SFA_GT', note: 'Namespace gom các loại key của một nhóm khách hàng, ví dụ customer_code và original_customer_code.', to: '/admin/namespaces' },
      { id: 'a2', lane: 'admin', col: 1, title: 'Khai báo kết nối', sub: 'ClickHouse, Kafka', note: 'Nhập địa chỉ ClickHouse (dữ liệu nguồn) và Kafka (nơi gửi output).', to: '/admin/connections' },
      { id: 's1', lane: 'sys', col: 1, title: 'Kiểm tra kết nối', sub: 'Khi bấm lưu', note: 'Hệ thống thử kết nối ngay lúc lưu. Lỗi thì báo, không lưu kết nối hỏng.' },
      { id: 'a3', lane: 'admin', col: 2, title: 'Khai báo nguồn dữ liệu', sub: '3 bảng: thông tin, doanh số, CTTB', note: 'Chọn bảng ClickHouse và các field được phép dùng làm điều kiện.', to: '/admin/sources' },
      { id: 'a4', lane: 'admin', col: 3, title: 'Tạo output', sub: 'Topic và template tin nhắn', note: 'Output là nơi nhận kết quả, ví dụ PMC hoặc Loyalty. Có thể làm sau, không bắt buộc ở bước đầu.', to: '/admin/outputs' },
      { id: 'a5', lane: 'admin', col: 4, title: 'Tạo page', sub: 'Gán nguồn, output, người dùng', note: 'Page là không gian làm việc: người dùng chỉ thấy nguồn và output của page mình được cấp quyền.', to: '/admin/pages' },
      { id: 'a6', lane: 'admin', col: 5, title: 'Kích hoạt page', sub: 'DRAFT → ACTIVE', note: 'Page ACTIVE mới xuất hiện ở bước "Chọn page" khi tạo segment.', to: '/admin/pages' },
    ],
    edges: [['a1', 'a2'], ['a2', 's1', 'lưu'], ['s1', 'a3'], ['a3', 'a4'], ['a4', 'a5'], ['a5', 'a6']],
  },
  {
    id: 'create', title: 'Tạo segment mới', who: 'Marketing', goal: 'Từ điều kiện chọn khách hàng đến một segment có mã riêng và danh sách key.',
    nodes: [
      { id: 'u1', lane: 'user', col: 0, title: 'Chọn page', sub: 'Và loại key', note: 'Chỉ hiện page ACTIVE mà bạn được cấp quyền.', to: '/new' },
      { id: 'u2', lane: 'user', col: 1, title: 'Dựng điều kiện', sub: '3 khối: cơ bản, doanh số, CTTB', note: 'Mỗi khối có thể thêm điều kiện và nhóm. Rule đầu của nhóm có thể đặt NOT, từ rule thứ hai chọn AND hoặc OR. Bên phải có diễn giải tiếng Việt và ước tính nhanh (số mô phỏng).', to: '/new' },
      { id: 's1', lane: 'sys', col: 2, title: 'Chạy xem trước', sub: 'Bitmap trên ClickHouse', note: 'Dựng truy vấn theo từng nhóm, đếm key, lưu kết quả 30 phút.', to: '/new' },
      { id: 'u3', lane: 'user', col: 3, title: 'Xem kết quả trước', sub: 'Số key, mẫu key, cần xác minh', note: 'Xem số key theo nhóm và một mẫu key. Chưa ổn thì quay lại sửa điều kiện.', to: '/new' },
      { id: 'u4', lane: 'user', col: 4, title: 'Đặt tên, lịch, SKU', sub: 'Không chọn output ở bước này', note: 'Tên chỉ để hiển thị, mã là cố định. Có thể bật chạy theo lịch và chọn áp dụng cho SKU nào.', to: '/new' },
      { id: 's2', lane: 'sys', col: 5, title: 'Sinh mã segment', sub: 'SEG-GT-xxxxxx', note: 'Mã tự tăng, duy nhất, không đổi. Dùng trong API và liên kết.' },
      { id: 's3', lane: 'sys', col: 6, title: 'Build và lưu kết quả', sub: 'Bitmap + lịch sử lần chạy', note: 'Sao chép bitmap kết quả, ghi lần chạy đầu tiên. Xong là có segment, chưa gửi đi đâu.' },
      { id: 'u5', lane: 'user', col: 7, title: 'Xem segment', sub: 'Có mã và số key', note: 'Mở trang chi tiết của segment vừa tạo.', to: '/' },
    ],
    edges: [['u1', 'u2'], ['u2', 's1', 'Tiếp tục'], ['s1', 'u3'], ['u3', 'u4'], ['u4', 's2', 'Tạo'], ['s2', 's3'], ['s3', 'u5']],
  },
  {
    id: 'track', title: 'Theo dõi segment', who: 'Marketing', goal: 'Tìm segment, xem kết quả, điều kiện và lịch sử chạy.',
    nodes: [
      { id: 'u1', lane: 'user', col: 0, title: 'Mở danh sách', sub: 'Lọc, tìm, phân trang', note: 'Lọc theo vòng đời, loại, nhóm sở hữu, thẻ. Tìm theo mã hoặc tên.', to: '/' },
      { id: 'u2', lane: 'user', col: 1, title: 'Mở chi tiết', sub: 'Bấm một dòng', note: 'Trang chi tiết có các tab: Kết quả, Điều kiện, Lịch sử chạy, Output và lịch, Ước tính suất, Liên kết.', to: '/' },
      { id: 'u3', lane: 'user', col: 2, title: 'Tab Kết quả', sub: 'Cơ cấu và danh sách key', note: 'Cuộn ảo qua toàn bộ key, đi tới một mã cụ thể, lọc theo trạng thái.', to: '/' },
      { id: 'u4', lane: 'user', col: 3, title: 'Tab Điều kiện', sub: 'Danh sách hoặc sơ đồ', note: 'Điều kiện của segment đã tạo không sửa được, muốn đổi thì nhân bản.', to: '/' },
      { id: 'u5', lane: 'user', col: 4, title: 'Tab Lịch sử chạy', sub: '30 lần gần nhất', note: 'Mỗi lần chạy có số key thêm, bỏ, thời gian và trạng thái từng output.', to: '/history' },
      { id: 's1', lane: 'sys', col: 4, title: 'Cảnh báo lỗi', sub: 'Output lỗi, tin quá 1 MB', note: 'Lần chạy lỗi được gom ở trang Lịch sử chạy để xử lý.', to: '/history' },
    ],
    edges: [['u1', 'u2'], ['u2', 'u3'], ['u3', 'u4'], ['u4', 'u5'], ['u5', 's1', 'nếu lỗi']],
  },
  {
    id: 'refresh', title: 'Làm mới theo lịch', who: 'Hệ thống', goal: 'Segment theo lịch tự cập nhật mỗi ngày mà không làm nghẽn ClickHouse.',
    nodes: [
      { id: 'u1', lane: 'user', col: 0, title: 'Bật chạy theo lịch', sub: 'Cron: hằng ngày, tuần, tháng', note: 'Đặt ở bước Cấu hình khi tạo. Có cảnh báo nếu giờ chạy sớm hơn lúc dữ liệu nguồn sẵn sàng.', to: '/new' },
      { id: 's1', lane: 'sys', col: 1, title: 'Đến giờ chạy', sub: 'Theo cron', note: 'Đây là mô hình đề xuất. Cần xác nhận với team Data cách lập lịch thật.' },
      { id: 's2', lane: 'sys', col: 2, title: 'Chờ dữ liệu nguồn', sub: 'Sẵn sàng 06:00, chạy từ 06:30', note: 'Giả định: dữ liệu về lúc 06:00, chừa đệm 30 phút. Cần xác nhận với Data.', to: '/schedule' },
      { id: 's3', lane: 'sys', col: 3, title: 'Xếp hàng build', sub: 'Tối đa 6 build đồng thời', note: 'Dàn đều lịch để không dồn nhiều build cùng phút. Con số 6 là giả định.', to: '/schedule' },
      { id: 's4', lane: 'sys', col: 4, title: 'Build lại bitmap', sub: 'Tính lại điều kiện', note: 'Chạy lại toàn bộ điều kiện trên dữ liệu mới.' },
      { id: 's5', lane: 'sys', col: 5, title: 'So với lần trước', sub: 'Thêm và bỏ bao nhiêu key', note: 'Chỉ phần thay đổi (thêm, bỏ) cần gửi đi.' },
      { id: 's6', lane: 'sys', col: 6, title: 'Lưu lịch sử', sub: 'Số key, thời gian, trạng thái', note: 'Ghi vào Lịch sử chạy của segment.', to: '/history' },
      { id: 'u2', lane: 'user', col: 6, title: 'Xem kết quả', sub: 'Số key mới nhất', note: 'Người dùng thấy số key và biểu đồ xu hướng đã cập nhật.', to: '/' },
    ],
    edges: [['u1', 's1'], ['s1', 's2'], ['s2', 's3'], ['s3', 's4'], ['s4', 's5'], ['s5', 's6'], ['s6', 'u2']],
  },
  {
    id: 'pmc', title: 'Đồng bộ segment sang PMC', who: 'Marketing và PMC', goal: 'Đưa mã khách hàng của segment vào PMC để làm CTKM. Việc gán CTKM làm trong PMC.',
    nodes: [
      { id: 'u1', lane: 'user', col: 0, title: 'Bật output PMC', sub: 'Trong trang segment', note: 'Cấu hình output sau khi đã có mã, không làm lúc tạo.', to: '/' },
      { id: 's1', lane: 'sys', col: 1, title: 'Kiểm tra kích thước', sub: 'Tin nhắn Kafka tối đa 1 MB', note: 'Danh sách key dài thì chia lô, hoặc dùng template bitmap.', to: '/' },
      { id: 's2', lane: 'sys', col: 2, title: 'Gửi tin nhắn Kafka', sub: 'PMC_UPSERT_SEGMENT_EVENT', note: 'Nội dung: segmentCode, tntInstId, values (thêm), removalValues (bỏ).' },
      { id: 'p1', lane: 'pmc', col: 3, title: 'Consumer nhận tin', sub: 'UpdateSegmentAndSegmentValue', note: 'Đã đọc trong mã PMC: mỗi tin xử lý một truy vấn IN trên toàn bộ giá trị rồi saveAll. Lỗi chỉ ghi log, không báo ngược.' },
      { id: 'p2', lane: 'pmc', col: 4, title: 'Ghi segment_value_t', sub: 'Chia 10 phân vùng theo mã', note: 'Phân vùng theo cluster = giá trị băm của mã segment. Xóa là xóa mềm.' },
      { id: 'p3', lane: 'pmc', col: 5, title: 'Tạo mã segment trong PMC', sub: 'Cần xác nhận cách làm', note: 'PMC tạo segment qua GraphQL prom_createSegment. Chưa biết hệ thống ngoài có được gọi không, cần hỏi team PMC.' },
      { id: 'p4', lane: 'pmc', col: 6, title: 'Gán vào CTKM', sub: 'Làm trực tiếp trong PMC', note: 'Chương trình tham chiếu segment bằng mã. Công cụ này không gán CTKM.' },
    ],
    edges: [['u1', 's1'], ['s1', 's2'], ['s2', 'p1', 'Kafka'], ['p1', 'p2'], ['p2', 'p3'], ['p3', 'p4']],
  },
  {
    id: 'sku', title: 'Bộ SKU và áp dụng SKU', who: 'Marketing', goal: 'Dùng lại một danh sách SKU nhiều lần và ghi rõ segment dùng cho SKU nào.',
    nodes: [
      { id: 'u1', lane: 'user', col: 0, title: 'Dán danh sách SKU', sub: 'Từ Excel', note: 'Mỗi mã một dòng, hoặc ngăn cách bằng dấu phẩy, tab, khoảng trắng.', to: '/sku' },
      { id: 's1', lane: 'sys', col: 1, title: 'Kiểm tra mã', sub: 'Trùng, không có trong danh mục', note: 'Mã trùng tự bỏ. Mã không có trong danh mục được báo để bỏ hoặc sửa.', to: '/sku' },
      { id: 'u2', lane: 'user', col: 2, title: 'Lưu bộ SKU', sub: 'Có phiên bản', note: 'Lưu lại tạo phiên bản mới (v1, v2...).', to: '/sku' },
      { id: 'u3', lane: 'user', col: 3, title: 'Dùng trong điều kiện', sub: 'Nút "Bộ SKU" ở field SKU', note: 'Chèn các mã của bộ vào ô SKU của rule doanh số.', to: '/new' },
      { id: 'u4', lane: 'user', col: 4, title: 'Áp dụng cho SKU', sub: 'Bước Cấu hình', note: 'Chọn tất cả SKU, theo bộ, hoặc dán danh sách riêng.', to: '/new' },
      { id: 's2', lane: 'sys', col: 5, title: 'Ghi phạm vi SKU', sub: 'Lưu cùng segment', note: 'Để khi làm CTKM trong PMC biết segment này dành cho SKU nào.' },
    ],
    edges: [['u1', 's1'], ['s1', 'u2'], ['u2', 'u3'], ['u3', 'u4'], ['u4', 's2']],
  },
  {
    id: 'life', title: 'Nhân bản và ngừng segment', who: 'Marketing', goal: 'Đổi điều kiện bằng cách nhân bản, và ngừng segment không dùng nữa.',
    nodes: [
      { id: 'u1', lane: 'user', col: 0, title: 'Mở segment', sub: 'Từ danh sách', note: 'Điều kiện của segment đã tạo không sửa trực tiếp.', to: '/' },
      { id: 'u2', lane: 'user', col: 1, title: 'Nhân bản', sub: 'Sao chép điều kiện', note: 'Mở wizard ở bước điều kiện với điều kiện cũ để chỉnh.', to: '/new' },
      { id: 's1', lane: 'sys', col: 2, title: 'Tạo segment mới', sub: 'Mã mới, tên mới', note: 'Segment gốc giữ nguyên.' },
      { id: 'u3', lane: 'user', col: 1, title: 'Đổi tên hiển thị', sub: 'Mã không đổi', note: 'Tên từ 3 đến 120 ký tự.', to: '/' },
      { id: 'u4', lane: 'user', col: 2, title: 'Ngừng segment', sub: 'Có hộp xác nhận', note: 'Nhắc kiểm tra trong PMC xem CTKM nào đang dùng mã này.', to: '/' },
      { id: 's2', lane: 'sys', col: 3, title: 'Dừng lịch và output', sub: 'Giữ lại lịch sử', note: 'Sau khi ngừng, segment không chạy theo lịch và không gửi output.' },
    ],
    edges: [['u1', 'u2'], ['u2', 's1'], ['u1', 'u3'], ['u3', 'u4'], ['u4', 's2']],
  },
]

type St = 'idle' | 'run' | 'ok'
type SData = { n: SNode; st: St; picked: boolean; pick: () => void }
function StepNode({ data }: NodeProps<Node<SData>>) {
  const { n, st, picked, pick } = data
  const tag = { user: 'Người dùng', admin: 'Quản trị', sys: 'Hệ thống', pmc: 'PMC' }[n.lane]
  return (
    <div className={`fnode ${st}`} onClick={pick} style={{ width: 200, cursor: 'pointer', outline: picked ? '2px solid #0213B0' : undefined, opacity: st === 'idle' ? 0.72 : 1 }}>
      <Handle type="target" position={Position.Left} /><Handle type="source" position={Position.Right} />
      <div className="faint small" style={{ marginBottom: 2 }}>{tag}</div>
      <h4>{n.title}</h4>
      <div className="sub">{n.sub}</div>
    </div>
  )
}
function LaneNode({ data }: NodeProps<Node<{ label: string; w: number; h: number; bg: string }>>) {
  return <div style={{ width: data.w, height: data.h, background: data.bg, borderRadius: 8, border: '1px solid #E4E9F6', padding: '6px 12px', fontSize: 12, color: '#6B7192', fontWeight: 500 }}>{data.label}</div>
}
const types = { step: StepNode, lane: LaneNode }
const LH = 150, CW = 232

export default function Stories() {
  const nav = useNavigate()
  const [sid, setSid] = useState(STORIES[1].id)
  const story = STORIES.find((s) => s.id === sid)!
  const [step, setStep] = useState(-1) // -1: chưa chạy, n: đang ở bước n, nodes.length: xong
  const [playing, setPlaying] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const box = useRef<HTMLDivElement>(null)
  const boardW = (Math.max(...story.nodes.map((n) => n.col)) + 1) * CW + 40
  const total = story.nodes.length

  useEffect(() => { setStep(-1); setPlaying(false); setPicked(null) }, [sid])
  useEffect(() => {
    window.clearInterval(timer.current)
    if (!playing) return
    timer.current = window.setInterval(() => setStep((s) => { if (s + 1 >= total) { setPlaying(false); return total } return s + 1 }), 1300)
    return () => window.clearInterval(timer.current)
  }, [playing, total])

  useEffect(() => {
    const n = story.nodes[Math.min(Math.max(step, 0), total - 1)]
    box.current?.scrollTo({ left: Math.max(0, n.col * CW - 220), behavior: 'smooth' })
  }, [step]) // eslint-disable-line
  const lanes = useMemo(() => (['user', 'admin', 'sys', 'pmc'] as Lane[]).filter((l) => story.nodes.some((n) => n.lane === l)), [story])
  const stOf = (i: number): St => (i < step || step >= total ? 'ok' : i === step ? 'run' : 'idle')
  const { nodes, edges } = useMemo(() => {
    const maxCol = Math.max(...story.nodes.map((n) => n.col))
    const w = (maxCol + 1) * CW + 40
    const ln: Node[] = lanes.map((l, i) => ({ id: `lane-${l}`, type: 'lane', position: { x: -20, y: i * LH }, data: { label: LANE[l].name, w, h: LH - 10, bg: LANE[l].bg }, draggable: false, selectable: false, zIndex: -1 }))
    const order = new Map(story.nodes.map((n, i) => [n.id, i]))
    const sn: Node[] = story.nodes.map((n, i) => ({ id: n.id, type: 'step', position: { x: n.col * CW, y: lanes.indexOf(n.lane) * LH + 34 }, data: { n, st: stOf(i), picked: picked === n.id, pick: () => { setPicked(n.id) } } }))
    const es: Edge[] = story.edges.map(([a, b, label]) => {
      const ti = order.get(b) ?? 0
      const done = ti < step || step >= total, now = ti === step
      const color = done ? '#458C4A' : now ? '#0213B0' : '#B8C2DE'
      return { id: `${a}-${b}`, source: a, target: b, type: 'smoothstep', label, animated: now, style: { stroke: color, strokeWidth: now ? 2.4 : 1.8 }, labelStyle: { fontSize: 11, fill: '#4A5073' }, labelBgPadding: [4, 2], markerEnd: { type: MarkerType.ArrowClosed, color } }
    })
    return { nodes: [...ln, ...sn], edges: es }
  }, [story, lanes, step, picked]) // eslint-disable-line

  const sel = story.nodes.find((n) => n.id === picked) ?? story.nodes[Math.min(Math.max(step, 0), total - 1)]
  const play = () => { if (step >= total || step < 0) setStep(0); setPlaying(true) }
  return (
    <>
      <PageHead title="Luồng nghiệp vụ" meta={<span>Các luồng theo từng user story. Bấm chạy để xem từng bước, bấm vào một bước để xem chi tiết.</span>} />
      <Flex gap={8} wrap style={{ marginBottom: 16 }}>
        {STORIES.map((s) => <Button key={s.id} type={s.id === sid ? 'primary' : 'default'} onClick={() => setSid(s.id)}>{s.title}</Button>)}
      </Flex>
      <Card title={<div><div style={{ fontSize: 16 }}>{story.title} <span className="faint small" style={{ fontWeight: 400 }}>· {story.who}</span></div><div className="muted small" style={{ fontWeight: 400 }}>{story.goal}</div></div>}
        extra={<Flex gap={8}>
          {playing ? <Button icon={<PauseOutlined />} onClick={() => setPlaying(false)}>Tạm dừng</Button> : <Button type="primary" icon={<CaretRightOutlined />} onClick={play}>{step >= total ? 'Chạy lại' : step < 0 ? 'Chạy mô phỏng' : 'Tiếp tục'}</Button>}
          <Button icon={<ReloadOutlined />} onClick={() => { setPlaying(false); setStep(-1) }} disabled={step < 0}>Đặt lại</Button>
        </Flex>} styles={{ header: { minHeight: 64 } }} style={{ marginBottom: 16 }}>
        <div ref={box} style={{ overflowX: 'auto', border: '1px solid var(--line)', borderRadius: 8, background: '#fff' }}>
          <div style={{ width: boardW, height: lanes.length * LH + 10 }}>
            <ReactFlow nodes={nodes} edges={edges} nodeTypes={types} defaultViewport={{ x: 20, y: 6, zoom: 1 }} minZoom={1} maxZoom={1} nodesConnectable={false} {...FIXED} proOptions={{ hideAttribution: true }}>
              <Background gap={20} color="#EEF2FB" />
            </ReactFlow>
          </div>
        </div>
      </Card>
      <div className="eq c2">
        <Card title="Các bước">
          <ol style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {story.nodes.map((n, i) => (
              <li key={n.id} onClick={() => setPicked(n.id)} style={{ cursor: 'pointer', color: stOf(i) === 'idle' ? '#6B7192' : '#14183A', fontWeight: stOf(i) === 'run' ? 600 : 400 }}>
                {n.title} <span className="faint small">· {n.sub}</span>
              </li>
            ))}
          </ol>
        </Card>
        <Card title={sel.title}>
          <div className="faint small" style={{ marginBottom: 6 }}>{LANE[sel.lane].name}</div>
          <p style={{ margin: '0 0 12px' }}>{sel.note}</p>
          {sel.to && <Button onClick={() => nav(sel.to!)}>Mở màn hình liên quan</Button>}
        </Card>
      </div>
    </>
  )
}
