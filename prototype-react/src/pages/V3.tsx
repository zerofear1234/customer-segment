import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, Treemap, XAxis, YAxis } from 'recharts'
import { bin } from 'd3-array'
import dayjs from 'dayjs'
import type { Dayjs } from 'dayjs'
import { Alert, App, Button, Card, DatePicker, Flex, Form, Input, Segmented, Select, Switch, Table } from 'antd'
import { useApp } from '../store'
import { nf, nfc, UNIVERSE } from '../data'
import { BarList, CompositionBar, PAGER, PageHead, PlanCard, Prop, Stats, Status } from '../components/ui'
import type { Tone } from '../components/ui'
import { MapFlow } from '../components/Flows'
import { CHART_COLORS, ChartCard, Clip, MAX_SERIES, SeriesPicker, SeriesTooltip, downsample, tick } from '../components/charts'
import { SlotEstimator } from '../components/SlotEstimator'

const Note = () => <p className="faint small" style={{ marginTop: 16 }}>Số liệu trong màn này là minh họa để quyết định, chưa lấy từ hệ thống.</p>
const BLUE = '#0213B0', GREEN = '#458C4A', ORANGE = '#F17641', SKY = '#4798F8', LINE = ['#0213B0', '#4798F8', '#F17641', '#458C4A']
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

/* ---------- Tổng quan ---------- */
export function V3Overview() {
  const nav = useNavigate()
  const caps: { key: string; title: string; en: string; phase: 'Thử nghiệm' | 'Thí điểm'; has: string; need: string }[] = [
    { key: 'promotion', title: 'Promotion', en: 'Đồng bộ segment sang PMC để làm CTKM, chính sách bán hàng', phase: 'Thí điểm', has: 'Gửi danh sách key sang PMC qua Kafka', need: 'Tạo mã segment bên PMC, đồng bộ theo lô. Gán vào CTKM làm trong PMC' },
    { key: 'notification', title: 'Notification & Personalization', en: 'Cá nhân hóa thông báo, chương trình theo phân khúc', phase: 'Thử nghiệm', has: 'Output Kafka có template tin nhắn', need: 'Nội dung theo từng nhóm, ghép biến cá nhân hóa' },
    { key: 'recommendation', title: 'Recommendation', en: 'Gợi ý sản phẩm, chương trình, hành động bán hàng', phase: 'Thử nghiệm', has: 'Chưa có', need: 'Điểm gợi ý theo điểm bán, không chỉ danh sách key' },
    { key: 'analytics', title: 'Customer Analytics', en: 'Phân tích hành vi, tiềm năng, hiệu quả khai thác', phase: 'Thử nghiệm', has: 'Số key và thay đổi giữa các lần chạy', need: 'Chỉ số hiệu quả, so sánh nhóm, theo dõi theo thời gian' },
    { key: 'multichannel', title: 'Multi-channel', en: 'Dùng chung dữ liệu và quy tắc cho nhiều kênh', phase: 'Thử nghiệm', has: 'Namespace và page tách theo team', need: 'Chia sẻ rule giữa page, chuẩn hóa key giữa kênh' },
  ]
  return (
    <>
      <PageHead title="Hướng mở rộng V3" meta={<span>Một nền tảng phân khúc dùng chung cho nhiều nghiệp vụ và kênh<Prop /></span>} />
      <Card title="Một lõi segment, nhiều nơi dùng" style={{ marginBottom: 16 }}>
        <MapFlow height={420}
          nodes={[
            { id: 'd', x: 0, y: 150, data: { title: 'Dữ liệu ClickHouse', sub: 'Điểm bán, doanh số, SKU' } },
            { id: 'c', x: 260, y: 150, data: { title: 'Lõi segment', sub: 'Rule, bitmap, phiên bản key', tone: 'ok' } },
            { id: 'p', x: 560, y: 0, data: { title: 'Promotion', sub: 'PMC · CTKM', tone: 'in' } },
            { id: 'n', x: 560, y: 80, data: { title: 'Notification', sub: 'SFA app · SMS · Zalo', tone: 'wait', tag: 'Mới' } },
            { id: 'r', x: 560, y: 160, data: { title: 'Recommendation', sub: 'Gợi ý SKU, hành động', tone: 'wait', tag: 'Mới' } },
            { id: 'a', x: 560, y: 240, data: { title: 'Customer Analytics', sub: 'Hiệu quả theo nhóm', tone: 'wait', tag: 'Mới' } },
            { id: 'm', x: 560, y: 320, data: { title: 'Multi-channel', sub: 'GT · MT · B2C · D2C · Loyalty', tone: 'wait', tag: 'Mới' } },
          ]}
          edges={[{ a: 'd', b: 'c' }, { a: 'c', b: 'p' }, { a: 'c', b: 'n' }, { a: 'c', b: 'r' }, { a: 'c', b: 'a' }, { a: 'c', b: 'm' }]} />
      </Card>
      <div className="eq c3">
        {caps.map((c) => (
          <Card key={c.key} title={c.key === 'notification' ? 'Notification' : c.title} extra={<Status tone={c.phase === 'Thí điểm' ? 'info' : 'wait'}>{c.phase}</Status>} hoverable onClick={() => nav(`/v3/${c.key}`)}>
            <p className="muted" style={{ minHeight: 44 }}>{c.en}</p>
            <div className="small" style={{ minHeight: 40 }}><b>Đã có:</b> {c.has}</div>
            <div className="small" style={{ minHeight: 40 }}><b>Cần thêm:</b> {c.need}</div>
          </Card>
        ))}
      </div>
      <p className="faint small">Cột "Đã có" lấy từ sơ đồ của team Data, chưa kiểm chứng bằng mã nguồn.</p>
    </>
  )
}

/* ---------- Promotion ---------- */
type Sync = { head: 'ok' | 'none'; vals: 'ok' | 'bad' | 'wait' | 'none'; at: string }
const syncOf = (s: { runs: { kind: string; at: string; outs: { n: string; s: string }[] }[]; id: number }): Sync => {
  const first = [...s.runs].reverse().find((r) => r.kind === 'Tạo'); const o = first?.outs.find((x) => x.n.startsWith('PMC'))
  return { head: s.id % 17 === 0 ? 'none' : 'ok', vals: !first ? 'none' : !first.outs.length ? 'wait' : o ? (o.s === 'ok' ? 'ok' : 'bad') : 'none', at: s.runs[0].at }
}
export function Promotion() {
  const { message } = App.useApp(); const segs = useApp((s) => s.segs)
  const [q, setQ] = useState(''); const [f, setF] = useState('all')
  const rows = useMemo(() => segs.map((s) => ({ s, y: syncOf(s) })).filter((x) => (!q || (x.s.name + ' ' + x.s.code).toLowerCase().includes(q.toLowerCase())) && (f === 'all' || (f === 'todo' && (x.y.head === 'none' || x.y.vals !== 'ok')))), [segs, q, f])
  const todo = segs.filter((s) => { const y = syncOf(s); return y.head === 'none' || y.vals !== 'ok' }).length
  return (
    <>
      <PageHead title="Promotion" meta={<span>Đồng bộ segment sang PMC. Việc gán segment vào CTKM làm trong PMC<Prop /></span>} />
      <PlanCard phase="Thí điểm" goals={['Tạo mã segment bên PMC và nạp giá trị khách hàng sang PMC', 'Cho người làm CTKM biết mã nào đã sẵn sàng để gán trong PMC']} notNow={['Tự gán segment vào CTKM từ công cụ này', 'Tự tạo CTKM trên PMC', 'Tính ngân sách khuyến mãi']} exit={['Chạy thử 1 CTKM thật với segment đồng bộ từ đây', 'Số điểm bán trong PMC khớp với segment', 'Biết PMC có cho hệ thống ngoài tạo mã và đọc lại CTKM đang dùng hay không']} decisions={['Ai tạo mã segment trên PMC: người dùng bằng tay hay hệ thống tự gọi PMC?', 'PMC có cung cấp cách đọc CTKM đang dùng một segment không?']} />
      <Stats items={[
        { label: 'Segment', value: segs.length, hint: 'Có mã để đưa vào PMC' },
        { label: <Status tone="ok">Đã đồng bộ giá trị</Status>, value: segs.length - todo, hint: 'Sẵn sàng để gán trong PMC' },
        { label: <Status tone="warn">Cần xử lý</Status>, value: todo, hint: 'Chưa tạo mã, chưa nạp hoặc lỗi' },
        { label: 'CTKM đang dùng', value: 'Chưa biết', hint: 'PMC chưa cho đọc' },
      ]} />
      <Card title="Cách dùng" style={{ marginBottom: 16 }}>
        <div className="eq c3" style={{ marginBottom: 0 }}>
          <div><b>1. Có mã segment trên PMC</b><p className="muted small" style={{ margin: '4px 0 0' }}>PMC lưu segment theo mã, không cho trùng. Mã được tạo bằng thao tác tạo segment của PMC.</p></div>
          <div><b>2. Nạp giá trị khách hàng</b><p className="muted small" style={{ margin: '4px 0 0' }}>Hệ thống gửi danh sách khách hàng và phần thay đổi sang PMC theo mã đó, chia thành nhiều tin.</p></div>
          <div><b>3. Gán vào CTKM trong PMC</b><p className="muted small" style={{ margin: '4px 0 0' }}>Người làm CTKM vào PMC, mở chương trình, chọn mã segment. Công cụ này không gán thay.</p></div>
        </div>
      </Card>
      <Flex gap={12} style={{ marginBottom: 12 }} wrap>
        <Input.Search allowClear placeholder="Tìm theo mã hoặc tên" style={{ width: 300 }} onChange={(e) => setQ(e.target.value)} />
        <Segmented value={f} onChange={(v) => setF(v as string)} options={[{ value: 'all', label: `Tất cả (${segs.length})` }, { value: 'todo', label: `Cần xử lý (${todo})` }]} />
      </Flex>
      <Table size="middle" rowKey={(r) => r.s.id} dataSource={rows} virtual tableLayout="fixed" pagination={PAGER(50, [25, 50, 100])} scroll={{ y: 520, x: 1000 }} columns={[
        { title: 'Mã để nhập vào PMC', width: 190, render: (_, r) => <Flex gap={8} align="center"><span className="mono">{r.s.code}</span><Button size="small" type="link" onClick={() => { navigator.clipboard?.writeText(r.s.code); message.success('Đã sao chép mã') }}>Sao chép</Button></Flex> },
        { title: 'Tên', width: 250, render: (_, r) => <Clip style={{ fontWeight: 500 }}>{r.s.name}</Clip> },
        { title: 'Mã trên PMC', width: 140, render: (_, r) => r.y.head === 'ok' ? <Status tone="ok">Đã có</Status> : <Status tone="warn">Chưa tạo</Status> },
        { title: 'Giá trị khách hàng', width: 170, render: (_, r) => r.y.vals === 'ok' ? <Status tone="ok">Đã đồng bộ</Status> : r.y.vals === 'bad' ? <Status tone="bad">Lỗi gửi</Status> : r.y.vals === 'wait' ? <Status tone="wait">Chờ đối soát</Status> : <Status tone="off">Chưa gửi</Status> },
        { title: 'Số giá trị', width: 120, align: 'right', render: (_, r) => <span className="num">{nf(r.s.keys)}</span> },
        { title: 'Đồng bộ lần cuối', width: 160, render: (_, r) => <span className="muted">{r.y.at}</span> },
      ]} />
      <p className="faint small" style={{ marginTop: 8 }}>Trạng thái mã trên PMC là dữ liệu minh họa. Chưa xác nhận hệ thống này có được tự tạo mã trên PMC hay chỉ được gửi giá trị.</p>
    </>
  )
}

/* ---------- Notification & Personalization ---------- */
export function Notification() {
  const { message } = App.useApp(); const segs = useApp((s) => s.segs)
  const [seg, setSeg] = useState(segs[0]?.name); const [ch, setCh] = useState('Thông báo trên app SFA')
  const [title, setTitle] = useState('Bộ Delight đang có chương trình'); const [body, setBody] = useState('Chào {{ outlet_name }}, tháng này {{ outlet_name }} chưa nhập bộ {{ sku_set }}. Đặt ngay để nhận quà tặng.')
  const sample = { outlet_name: 'Kem Cô Lan', sku_set: 'Delight 12 SKU' }
  const render = (t: string) => t.replace(/\{\{ (\w+) \}\}/g, (_a, n) => (sample as any)[n] ?? `{{ ${n} }}`)
  const unknown = [...body.matchAll(/\{\{ (\w+) \}\}/g)].map((m) => m[1]).filter((n) => !(n in sample))
  const s = segs.find((x) => x.name === seg)
  const per: Record<string, number> = { 'Thông báo trên app SFA': 0.02, SMS: 0.1, 'Zalo OA': 0.06 }
  const cost = s ? Math.round(s.keys * (per[ch] ?? 0) * 1000) : 0
  return (
    <>
      <PageHead title="Notification & Personalization" meta={<span>Gửi nội dung khác nhau cho từng phân khúc<Prop /></span>} actions={<Button type="primary" onClick={() => message.success('Đã lưu chiến dịch nháp')}>Lưu chiến dịch</Button>} />
      <PlanCard phase="Thử nghiệm" goals={['Soạn một nội dung, ghép tên điểm bán và bộ SKU theo từng người nhận', 'Gửi qua 1 kênh thử (thông báo trên app SFA)']} notNow={['Gửi SMS hàng loạt', 'Đo tỷ lệ mở tin']} exit={['Chọn kênh gửi thật và API của kênh', 'Có quy tắc tần suất, không gửi trùng một điểm bán', 'Có danh sách từ chối nhận tin']} decisions={['Kênh thử đầu tiên: app SFA, SMS hay Zalo OA?', 'Ai được phép bấm gửi?']} />
      <div className="eq c32">
        <Card title="Chiến dịch">
          <Form layout="vertical">
            <div className="eq c2" style={{ marginBottom: 0 }}>
              <Form.Item label="Segment người nhận"><Select showSearch value={seg} onChange={setSeg} options={segs.map((x) => ({ value: x.name, search: `${x.code} ${x.name}`, label: `${x.code} · ${x.name}` }))} optionFilterProp="search" popupMatchSelectWidth={false} /></Form.Item>
              <Form.Item label="Kênh"><Select value={ch} onChange={setCh} options={['Thông báo trên app SFA', 'SMS', 'Zalo OA'].map((v) => ({ value: v }))} /></Form.Item>
            </div>
            <Form.Item label="Tiêu đề"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Form.Item>
            <Form.Item label="Nội dung" validateStatus={unknown.length ? 'error' : undefined} help={unknown.length ? `Biến không tồn tại: ${unknown.join(', ')}` : 'Biến dùng được: {{ outlet_name }}, {{ sku_set }}'}><Input.TextArea rows={4} value={body} onChange={(e) => setBody(e.target.value)} /></Form.Item>
            <Flex gap={24} wrap style={{ marginTop: 12 }}>
              <Flex gap={8} align="center"><Switch defaultChecked /> Không gửi quá 1 tin mỗi điểm bán mỗi tuần</Flex>
              <Flex gap={8} align="center"><Switch defaultChecked /> Bỏ qua điểm bán "Cần xác minh"</Flex>
            </Flex>
          </Form>
        </Card>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card title="Xem trước cho 1 điểm bán">
            <div style={{ background: '#F5F7FD', borderRadius: 12, padding: 14 }}>
              <div style={{ background: '#fff', borderRadius: 10, padding: 12, boxShadow: '0 1px 2px rgba(2,19,176,.08)' }}>
                <div className="faint small">{ch} · SFA GT</div>
                <div style={{ fontWeight: 700, margin: '4px 0' }}>{render(title)}</div>
                <div>{render(body)}</div>
              </div>
            </div>
          </Card>
          <Card title="Phạm vi gửi" style={{ flex: 1 }}>
            <Stats items={[{ label: 'Điểm bán nhận tin', value: s ? s.keys - Math.round(s.keys * 0.0523) : 0, hint: 'Đã bỏ qua nhóm cần xác minh' }, { label: 'Chi phí dự kiến (đ)', value: nf(cost), hint: ch }]} />
          </Card>
        </div>
      </div>
      <Note />
    </>
  )
}

/* ---------- Recommendation ---------- */
export function Recommendation() {
  const segs = useApp((s) => s.segs); const [seg, setSeg] = useState(segs[0]?.name)
  const skus = [{ name: 'Kem hộp Delight Vani 450g', value: 86400 }, { name: 'Kem ly Delight Socola', value: 74100 }, { name: 'Kem que Delight Dâu', value: 63300 }, { name: 'Kem hộp Delight Matcha', value: 41200 }]
  const rows = [{ k: 'MY-0012001', n: 'Kem Cô Lan', a: 'Mời nhập bộ Delight 12 SKU', c: 'Cao' }, { k: 'MY-0034002', n: 'Kem Hồng Nhung', a: 'Mời nhập Delight Vani 450g', c: 'Cao' }, { k: 'MY-0143003', n: 'Kem Phước Thịnh', a: 'Kiểm tra tồn kho trước khi mời', c: 'Trung bình' }, { k: 'MY-0230004', n: 'Kem Thanh Hà', a: 'Giới thiệu Delight Matcha', c: 'Thấp' }]
  return (
    <>
      <PageHead title="Recommendation" meta={<span>Gợi ý sản phẩm, chương trình và hành động bán hàng theo phân khúc<Prop /></span>} />
      <PlanCard phase="Thử nghiệm" goals={['Gợi ý 3 SKU nên chào bán cho mỗi segment', 'Gợi ý hành động cho nhân viên bán hàng, kèm lý do']} notNow={['Mô hình học máy riêng cho từng điểm bán', 'Tự đặt hàng thay điểm bán']} exit={['Chốt nguồn dữ liệu hành vi mua', 'So sánh gợi ý với kết quả bán thật trên 1 nhóm đối chứng', 'Mọi gợi ý đều có lý do đọc được']} decisions={['Gợi ý hiện cho ai: nhân viên bán hàng hay quản lý vùng?', 'Dùng luật đơn giản trước hay chờ mô hình?']} />
      <Flex gap={12} align="center" style={{ marginBottom: 16 }}><span className="muted">Segment</span><Select showSearch style={{ width: 380 }} value={seg} onChange={setSeg} optionFilterProp="search" popupMatchSelectWidth={false} options={segs.map((s) => ({ value: s.name, search: `${s.code} ${s.name}`, label: `${s.code} · ${s.name}` }))} /></Flex>
      <div className="eq c2">
        <Card title="SKU nên chào bán (số điểm bán phù hợp)"><BarList items={skus} /></Card>
        <Card title="Hành động cho nhân viên bán hàng">
          <Table size="small" rowKey="k" pagination={false} dataSource={rows} columns={[{ title: 'Điểm bán', render: (_, r) => <><b style={{ fontWeight: 500 }}>{r.n}</b><div className="faint small">{r.k}</div></> }, { title: 'Hành động', dataIndex: 'a' }, { title: 'Độ tin cậy', render: (_, r) => <Status tone={r.c === 'Cao' ? 'ok' : r.c === 'Thấp' ? 'off' : 'wait'}>{r.c}</Status> }]} />
          <Alert style={{ marginTop: 12 }} type="info" showIcon title="Điểm bán cần xác minh không được đưa vào gợi ý." />
        </Card>
      </div>
      <Note />
    </>
  )
}

/* ---------- Customer Analytics ---------- */
const DAYS = 365
const TODAY = dayjs('2026-12-17')
const overlapPct = (a: string, b: string) => { let h = 0; for (const ch of a + b) h = (Math.imul(31, h) + ch.charCodeAt(0)) | 0; return 2 + (Math.abs(h) % 260) / 10 }
const PRESETS = [
  { label: '7 ngày', value: [TODAY.subtract(6, 'day'), TODAY] as [Dayjs, Dayjs] }, { label: '30 ngày', value: [TODAY.subtract(29, 'day'), TODAY] as [Dayjs, Dayjs] },
  { label: '90 ngày', value: [TODAY.subtract(89, 'day'), TODAY] as [Dayjs, Dayjs] }, { label: 'Tháng này', value: [TODAY.startOf('month'), TODAY] as [Dayjs, Dayjs] },
  { label: 'Tháng trước', value: [TODAY.subtract(1, 'month').startOf('month'), TODAY.subtract(1, 'month').endOf('month')] as [Dayjs, Dayjs] }, { label: '365 ngày', value: [TODAY.subtract(364, 'day'), TODAY] as [Dayjs, Dayjs] },
]
export function Analytics() {
  const nav = useNavigate()
  const segs = useApp((s) => s.segs); const [range, setRange] = useState<[Dayjs, Dayjs]>(PRESETS[2].value)
  const top = useMemo(() => [...segs].sort((a, b) => b.keys - a.keys), [segs])
  const [sel, setSel] = useState<string[]>(() => top.slice(0, MAX_SERIES).map((x) => x.code)); const [hidden, setHidden] = useState<string[]>([])
  const [pa, setPa] = useState(top[0].code); const [pb, setPb] = useState(top[1].code)
  const names = useMemo(() => Object.fromEntries(segs.map((x) => [x.code, x.name])), [segs])
  const all = useMemo(() => segs.map((x) => ({ key: x.code, label: x.code, sub: x.name })), [segs])
  const at = (x: { keys: number }, i: number, d: number) => Math.round(x.keys * (0.7 + 0.3 * (d / DAYS) + Math.sin(d / (20 + (i % 5) * 7)) * 0.025))
  const d0 = DAYS - 1 - TODAY.diff(range[0], 'day'), d1 = DAYS - 1 - TODAY.diff(range[1], 'day'); const n = Math.max(1, d1 - d0 + 1)
  const label = (d: number) => TODAY.subtract(DAYS - 1 - d, 'day').format(n > 120 ? 'MM/YY' : 'DD/MM')
  const idx = (c: string) => segs.findIndex((x) => x.code === c)
  const total = useMemo(() => downsample(Array.from({ length: n }, (_, j) => { const d = d0 + j; return { d: label(d), total: segs.reduce((a, x, i) => a + at(x, i, d), 0) } }), 60, ['total']), [segs, d0, n]) // eslint-disable-line
  const lines = useMemo(() => downsample(Array.from({ length: n }, (_, j) => { const d = d0 + j; const r: Record<string, number | string> = { d: label(d) }; sel.forEach((c) => { const i = idx(c); r[c] = at(segs[i], i, d) }); return r }), 60, sel), [segs, sel, d0, n]) // eslint-disable-line
  const ab = useMemo(() => downsample(Array.from({ length: n }, (_, j) => { const d = d0 + j; return { d: label(d), [pa]: at(segs[idx(pa)], idx(pa), d), [pb]: at(segs[idx(pb)], idx(pb), d) } as Record<string, number | string> }), 60, [pa, pb]), [segs, pa, pb, d0, n]) // eslint-disable-line
  const A = segs[idx(pa)], B = segs[idx(pb)]
  const both = pa === pb ? A.keys : Math.round((overlapPct(pa, pb) / 100) * Math.min(A.keys, B.keys)); const onlyA = A.keys - both; const onlyB = pa === pb ? 0 : B.keys - both; const union = onlyA + both + onlyB
  const eff = sel.map((c) => { const h = overlapPct(c, 'eff'); return { code: c, ctrl: Math.round(h / 3 * 10) / 10, seg: Math.round(h * 0.7 * 10) / 10 } })
  const hist = useMemo(() => {
    const r = rng(11); const m = 300_000; const v = new Float64Array(m)
    for (let i = 0; i < m; i++) { const u = r() + r() + r() + r() - 2; v[i] = Math.exp(5.9 + 0.55 * u * 1.7) }
    return bin().domain([0, 1_200]).thresholds(40)(v as unknown as number[]).map((x) => ({ x: Math.round(x.x0 ?? 0), n: x.length }))
  }, [])
  const tree = useMemo(() => ['MY', 'MB', 'MN', 'MT'].flatMap((r, i) => ['Kem Shop', 'Tạp hóa', 'Siêu thị mini'].map((t, j) => ({ name: `${r} · ${t}`, size: Math.round(UNIVERSE * [0.35, 0.22, 0.22, 0.21][i] * [0.3, 0.5, 0.2][j]) }))), [])
  const pairs = useMemo(() => { const t = top.slice(0, 12); const out: { a: typeof t[0]; b: typeof t[0]; p: number }[] = []; for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) out.push({ a: t[i], b: t[j], p: overlapPct(t[i].code, t[j].code) }); return out.sort((x, y) => y.p - x.p).slice(0, 8) }, [top])
  const visible = sel.filter((c) => !hidden.includes(c))
  const segOpts = segs.map((x) => ({ value: x.code, search: `${x.code} ${x.name}`, label: <span><span className="mono">{x.code}</span><span className="faint small"> · {x.name}</span></span> }))
  return (
    <>
      <PageHead title="Customer Analytics" meta={<span>Phân tích hành vi, tiềm năng và hiệu quả khai thác từng nhóm khách hàng<Prop /></span>}
        actions={<DatePicker.RangePicker allowClear={false} value={range} presets={PRESETS} format="DD/MM/YYYY" placeholder={['Từ ngày', 'Đến ngày']} disabledDate={(d) => d.isAfter(TODAY) || d.isBefore(TODAY.subtract(DAYS - 1, 'day'))} onChange={(v) => v?.[0] && v?.[1] && setRange([v[0], v[1]])} />} />
      <PlanCard phase="Thử nghiệm" goals={['Theo dõi số key từng segment theo thời gian', 'So sánh hai tệp khách hàng và so sánh nhóm áp dụng với nhóm đối chứng']} notNow={['Dự báo doanh số', 'Phân tích theo từng đơn hàng']} exit={['Chốt định nghĩa "hiệu quả" với marketing', 'Có nhóm đối chứng cho mỗi CTKM đo', 'Số liệu khớp báo cáo hiện có']} decisions={['"Hiệu quả" đo bằng doanh số, số lần mua hay số điểm bán mới?', 'Ai được xem số liệu theo từng điểm bán?']} />
      <Stats items={[
        { label: 'Điểm bán toàn quốc', value: UNIVERSE, hint: 'Trong phạm vi dữ liệu' },
        { label: 'Thuộc ít nhất 1 segment', value: 1_654_000, hint: '67,2% tổng' },
        { label: 'Tăng doanh số so với đối chứng', value: '+9,8%', hint: 'Trung bình các segment có đối chứng' },
        { label: 'Khoảng ngày đang xem', value: `${n} ngày`, hint: `${range[0].format('DD/MM')} đến ${range[1].format('DD/MM/YYYY')}` },
      ]} />
      <Card title={<div><div style={{ fontSize: 15 }}>So sánh hai tệp</div><div className="faint small" style={{ fontWeight: 400 }}>Chọn hai tệp khách hàng và khoảng ngày ở góc trên để xem phần chung và phần riêng.</div></div>} styles={{ header: { minHeight: 56 } }} style={{ marginBottom: 16 }}>
        <Flex gap={12} wrap align="center" style={{ marginBottom: 14 }}>
          <Flex gap={8} align="center"><i style={{ width: 10, height: 10, borderRadius: 2, background: CHART_COLORS[0] }} /><span className="muted">Tệp A</span><Select showSearch optionFilterProp="search" popupMatchSelectWidth={false} style={{ width: 300 }} value={pa} onChange={setPa} options={segOpts} /></Flex>
          <Button onClick={() => { setPa(pb); setPb(pa) }}>Đổi chỗ</Button>
          <Flex gap={8} align="center"><i style={{ width: 10, height: 10, borderRadius: 2, background: CHART_COLORS[2] }} /><span className="muted">Tệp B</span><Select showSearch optionFilterProp="search" popupMatchSelectWidth={false} style={{ width: 300 }} value={pb} onChange={setPb} options={segOpts} /></Flex>
        </Flex>
        <Stats items={[
          { label: <span>Chỉ ở tệp A</span>, value: onlyA, hint: `${((onlyA / Math.max(1, union)) * 100).toFixed(1).replace('.', ',')}% hợp của hai tệp` },
          { label: <span>Có ở cả hai</span>, value: both, hint: `${((both / Math.max(1, union)) * 100).toFixed(1).replace('.', ',')}% hợp của hai tệp` },
          { label: <span>Chỉ ở tệp B</span>, value: onlyB, hint: `${((onlyB / Math.max(1, union)) * 100).toFixed(1).replace('.', ',')}% hợp của hai tệp` },
          { label: <span>Độ trùng (Jaccard)</span>, value: `${((both / Math.max(1, union)) * 100).toFixed(1).replace('.', ',')}%`, hint: 'Chung chia hợp' },
        ]} />
        <CompositionBar parts={[{ label: 'Chỉ A', value: onlyA, color: CHART_COLORS[0] }, { label: 'Cả hai', value: both, color: '#74CAFA' }, { label: 'Chỉ B', value: onlyB, color: CHART_COLORS[2] }]} />
        <div style={{ height: 240, marginTop: 14 }}><ResponsiveContainer><LineChart data={ab} margin={{ left: 0, right: 12, top: 6 }}><CartesianGrid stroke="#DDE3F3" vertical={false} /><XAxis dataKey="d" tickLine={false} minTickGap={36} /><YAxis tickLine={false} axisLine={false} width={60} tickFormatter={(v) => tick(Number(v))} domain={['auto', 'auto']} /><Tooltip content={<SeriesTooltip names={names} />} />
          <Line type="monotone" dataKey={pa} stroke={CHART_COLORS[0]} strokeWidth={2} dot={false} isAnimationActive={false} />{pb !== pa && <Line type="monotone" dataKey={pb} stroke={CHART_COLORS[2]} strokeWidth={2} dot={false} isAnimationActive={false} />}</LineChart></ResponsiveContainer></div>
        <p className="faint small" style={{ margin: '8px 0 0' }}>Số chung là ước tính từ mô phỏng. Bản thật tính bằng giao và hiệu của hai bitmap trên ClickHouse.</p>
      </Card>
      <div className="eq c2">
        <ChartCard title="Tổng số key" desc={`Cộng ${nf(segs.length)} segment. Một khách thuộc nhiều segment được tính nhiều lần.`} height={240}>
          <ResponsiveContainer><AreaChart data={total} margin={{ left: 0, right: 12, top: 6 }}><CartesianGrid stroke="#DDE3F3" vertical={false} /><XAxis dataKey="d" tickLine={false} minTickGap={36} /><YAxis tickLine={false} axisLine={false} width={60} tickFormatter={(v) => tick(Number(v))} domain={['auto', 'auto']} /><Tooltip formatter={(v) => nf(Number(v))} /><Area type="monotone" dataKey="total" name="Tổng key" stroke={CHART_COLORS[0]} fill={CHART_COLORS[0]} fillOpacity={0.1} strokeWidth={2} isAnimationActive={false} dot={false} /></AreaChart></ResponsiveContainer>
        </ChartCard>
        <Card title={<div><div style={{ fontSize: 15 }}>Top 10 segment theo số key</div><div className="faint small" style={{ fontWeight: 400 }}>Bấm để mở segment</div></div>} styles={{ header: { minHeight: 56 } }}>
          <div style={{ height: 240, overflowY: 'auto' }}><BarList items={top.slice(0, 10).map((x) => ({ name: `${x.code} · ${x.name}`, value: x.keys }))} onItemClick={(i) => nav(`/segment/${top[i].code}`)} /></div>
        </Card>
      </div>
      <Card title={<div><div style={{ fontSize: 15 }}>Xu hướng của các tệp được chọn</div><div className="faint small" style={{ fontWeight: 400 }}>Chọn tối đa {MAX_SERIES} segment trong {nf(segs.length)}. Bấm chip để ẩn hoặc hiện đường.</div></div>} styles={{ header: { minHeight: 56 } }} style={{ marginBottom: 16 }}>
        <SeriesPicker all={all} value={sel} onChange={setSel} hidden={hidden} onHidden={setHidden} />
        <div style={{ height: 260 }}><ResponsiveContainer><LineChart data={lines} margin={{ left: 0, right: 12, top: 6 }}><CartesianGrid stroke="#DDE3F3" vertical={false} /><XAxis dataKey="d" tickLine={false} minTickGap={36} /><YAxis tickLine={false} axisLine={false} width={60} tickFormatter={(v) => tick(Number(v))} domain={['auto', 'auto']} /><Tooltip content={<SeriesTooltip names={names} />} />
          {sel.map((c, i) => <Line key={c} type="monotone" dataKey={c} stroke={CHART_COLORS[i % MAX_SERIES]} strokeWidth={2} dot={false} hide={!visible.includes(c)} isAnimationActive={false} />)}</LineChart></ResponsiveContainer></div>
      </Card>
      <div className="eq c2">
        <ChartCard title="Tăng doanh số (%)" desc="Nhóm áp dụng so với nhóm đối chứng, các segment đang chọn" height={240}>
          <ResponsiveContainer><BarChart data={eff} margin={{ left: 0, right: 8, top: 6 }}><CartesianGrid stroke="#DDE3F3" vertical={false} /><XAxis dataKey="code" tickLine={false} tickFormatter={(v) => String(v).slice(-6)} /><YAxis tickLine={false} axisLine={false} width={32} /><Tooltip content={<SeriesTooltip names={names} />} /><Legend />
            <Bar dataKey="ctrl" name="Đối chứng" fill="#C3CDE8" radius={[4, 4, 0, 0]} isAnimationActive={false} /><Bar dataKey="seg" name="Áp dụng" fill={CHART_COLORS[0]} radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer>
        </ChartCard>
        <Card title={<div><div style={{ fontSize: 15 }}>Cặp segment trùng nhiều nhất</div><div className="faint small" style={{ fontWeight: 400 }}>Trong 12 segment lớn nhất. Trùng cao nghĩa là hai chương trình nhắm cùng nhóm.</div></div>} styles={{ header: { minHeight: 56 } }}>
          <div style={{ height: 240, overflowY: 'auto' }}>
            <Table size="small" rowKey={(r) => r.a.code + r.b.code} pagination={false} dataSource={pairs} showHeader={false} columns={[
              { render: (_, r) => <div><span className="mono">{r.a.code.slice(-6)}</span> và <span className="mono">{r.b.code.slice(-6)}</span><div className="faint small" style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={`${r.a.name} / ${r.b.name}`}>{r.a.name} / {r.b.name}</div></div> },
              { width: 150, render: (_, r) => <div className="num" style={{ textAlign: 'right' }}><b>{r.p.toFixed(1).replace('.', ',')}%</b><div style={{ height: 4, background: '#DDE3F3', borderRadius: 2, marginTop: 4 }}><div style={{ width: `${Math.min(100, r.p * 2.5)}%`, height: 4, background: r.p > 20 ? '#F17641' : CHART_COLORS[0], borderRadius: 2 }} /></div></div> },
            ]} />
          </div>
        </Card>
      </div>
      <div className="eq c2">
        <ChartCard title="Giá trị đơn trung bình" desc="300.000 điểm bán, nghìn đồng, gom nhóm trên trình duyệt" height={240}>
          <ResponsiveContainer><BarChart data={hist} margin={{ left: 0, right: 8, top: 6 }} barCategoryGap={1}><CartesianGrid stroke="#DDE3F3" vertical={false} /><XAxis dataKey="x" tickLine={false} interval={4} /><YAxis tickLine={false} axisLine={false} width={44} tickFormatter={(v) => tick(Number(v))} /><Tooltip formatter={(v) => nf(Number(v))} labelFormatter={(l) => `Từ ${l} nghìn đồng`} /><Bar dataKey="n" name="Số điểm bán" fill={CHART_COLORS[1]} isAnimationActive={false} /></BarChart></ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Cơ cấu điểm bán" desc="Theo miền và loại hình khách hàng" height={240}>
          <ResponsiveContainer><Treemap data={tree} dataKey="size" stroke="#fff" isAnimationActive={false} aspectRatio={2} content={<TreeCell />} /></ResponsiveContainer>
        </ChartCard>
      </div>
      <Note />
    </>
  )
}
function TreeCell(p: any) {
  const { x, y, width, height, name, size, index } = p
  if (width < 4 || height < 4) return null
  const fills = ['#0213B0', '#4798F8', '#74CAFA', '#8F44AA']; const fill = fills[Math.floor((index ?? 0) / 3) % 4]
  const label = String(name); const fits = width > label.length * 6.3 + 14 && height > 24; const two = fits && height > 44
  return <g><rect x={x} y={y} width={width} height={height} fill={fill} stroke="#fff" strokeWidth={2} rx={3}><title>{`${name} · ${nfc(size)}`}</title></rect>{fits && <text stroke="none" x={x + 8} y={y + 18} fontSize={11.5} fill={fill === '#74CAFA' ? '#14183A' : '#fff'}>{label}</text>}{two && <text stroke="none" x={x + 8} y={y + 34} fontSize={11} fill={fill === '#74CAFA' ? '#14183A' : '#fff'} opacity={0.85}>{nfc(size)}</text>}</g>
}

/* ---------- Multi-channel ---------- */
export function MultiChannel() {
  const { message } = App.useApp(); const segs = useApp((s) => s.segs)
  const chs = [{ k: 'gt', n: 'GT (SFA)' }, { k: 'mt', n: 'MT' }, { k: 'b2c', n: 'B2C' }, { k: 'd2c', n: 'D2C' }, { k: 'loy', n: 'Loyalty' }, { k: 'crm', n: 'CRM' }]
  const init = useMemo(() => { const r = rng(5); const m: Record<string, Record<string, boolean>> = {}; segs.forEach((s) => { m[s.name] = { gt: true, mt: r() < 0.2, d2c: r() < 0.1, loy: r() < 0.3, crm: r() < 0.25 } }); return m }, [segs])
  const [m, setM] = useState(init)
  const [q, setQ] = useState('')
  const keys = [{ ch: 'GT (SFA)', key: 'customer_code', note: 'Có thêm original_customer_code khi đổi mã', st: 'ok' as Tone, tx: 'Chuẩn' }, { ch: 'MT', key: 'customer_code', note: 'Khớp với GT', st: 'ok' as Tone, tx: 'Khớp' }, { ch: 'B2C', key: 'user_id', note: 'Cần bảng đối chiếu với customer_code', st: 'warn' as Tone, tx: 'Chưa có đối chiếu' }, { ch: 'Loyalty', key: 'member_id', note: 'Đã có bảng đối chiếu', st: 'ok' as Tone, tx: 'Khớp' }]
  const toggle = (s: string, k: string, v: boolean) => { setM({ ...m, [s]: { ...m[s], [k]: v } }); message.info(v ? 'Đã bật kênh. Danh sách key gửi ở lần chạy sau.' : 'Đã tắt kênh') }
  const rows = segs.filter((s) => !q || (s.name + ' ' + s.code).toLowerCase().includes(q.toLowerCase()))
  const count = (k: string) => segs.filter((s) => m[s.name]?.[k]).length
  return (
    <>
      <PageHead title="Multi-channel" meta={<span>Dùng chung quy tắc phân khúc và dữ liệu cho nhiều kênh kinh doanh<Prop /></span>} />
      <PlanCard phase="Thử nghiệm" goals={['Một rule dùng cho nhiều kênh, kết quả khớp nhau', 'Thấy segment nào đang chạy ở kênh nào']} notNow={['Gộp dữ liệu khách hàng của các kênh', 'Chia sẻ rule giữa hai namespace khác loại key']} exit={['Chốt bảng đối chiếu key giữa các kênh', 'Mỗi segment dùng chung có chủ sở hữu', 'Đổi rule có cảnh báo tới kênh đang dùng']} decisions={['Kênh nào làm tiếp sau GT?', 'Ai chịu trách nhiệm khi một rule dùng chung bị đổi?']} />
      <Stats items={chs.slice(0, 4).map((c) => ({ label: c.n, value: count(c.k), hint: 'segment đang bật' }))} />
      <Card title="Segment theo kênh" style={{ marginBottom: 16 }} extra={<Input.Search allowClear placeholder="Tìm segment" style={{ width: 240 }} onChange={(e) => setQ(e.target.value)} />}>
        <Table size="small" pagination={PAGER(50, [25, 50, 100])} tableLayout="fixed" rowKey="name" dataSource={rows} virtual scroll={{ x: 885, y: 420 }} columns={[
          { title: 'Mã', dataIndex: 'code', width: 125, fixed: 'left', render: (v) => <span className="mono">{v}</span> },
          { title: 'Segment', dataIndex: 'name', width: 220, render: (v) => <Clip style={{ fontWeight: 500 }}>{v}</Clip> },
          ...chs.map((c) => ({ title: c.n, width: 90, align: 'center' as const, render: (_: unknown, r: (typeof segs)[number]) => <Switch size="small" checked={!!m[r.name]?.[c.k]} onChange={(v) => toggle(r.name, c.k, v)} disabled={c.k === 'b2c' || r.status === 'off'} /> })),
        ]} />
        <p className="faint small" style={{ margin: '8px 0 0' }}>{nf(rows.length)} segment. Kênh B2C chưa bật được vì chưa có bảng đối chiếu key.</p>
      </Card>
      <Card title="Loại key theo kênh">
        <Table size="small" pagination={false} rowKey="ch" dataSource={keys} columns={[{ title: 'Kênh', dataIndex: 'ch' }, { title: 'Loại key', dataIndex: 'key', render: (v) => <span className="role KEY">{v}</span> }, { title: 'Ghi chú', dataIndex: 'note' }, { title: 'Đối chiếu với customer_code', render: (_, r) => <Status tone={r.st}>{r.tx}</Status> }]} />
      </Card>
      <Note />
    </>
  )
}
