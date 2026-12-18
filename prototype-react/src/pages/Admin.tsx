import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Alert, App, Button, Card, Checkbox, Drawer, Flex, Form, Input, InputNumber, Select, Steps, Table, Tabs } from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import { useApp } from '../store'
import { SRC, VARS, renderTpl, validateTpl } from '../data'
import type { Output } from '../data'
import { PageHead, Status } from '../components/ui'
import { MapFlow } from '../components/Flows'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/* ---------- Thiết lập nền tảng ---------- */
export function Setup() {
  const nav = useNavigate()
  const { ns, conns, outs, pages, users } = useApp()
  const rows = [
    ['/admin/namespaces', 'Tạo namespace', 'Mỗi namespace có danh sách loại key. Mã viết hoa, không đổi sau khi tạo.', `${ns.length} namespace`],
    ['/admin/connections', 'Tạo kết nối ClickHouse', 'Kiểm tra bảng key mapping, tạo 3 bảng segment nếu chưa có, rồi đồng bộ key vào namespace.', `${conns.filter((c) => c.type === 'CLICKHOUSE').length} kết nối`],
    ['/admin/connections', 'Tạo kết nối Kafka', 'Kiểm tra kết nối ngay khi lưu.', `${conns.filter((c) => c.type === 'KAFKA').length} kết nối`],
    ['/admin/sources', 'Đăng ký nguồn dữ liệu', 'Bảng do team Data dựng. Khai báo cột KEY, DIMENSION, MEASURE.', `${Object.keys(SRC).length} nguồn`],
    ['/admin/outputs', 'Tạo output', 'Mỗi nơi nhận một topic Kafka, có kiểu khóa tin nhắn và template.', `${outs.length} output`],
    ['/admin/pages', 'Tạo page và kích hoạt', 'Page mới ở trạng thái nháp. Gắn nguồn, người dùng, output, rồi kích hoạt.', `${pages.filter((p) => p.status === 'ACTIVE').length} page hoạt động`],
    ['/admin/users', 'Cấp quyền người dùng', 'Chỉ người được thêm vào page mới tạo segment trên page đó.', `${users.length} người dùng`],
  ]
  return (
    <>
      <PageHead title="Thiết lập nền tảng" meta={<span>Làm bước 1 đến 7 một lần cho mỗi team. Sau đó người dùng tạo segment ở bước 8.</span>} />
      <Card title="Sơ đồ phụ thuộc" style={{ marginBottom: 16 }}>
        <MapFlow height={400}
          nodes={[
            { id: 'ns', x: 0, y: 0, data: { title: 'Namespace', sub: 'Loại key của khách hàng' } },
            { id: 'ch', x: 0, y: 130, data: { title: 'Kết nối ClickHouse', sub: 'Bảng key mapping, 3 bảng segment' } },
            { id: 'kf', x: 0, y: 260, data: { title: 'Kết nối Kafka', sub: 'Broker, kiểm tra khi lưu' } },
            { id: 'src', x: 290, y: 130, data: { title: 'Nguồn dữ liệu', sub: 'KEY, DIMENSION, MEASURE' } },
            { id: 'out', x: 290, y: 260, data: { title: 'Output', sub: 'Topic, khóa tin nhắn, template' } },
            { id: 'us', x: 290, y: 0, data: { title: 'Người dùng', sub: 'Quyền theo page' } },
            { id: 'pg', x: 580, y: 130, data: { title: 'Page', sub: 'Không gian làm việc của team', tone: 'ok' } },
            { id: 'sg', x: 850, y: 130, data: { title: 'Tạo segment', sub: 'Người dùng, lặp lại cho mỗi segment', tone: 'in' } },
          ]}
          edges={[{ a: 'ns', b: 'ch', label: 'đồng bộ key', v: true }, { a: 'ch', b: 'src' }, { a: 'kf', b: 'out' }, { a: 'src', b: 'pg' }, { a: 'out', b: 'pg' }, { a: 'ns', b: 'pg', dashed: true }, { a: 'us', b: 'pg', label: 'phân quyền' }, { a: 'pg', b: 'sg' }]} />
      </Card>
      <Card title="Các bước">
        <Steps orientation="vertical" current={7} items={[...rows.map((r, i) => ({ title: <Flex gap={12} align="center"><b style={{ fontWeight: 500 }}>{r[1]}</b><span className="faint small">{r[3]}</span><Button size="small" onClick={() => nav(r[0])}>Mở</Button></Flex>, content: r[2], status: 'finish' as const })),
          { title: <Flex gap={12} align="center"><b style={{ fontWeight: 500 }}>Người dùng tạo segment</b><Button size="small" type="primary" onClick={() => nav('/new')}>Tạo segment</Button></Flex>, content: 'Chọn page, dựng điều kiện, xem trước, tạo. Hệ thống build rồi gửi output.', status: 'process' as const }]} />
      </Card>
    </>
  )
}

/* ---------- Namespace ---------- */
export function Namespaces() {
  const { ns, pages, addNs } = useApp(); const { message } = App.useApp()
  const [open, setOpen] = useState(false); const [code, setCode] = useState(''); const [err, setErr] = useState('')
  const save = () => {
    if (!/^[A-Z0-9_]+$/.test(code)) return setErr('Mã chỉ gồm chữ in hoa, số và _.')
    if (ns.some((n) => n.code === code)) return setErr('Mã đã tồn tại.')
    addNs(code); setOpen(false); setCode(''); setErr(''); message.success('Đã tạo namespace ' + code)
  }
  return (
    <>
      <PageHead title="Namespace" meta={<span>Nhóm loại key của một đối tượng khách hàng</span>} actions={<Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>Tạo namespace</Button>} />
      <Table rowKey="code" dataSource={ns} pagination={false} columns={[
        { title: 'Mã', dataIndex: 'code', render: (v) => <b className="mono">{v}</b> },
        { title: 'Loại key', render: (_, r) => r.keys.length ? r.keys.map((k) => <span key={k} className="role KEY" style={{ marginRight: 6 }}>{k}</span>) : <span className="faint">Chưa có (đồng bộ từ kết nối ClickHouse)</span> },
        { title: 'Trạng thái', render: () => <Status tone="ok">Hoạt động</Status> }, { title: 'Đang dùng bởi', render: (_, r) => `${pages.filter((p) => p.ns === r.code).length} page` }]} />
      <p className="faint small" style={{ marginTop: 8 }}>Namespace không xóa được khi còn page chưa ngừng hoạt động hoặc key đang được ánh xạ.</p>
      <Drawer open={open} onClose={() => setOpen(false)} title="Tạo namespace" size={420}>
        <Form layout="vertical"><Form.Item label="Mã" extra="Chữ in hoa, duy nhất, không đổi sau khi tạo. Loại key được thêm sau khi đồng bộ." validateStatus={err ? 'error' : undefined} help={err || undefined}><Input className="mono" value={code} onChange={(e) => setCode(e.target.value)} placeholder="SFA_B2C" /></Form.Item><Button type="primary" onClick={save}>Tạo</Button></Form>
      </Drawer>
    </>
  )
}

/* ---------- Kết nối ---------- */
export function Connections() {
  const { conns, addConn } = useApp(); const { message } = App.useApp()
  const [mode, setMode] = useState<'ch' | 'kf' | null>(null)
  const [f, setF] = useState({ name: 'ch-gold-2', host: 'clickhouse.data.vnm.internal', user: 'segment_app', map: 'key_mapping.customer_key_map', seg: 'segment_db', kname: 'kafka-loyalty', khost: 'kafka.data.vnm.internal:9092' })
  const [prog, setProg] = useState<{ s: number; fail?: string } | null>(null); const [busy, setBusy] = useState(false)
  const stepsCh = [['Kiểm tra bảng key mapping', 'Bảng tồn tại, đủ 5 cột bắt buộc'], ['Tạo 3 bảng segment nếu chưa có', 'segment_preview_cache, segment_key, segment_key_changes'], ['Đọc loại key từ bảng mapping', 'Gom theo namespace'], ['Đồng bộ key vào namespace', 'Thêm key mới, key không còn trong bảng mapping chuyển sang ngưng'], ['Lưu kết nối', 'Mật khẩu được mã hóa']]
  const saveCh = async () => {
    setBusy(true); setProg({ s: 0 })
    for (let i = 0; i < stepsCh.length; i++) {
      setProg({ s: i }); await wait(650)
      if (i === 0 && /missing/.test(f.map)) { setProg({ s: 0, fail: 'Lỗi 400: bảng key mapping thiếu hoặc thiếu cột bắt buộc' }); setBusy(false); return }
    }
    setProg({ s: stepsCh.length }); addConn({ name: f.name, type: 'CLICKHOUSE', host: f.host, info: `Bảng key mapping: ${f.map} · DB segment: ${f.seg}` }); setBusy(false); message.success('Đã tạo kết nối và đồng bộ key')
  }
  const saveKf = async () => { setBusy(true); await wait(800); addConn({ name: f.kname, type: 'KAFKA', host: f.khost, info: 'Đã kiểm tra kết nối khi lưu' }); setBusy(false); setMode(null); message.success('Đã lưu kết nối Kafka') }
  const close = () => { setMode(null); setProg(null) }
  return (
    <>
      <PageHead title="Kết nối" meta={<span>ClickHouse để đọc dữ liệu, Kafka để gửi output</span>} actions={<><Button type="primary" icon={<PlusOutlined />} onClick={() => setMode('ch')}>Kết nối ClickHouse</Button><Button icon={<PlusOutlined />} onClick={() => setMode('kf')}>Kết nối Kafka</Button></>} />
      <Table rowKey="name" dataSource={conns} pagination={false} columns={[
        { title: 'Tên', dataIndex: 'name', render: (v) => <b style={{ fontWeight: 500 }}>{v}</b> }, { title: 'Loại', render: (_, r) => (r.type === 'CLICKHOUSE' ? 'ClickHouse' : 'Kafka') },
        { title: 'Địa chỉ', dataIndex: 'host', render: (v) => <span className="mono">{v}</span> }, { title: 'Trạng thái', render: () => <Status tone="ok">Hoạt động</Status> },
        { title: 'Thông tin', dataIndex: 'info', render: (v) => <span className="muted small">{v}</span> },
        { title: '', render: (_, r) => r.type === 'CLICKHOUSE' && <Button size="small" icon={<ReloadOutlined />} onClick={() => message.info('Đồng bộ xong: không có key mới, không có key bị ngưng.')}>Đồng bộ key</Button> }]} />
      <p className="faint small" style={{ marginTop: 8 }}>Loại kết nối không đổi được. Không xóa được khi còn nguồn, output, page hoặc lịch đang dùng.</p>
      <Drawer open={mode === 'ch'} onClose={close} title="Kết nối ClickHouse" size={500}>
        <Form layout="vertical">
          <Form.Item label="Tên"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Form.Item>
          <Form.Item label="Địa chỉ"><Input value={f.host} onChange={(e) => setF({ ...f, host: e.target.value })} /></Form.Item>
          <Flex gap={12}><Form.Item label="Tài khoản" style={{ flex: 1 }}><Input value={f.user} onChange={(e) => setF({ ...f, user: e.target.value })} /></Form.Item><Form.Item label="Mật khẩu" style={{ flex: 1 }}><Input.Password defaultValue="password" /></Form.Item></Flex>
          <Form.Item label="Bảng key mapping (database.bảng)" extra={'Bảng đã có sẵn, cần 5 cột: tenant, namespace, key_name, origin_key, incremental_key. Thử nhập "missing" để xem lỗi.'}><Input className="mono" value={f.map} onChange={(e) => setF({ ...f, map: e.target.value })} /></Form.Item>
          <Form.Item label="Database lưu segment"><Input className="mono" value={f.seg} onChange={(e) => setF({ ...f, seg: e.target.value })} /></Form.Item>
          <Button type="primary" loading={busy} onClick={saveCh}>Tạo kết nối</Button>
        </Form>
        {prog && <Steps orientation="vertical" size="small" style={{ marginTop: 20 }} current={prog.s} status={prog.fail ? 'error' : 'process'} items={stepsCh.map((s, i) => ({ title: s[0], content: i === prog.s && prog.fail ? prog.fail : s[1] }))} />}
      </Drawer>
      <Drawer open={mode === 'kf'} onClose={close} title="Kết nối Kafka" size={420}>
        <Form layout="vertical"><Form.Item label="Tên"><Input value={f.kname} onChange={(e) => setF({ ...f, kname: e.target.value })} /></Form.Item><Form.Item label="Broker" extra="Hệ thống kiểm tra kết nối khi lưu."><Input value={f.khost} onChange={(e) => setF({ ...f, khost: e.target.value })} /></Form.Item><Button type="primary" loading={busy} onClick={saveKf}>Kiểm tra và lưu</Button></Form>
      </Drawer>
    </>
  )
}

/* ---------- Nguồn dữ liệu ---------- */
export function Sources() {
  return (
    <>
      <PageHead title="Nguồn dữ liệu" meta={<span>Mỗi nguồn là một bảng ClickHouse trên một kết nối. Cơ sở dữ liệu, bảng và kết nối không đổi sau khi tạo.</span>} />
      {Object.entries(SRC).map(([k, s]) => (
        <Card key={k} style={{ marginBottom: 16 }} title={<Flex gap={12} align="center">{s.name}<Status tone="ok">Hoạt động</Status></Flex>} extra={<span className="faint small">Kết nối ch-gold</span>}>
          <div className="mono muted" style={{ marginBottom: 10 }}>{s.db}.{s.table}</div>
          <Table size="small" rowKey="n" pagination={false} dataSource={s.fields} columns={[{ title: 'Cột', dataIndex: 'n', render: (v) => <span className="mono">{v}</span> }, { title: 'Tên hiển thị', dataIndex: 'l' }, { title: 'Vai trò', render: (_, f) => <span className={`role ${f.role}`}>{f.role}</span> }]} />
        </Card>
      ))}
      <p className="faint small">KEY nối với bảng key mapping. DIMENSION dùng để lọc. MEASURE dùng để cộng gộp rồi so sánh.</p>
    </>
  )
}

/* ---------- Output ---------- */
export function Outputs() {
  const { outs, conns, pages, upsertOut } = useApp(); const { message } = App.useApp()
  const [edit, setEdit] = useState<Output | 'new' | null>(null)
  const blank: Output = { name: '', topic: '', mode: 'Not allow', batch: 0, tpl: '{\n  "segment_name": "{{ segment_name }}",\n  "namespace": "{{ namespace }}",\n  "in_key_list": {{ in_key_list }},\n  "out_key_list": {{ out_key_list }}\n}' }
  const [f, setF] = useState<Output>(blank); const [oldName, setOldName] = useState<string | undefined>()
  const open = (o: Output | 'new') => { setEdit(o); setF(o === 'new' ? blank : o); setOldName(o === 'new' ? undefined : o.name) }
  const tplErr = validateTpl(f.tpl)
  let prev = ''; if (!tplErr) { try { prev = JSON.stringify(JSON.parse(renderTpl(f.tpl).replace(/\n/g, ' ')), null, 2) } catch { prev = '' } }
  const save = () => {
    if (!f.name.trim() || !f.topic.trim()) return message.warning('Nhập tên và topic.')
    if (!oldName && outs.some((x) => x.name === f.name.trim())) return message.error('Tên output đã tồn tại.')
    if (tplErr) return message.error('Template chưa hợp lệ.')
    upsertOut({ ...f, name: f.name.trim() }, oldName); setEdit(null); message.success('Đã lưu output')
  }
  return (
    <>
      <PageHead title="Output" meta={<span>Mỗi output gửi tin nhắn tới một topic Kafka khi segment build xong</span>} actions={<Button type="primary" icon={<PlusOutlined />} onClick={() => open('new')}>Tạo output</Button>} />
      <Table rowKey="name" dataSource={outs} pagination={false} rowClassName="clickable" onRow={(r) => ({ onClick: () => open(r) })} columns={[
        { title: 'Tên', dataIndex: 'name', render: (v) => <b style={{ fontWeight: 500 }}>{v}</b> }, { title: 'Topic', dataIndex: 'topic', render: (v) => <span className="mono">{v}</span> },
        { title: 'Khóa tin nhắn', render: (_, r) => (r.mode === 'Force' ? <>Cố định <code>segment_key</code></> : 'Mã segment') }, { title: 'Trạng thái', render: () => <Status tone="ok">Hoạt động</Status> },
        { title: 'Đang dùng ở', render: (_, r) => `${pages.filter((p) => p.outputs[r.name]).length} page` }]} />
      <Drawer open={!!edit} onClose={() => setEdit(null)} title={oldName ? `Output: ${oldName}` : 'Tạo output'} size={560}>
        <Form layout="vertical">
          <Form.Item label="Tên"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ví dụ: PMC · tệp khách hàng" /></Form.Item>
          <Form.Item label="Kết nối Kafka"><Select defaultValue={conns.find((c) => c.type === 'KAFKA')?.name} options={conns.filter((c) => c.type === 'KAFKA').map((c) => ({ value: c.name }))} /></Form.Item>
          <Form.Item label="Topic"><Input className="mono" value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} /></Form.Item>
          <Form.Item label="Khóa tin nhắn" extra={'"Không cho phép" không có nghĩa là tin nhắn không có khóa. Hệ thống dùng mã segment.'}><Select value={f.mode} onChange={(v) => setF({ ...f, mode: v })} options={[{ value: 'Not allow', label: 'Không cho phép: dùng mã segment làm khóa' }, { value: 'Force', label: 'Cố định: gửi đúng chữ segment_key' }]} /></Form.Item>
          <Form.Item label={<span>Số key mỗi tin nhắn<span className="prop">Đề xuất</span></span>} extra="0 là gửi toàn bộ trong một tin. Danh sách lớn nên tách thành nhiều tin để không vượt giới hạn 1 MB của Kafka và không làm nặng nơi nhận."><InputNumber min={0} max={100000} step={1000} style={{ width: 200 }} value={f.batch} onChange={(v) => setF({ ...f, batch: Number(v ?? 0) })} /></Form.Item>
          <Form.Item label="Template tin nhắn" validateStatus={tplErr ? 'error' : undefined} help={tplErr || undefined}>
            <div style={{ marginBottom: 6 }}>{VARS.map((v) => <span key={v} title={v === 'segment_code' ? 'Đề xuất, cần team Data thêm biến này' : undefined} onClick={() => setF({ ...f, tpl: f.tpl + `{{ ${v} }}` })} style={{ display: 'inline-block', border: v === 'segment_code' ? '1px dashed #D2BC4A' : '1px solid #C3CDE8', borderRadius: 99, padding: '1px 10px', fontSize: 12, cursor: 'pointer', margin: '0 6px 6px 0', fontFamily: 'ui-monospace,Menlo,monospace' }}>{`{{ ${v} }}`}</span>)}</div>
            <Input.TextArea rows={8} className="mono" spellCheck={false} value={f.tpl} onChange={(e) => setF({ ...f, tpl: e.target.value })} />
          </Form.Item>
          <h4 style={{ margin: '0 0 6px' }}>Tin nhắn mẫu</h4>
          <pre style={{ background: '#F5F7FD', border: '1px solid #DDE3F3', borderRadius: 8, padding: 12, overflow: 'auto', fontSize: 12.5, minHeight: 60 }}>{tplErr ? '(Sửa lỗi template để xem tin nhắn mẫu)' : prev}</pre>
          <Button type="primary" onClick={save}>{oldName ? 'Lưu' : 'Tạo output'}</Button>
        </Form>
      </Drawer>
    </>
  )
}

/* ---------- Page ---------- */
export function PagesList() {
  const nav = useNavigate(); const { pages, ns, conns, addPage } = useApp(); const { message } = App.useApp()
  const [open, setOpen] = useState(false); const [f, setF] = useState({ ns: ns[0].code, conn: 'ch-gold', name: '' }); const [err, setErr] = useState('')
  const save = () => {
    if (!/^[A-Za-z0-9_-]{1,255}$/.test(f.name)) return setErr('Tên chỉ gồm chữ, số, _ và -.')
    if (pages.some((p) => p.name === f.name && p.ns === f.ns)) return setErr('Tên đã được dùng trong namespace.')
    addPage({ name: f.name, ns: f.ns, conn: f.conn, status: 'DRAFT', sources: [], users: [], outputs: {} }); setOpen(false); setErr(''); message.success('Đã tạo page ở trạng thái nháp'); nav(`/admin/pages/${f.name}`)
  }
  return (
    <>
      <PageHead title="Page" meta={<span>Không gian làm việc của từng team (CRM, D2C, B2C...)</span>} actions={<Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>Tạo page</Button>} />
      <Table rowKey="name" dataSource={pages} pagination={false} rowClassName="clickable" onRow={(r) => ({ onClick: () => nav(`/admin/pages/${r.name}`) })} columns={[
        { title: 'Tên', dataIndex: 'name', render: (v) => <b style={{ fontWeight: 500 }}>{v}</b> }, { title: 'Namespace', dataIndex: 'ns', render: (v) => <span className="mono">{v}</span> }, { title: 'Kết nối', dataIndex: 'conn' },
        { title: 'Trạng thái', render: (_, r) => <Status tone={r.status === 'ACTIVE' ? 'ok' : 'off'}>{r.status === 'ACTIVE' ? 'Hoạt động' : 'Nháp'}</Status> },
        { title: 'Nguồn', align: 'right', render: (_, r) => r.sources.length }, { title: 'Người dùng', align: 'right', render: (_, r) => r.users.length }]} />
      <Drawer open={open} onClose={() => setOpen(false)} title="Tạo page" size={440}>
        <Form layout="vertical">
          <Form.Item label="Namespace" extra="Không đổi được sau khi tạo."><Select value={f.ns} onChange={(v) => setF({ ...f, ns: v })} options={ns.map((n) => ({ value: n.code }))} /></Form.Item>
          <Form.Item label="Kết nối ClickHouse"><Select value={f.conn} onChange={(v) => setF({ ...f, conn: v })} options={conns.filter((c) => c.type === 'CLICKHOUSE').map((c) => ({ value: c.name }))} /></Form.Item>
          <Form.Item label="Tên page" extra="Chữ, số, _ và -. Duy nhất trong namespace." validateStatus={err ? 'error' : undefined} help={err || undefined}><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="SFA_GT_Loyalty" /></Form.Item>
          <p className="faint small">Page được tạo ở trạng thái nháp. Gắn nguồn, người dùng và output ở các tab, rồi kích hoạt.</p>
          <Button type="primary" onClick={save}>Tạo page</Button>
        </Form>
      </Drawer>
    </>
  )
}

export function PageDetail() {
  const { name } = useParams(); const nav = useNavigate(); const { message } = App.useApp()
  const { pages, outs, users, patchPage, segs } = useApp()
  const p = pages.find((x) => x.name === name)
  if (!p) return <PageHead title="Không tìm thấy page" />
  const activate = () => { if (!p.sources.length) return message.warning('Cần ít nhất một nguồn để kích hoạt page. Mở tab Nguồn.'); patchPage(p.name, { status: 'ACTIVE' }); message.success('Page đã hoạt động. Người dùng được cấp quyền có thể tạo segment.') }
  const deact = () => { if (segs.some((s) => s.page === p.name)) return message.error('Không ngừng được: còn segment hoạt động hoặc lịch chưa ngừng trên page này.'); patchPage(p.name, { status: 'DRAFT' }) }
  return (
    <>
      <PageHead crumbs={[{ title: 'Page', onClick: () => nav('/admin/pages') }, { title: p.name }]} title={p.name}
        meta={<><span><Status tone={p.status === 'ACTIVE' ? 'ok' : 'off'}>{p.status === 'ACTIVE' ? 'Hoạt động' : 'Nháp'}</Status></span><span>Namespace <b>{p.ns}</b></span></>}
        actions={p.status === 'DRAFT' ? <Button type="primary" onClick={activate}>Kích hoạt page</Button> : <Button danger onClick={deact}>Ngừng page</Button>} />
      <Tabs items={[
        { key: 's', label: 'Cài đặt', children: <Card><Flex gap={48}><div><div className="faint small">Namespace</div><div className="mono">{p.ns}</div></div><div><div className="faint small">Kết nối ClickHouse</div>{p.conn}</div></Flex><p className="faint small" style={{ margin: '12px 0 0' }}>Namespace và kết nối cố định sau khi tạo. Tên page: chữ, số, _ và -, duy nhất trong namespace.</p></Card> },
        { key: 'src', label: 'Nguồn', children: <Card title="Nguồn của page"><Flex vertical gap={10}>{Object.entries(SRC).map(([k, s]) => <Checkbox key={k} checked={p.sources.includes(k)} onChange={(e) => patchPage(p.name, { sources: e.target.checked ? [...p.sources, k] : p.sources.filter((x) => x !== k) })}>{s.name}<div className="faint small mono">{s.table}</div></Checkbox>)}</Flex><p className="faint small" style={{ marginTop: 10 }}>Nguồn bị khóa khi còn lịch đang dùng. Cần ít nhất một nguồn để kích hoạt page.</p></Card> },
        { key: 'u', label: 'Người dùng', children: <Card title="Người dùng được phép"><Flex vertical gap={8}>{users.map((u) => <Checkbox key={u.n} checked={p.users.includes(u.n)} onChange={(e) => patchPage(p.name, { users: e.target.checked ? [...p.users, u.n] : p.users.filter((x) => x !== u.n) })}>{u.n}{u.admin && <span className="faint"> · quản trị viên</span>}</Checkbox>)}</Flex></Card> },
        { key: 'o', label: 'Output', children: <Card title="Output của page"><Flex vertical gap={10}>{outs.map((o) => <Flex key={o.name} gap={12} align="center"><span style={{ flex: 1 }}>{o.name}</span><Select style={{ width: 210 }} value={p.outputs[o.name] ?? ''} onChange={(v) => { const n = { ...p.outputs }; if (v) n[o.name] = v as 'required' | 'optional'; else delete n[o.name]; patchPage(p.name, { outputs: n }) }} options={[{ value: '', label: 'Không dùng' }, { value: 'required', label: 'Bắt buộc, luôn chạy' }, { value: 'optional', label: 'Tùy chọn khi tạo' }]} /></Flex>)}</Flex></Card> },
      ]} />
    </>
  )
}

export function Users() {
  const { users, pages } = useApp()
  return (
    <>
      <PageHead title="Người dùng" meta={<span>Quản trị viên thấy mọi page hoạt động. Người dùng khác chỉ thấy page được cấp quyền.</span>} />
      <Table rowKey="n" dataSource={users} pagination={false} columns={[
        { title: 'Tên', dataIndex: 'n', render: (v) => <b style={{ fontWeight: 500 }}>{v}</b> }, { title: 'Quyền', render: (_, u) => (u.admin ? <Status tone="info">Quản trị viên</Status> : 'Người dùng') },
        { title: 'Page được cấp', render: (_, u) => u.admin ? 'Tất cả page hoạt động' : pages.filter((p) => p.users.includes(u.n)).map((p) => p.name).join(', ') || <span className="faint">Chưa có</span> }]} />
      <Alert style={{ marginTop: 16 }} type="info" showIcon title="Người dùng chỉ tạo được segment trên page đang hoạt động mà họ được cấp quyền." />
    </>
  )
}
