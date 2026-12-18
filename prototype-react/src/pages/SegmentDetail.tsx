import { useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Alert, App, Button, Card, Checkbox, Descriptions, Drawer, Flex, Input, InputNumber, Modal, Segmented, Select, Table, Tabs, Tag } from 'antd'
import { CheckOutlined, CopyOutlined, EditOutlined, ReloadOutlined, RedoOutlined, StopOutlined } from '@ant-design/icons'
import { useApp } from '../store'
import { DATA_AS_OF, SRC, ruleText, scopeText, OUTLET_LABEL, bytes, cronText, describeGroup, estimate, groupCount, joinOf, msgSize, nf, nfc, positionsOf, posOfCode, rowAt, rowCtx } from '../data'
import type { Row, Run, Segment } from '../data'
import { BarList, CompositionBar, PageHead, RunTracker, Sentence, Stats, Status } from '../components/ui'
import { ConditionFlow, MapFlow, PipelineFlow } from '../components/Flows'
import type { NodeState } from '../components/Flows'
import { VirtualRows } from '../components/VirtualRows'
import { SlotEstimator } from '../components/SlotEstimator'
import type { VHandle } from '../components/VirtualRows'

export const GroupsReadOnly = ({ s }: { s: Pick<Segment, 'groups' | 'conns'> }) => (
  <Flex vertical gap={10}>
    {s.groups.map((g, i) => (
      <Card key={i} size="small" style={{ borderLeft: `4px solid ${g.mode === 'out' ? '#B73B1D' : '#0213B0'}` }}>
        <Flex justify="space-between"><b>{i > 0 && g.mode === 'in' ? (joinOf(s.groups, i) === 'OR' ? 'OR · ' : 'AND · ') : ''}{g.mode === 'out' ? 'NOT' : ''} <span className="muted" style={{ fontWeight: 400 }}>· {SRC[g.src].name}</span></b><span className="faint small num">{nf(groupCount(g))} keys</span></Flex>
        {g.conds.map((c, j) => <div key={j} className="mono" style={{ padding: '3px 0' }}>{j > 0 && <span className="faint">{c.join === 'OR' ? 'OR' : 'AND'} </span>}{ruleText(g, c)}</div>)}
      </Card>
    ))}
  </Flex>
)

function runStates(s: Segment, r: Run): { states: Record<string, NodeState>; errors: Record<string, string> } {
  const states: Record<string, NodeState> = { create: 'ok', preview: 'ok', build: r.status === 'ok' ? 'ok' : 'bad' }
  const errors: Record<string, string> = {}
  if (s.approval) states.approve = s.status === 'wait' && r === s.runs[0] ? 'wait' : 'ok'
  s.outputs.forEach((o, i) => {
    const x = r.outs.find((y) => y.n === o)
    states[`o${i}`] = r.kind === 'Làm mới' ? 'idle' : x ? x.s : 'wait'
    if (x?.m) errors[`o${i}`] = x.m
    if (r.kind === 'Làm mới') errors[`o${i}`] = 'Làm mới theo lịch không gửi output'
  })
  return { states, errors }
}

export default function SegmentDetail() {
  const { code } = useParams()
  const nav = useNavigate()
  const { message } = App.useApp()
  const seg = useApp((s) => s.segs.find((x) => x.code === code))
  const page = useApp((s) => s.pages.find((p) => p.name === seg?.page))
  const outsCfg = useApp((s) => s.outs)
  const patch = useApp((s) => s.patchSeg)
  const setDraft = useApp((s) => s.setDraft)
  const busy = useApp((s) => s.busy[seg?.id ?? -1])
  const setBusy = useApp((s) => s.setBusy)
  const [rename, setRename] = useState<string | null>(null)
  const [flt, setFlt] = useState<'' | 'ok' | 'warn' | 'bad'>(''); const [goto, setGoto] = useState('')
  const [open, setOpen] = useState<Row | null>(null); const [active, setActive] = useState<number | undefined>()
  const [view, setView] = useState<'list' | 'flow'>('list'); const [rec, setRec] = useState(false); const [own, setOwn] = useState<number | null>(null)
  const vref = useRef<VHandle>(null)
  const e = useMemo(() => (seg ? estimate(seg.groups, seg.conns) : null), [seg])
  const outExcl = seg?.groups.find((g) => g.mode === 'out')
  const ctx = useMemo(() => (seg && e ? rowCtx(e, 'Không thỏa: ' + describeGroup(outExcl ?? seg.groups[0])) : null), [seg, e]) // eslint-disable-line
  const pos = useMemo(() => (ctx && flt ? positionsOf(ctx, flt) : null), [ctx, flt])
  if (!seg || !e || !ctx) return <PageHead title="Không tìm thấy segment" />
  const total = pos ? pos.length : ctx.N
  const rowOf = (i: number) => rowAt(ctx, pos ? pos[i] : i)
  const last = seg.runs[0]; const { states, errors } = runStates(seg, last)
  const clone = () => { setDraft({ page: seg.page, keyType: seg.keyType, groups: JSON.parse(JSON.stringify(seg.groups)), conns: [...seg.conns], cloned: seg.name }); nav('/new') }
  const rerun = async () => {
    if (busy) return
    setBusy(seg.id, true)
    const h = message.loading('Đang chạy lại...', 0); await new Promise((r) => setTimeout(r, 1500)); h(); setBusy(seg.id, false)
    patch(seg.id, { runs: [{ kind: 'Làm mới', at: '18/12/2026 09:30', status: 'ok', keys: seg.keys, added: 1240, removed: 610, dur: 81, outs: [] }, ...seg.runs] })
    message.success('Làm mới xong: +1.240 key, -610 key')
  }
  const confirmRec = () => {
    patch(seg.id, { status: 'ok', runs: seg.runs.map((r, i) => (i === 0 ? { ...r, outs: seg.outputs.map((n) => ({ n, s: 'ok' as const })) } : r)) })
    setRec(false); message.success(`Đã xác nhận khớp. Đã gửi output tới ${seg.outputs.length} nơi nhận.`)
  }
  const stop = () => Modal.confirm({
    title: 'Ngừng sử dụng segment này?', okText: 'Ngừng sử dụng', cancelText: 'Hủy', okButtonProps: { danger: true },
    content: <div><p>Segment đang gửi tới {seg.outputs.length} output. CTKM trong PMC có thể đang dùng mã {seg.code}, hãy kiểm tra trong PMC trước.</p><p style={{ margin: 0 }}>Sau khi ngừng, segment không chạy theo lịch và không gửi output nữa. Lịch sử vẫn giữ nguyên.</p></div>,
    onOk: () => { patch(seg.id, { lifecycle: 'ngừng', status: 'off' }); message.success('Đã ngừng sử dụng segment.') },
  })
  const doRename = () => { const v = (rename ?? '').trim(); if (v.length < 3 || v.length > 120) return message.warning('Tên từ 3 đến 120 ký tự.'); patch(seg.id, { name: v }); setRename(null); message.success('Đã đổi tên hiển thị. Mã segment không đổi.') }
  const retry = (n: string) => { patch(seg.id, { runs: seg.runs.map((r, i) => (i === 0 ? { ...r, outs: r.outs.map((o) => (o.n === n ? { n, s: 'ok' as const } : o)) } : r)) }); message.success(`Đã gửi lại ${n}`) }
  const jump = () => {
    const p = posOfCode(ctx, goto); if (p < 0) return message.warning('Không tìm thấy mã này trong segment.')
    let idx = p
    if (pos) { let lo = 0, hi = pos.length - 1; idx = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (pos[m] === p) { idx = m; break } if (pos[m] < p) lo = m + 1; else hi = m - 1 }; if (idx < 0) return message.info('Mã này có trong segment nhưng không thuộc trạng thái đang lọc.') }
    setActive(idx); vref.current?.scrollToIndex(idx)
  }
  const checks = open ? seg.groups.flatMap((g) => g.conds.map((c) => {
    const isOut = g.mode === 'out'; const sku = c.f === 'sku'
    const res = open.st === 'ok' ? 1 : open.st === 'warn' ? (isOut && sku ? 0 : 1) : (isOut && sku ? -1 : 1)
    return { k: `${g.src}${c.f}`, name: (isOut ? 'NOT group · ' : '') + ruleText(g, c), res }
  })) : []
  const maxN = e.steps[0].n
  const diff = own === null ? null : own - (e.ok + e.verify); const pct = diff === null ? 0 : (diff / (e.ok + e.verify)) * 100
  return (
    <>
      <PageHead crumbs={[{ title: 'Danh sách segment', onClick: () => nav('/') }, { title: seg.name }]} title={seg.name}
        meta={<><span>Mã <b className="mono" style={{ cursor: 'pointer' }} title="Bấm để sao chép" onClick={() => { navigator.clipboard?.writeText(seg.code); message.success('Đã sao chép mã') }}>{seg.code}</b></span><span><Status tone={seg.status === 'wait' ? 'wait' : seg.status === 'off' ? 'off' : 'ok'}>{seg.status === 'wait' ? 'Chờ đối soát' : seg.lifecycle}</Status></span><span>Page <b>{seg.page}</b></span><span>{seg.sched ? <>Theo lịch <b className="mono">{seg.cron}</b></> : 'Segment tĩnh'}</span><span>Loại key <b>{seg.keyType}</b></span><span>SKU áp dụng <b>{scopeText(seg.skuScope)}</b></span><span>Dữ liệu cập nhật <b>{DATA_AS_OF}</b></span></>}
        actions={<>
          <Button icon={<EditOutlined />} onClick={() => setRename(seg.name)}>Đổi tên</Button>
          <Button icon={<CopyOutlined />} onClick={clone}>Nhân bản</Button>
          {seg.lifecycle !== 'ngừng' && <Button danger icon={<StopOutlined />} onClick={stop}>Ngừng</Button>}
          <Button icon={<ReloadOutlined />} loading={busy} disabled={busy} onClick={rerun}>{busy ? 'Đang chạy' : 'Chạy lại'}</Button>
          {seg.status === 'wait' && <Button type="primary" icon={<CheckOutlined />} onClick={() => setRec(true)}>Đối soát</Button>}
        </>} />
      <Tabs items={[
        {
          key: 'results', label: 'Kết quả', children: <>
            <Stats items={[
              { label: <Status tone="ok">Đủ điều kiện</Status>, value: e.ok, hint: `${((e.ok / ctx.N) * 100).toFixed(1).replace('.', ',')}% phạm vi` },
              { label: <Status tone="warn">Cần xác minh</Status>, value: e.verify, hint: 'Thiếu hoặc mâu thuẫn dữ liệu' },
              { label: <Status tone="bad">Loại</Status>, value: e.excluded, hint: 'Không đạt điều kiện' },
              { label: 'Phạm vi điều kiện', value: ctx.N, hint: `Trên ${nfc(maxN)} điểm bán toàn quốc` },
            ]} />
            <div className="eq c2">
              <Card title="Cơ cấu và lý do cần xác minh">
                <CompositionBar parts={[{ label: 'Đủ điều kiện', value: e.ok, color: '#458C4A' }, { label: 'Cần xác minh', value: e.verify, color: '#F17641' }, { label: 'Loại', value: e.excluded, color: '#B73B1D' }]} />
                <div className="muted small" style={{ margin: '16px 0 8px' }}>Lý do cần xác minh</div>
                <BarList color="#F17641" items={[{ name: 'Có 2 mã gốc, giao dịch nằm ở mã cũ', value: Math.ceil(e.verify / 3) }, { name: 'Chưa có dữ liệu kỳ gần nhất', value: Math.round(e.verify / 3) }, { name: 'Mã tạo trong kỳ, chưa đủ lịch sử', value: e.verify - Math.ceil(e.verify / 3) - Math.round(e.verify / 3) }]} />
              </Card>
              <Card title="Số điểm bán sau từng bước">
                <Flex vertical gap={10}>
                  {[...e.steps, { l: 'Đủ điều kiện, dữ liệu rõ', n: e.ok, last: true } as any].map((x, i, a) => (
                    <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr) 92px', gap: 12, alignItems: 'center' }}>
                      <span className="small" style={{ lineHeight: 1.35 }}>{x.l}</span>
                      <div style={{ height: 12, borderRadius: 3, background: x.last ? '#458C4A' : '#0213B0', width: `${Math.max(1, (x.n / maxN) * 100)}%` }} />
                      <div className="num" style={{ textAlign: 'right', fontWeight: 700 }}>{nfc(x.n)}{i > 0 && !x.last && a[i - 1].n > x.n && <div className="small" style={{ fontWeight: 400, color: 'var(--bad)' }}>-{nfc(a[i - 1].n - x.n)}</div>}</div>
                    </div>
                  ))}
                </Flex>
              </Card>
            </div>
            <Flex gap={10} align="center" style={{ marginBottom: 12 }} wrap>
              <h2 style={{ margin: 0, fontSize: 16 }}>Danh sách điểm bán</h2><span style={{ flex: 1 }} />
              <Input.Search placeholder="Đi tới mã, ví dụ MY-0123456" allowClear style={{ width: 280 }} value={goto} onChange={(ev) => setGoto(ev.target.value)} onSearch={jump} enterButton="Đi tới" />
              <Select value={flt} onChange={(v) => { setFlt(v); setActive(undefined) }} style={{ width: 230 }}
                options={[{ value: '', label: `Mọi trạng thái (${nf(ctx.N)})` }, { value: 'ok', label: `Đủ điều kiện (${nf(e.ok)})` }, { value: 'warn', label: `Cần xác minh (${nf(e.verify)})` }, { value: 'bad', label: `Loại (${nf(e.excluded)})` }]} />
            </Flex>
            <VirtualRows ref={vref} total={total} active={active} height={520} onRowClick={(i) => { setActive(i); setOpen(rowOf(i)) }}
              columns={[{ title: 'Mã', width: '150px' }, { title: 'Tên', width: 'minmax(0,1fr)' }, { title: 'Trạng thái', width: '150px' }, { title: 'Lý do', width: 'minmax(0,1.4fr)' }]}
              renderRow={(i) => { const r = rowOf(i); return [r.code, <b key="n" style={{ fontWeight: 500 }}>{r.name}</b>, <Status key="s" tone={r.st}>{OUTLET_LABEL[r.st]}</Status>, <span key="w" className="muted">{r.why}</span>] }} />
            <p className="faint small" style={{ marginTop: 8 }}>{nf(total)} dòng{flt ? ' (đã lọc)' : ''}. Chỉ dựng khoảng 25 dòng đang nhìn thấy. Tìm theo tên cần máy chủ phân trang ở bản thật.</p>
          </>,
        },
        {
          key: 'rule', label: 'Điều kiện', children: <div className="eq c21">
            <div>
              <Segmented style={{ marginBottom: 12 }} value={view} onChange={(v) => setView(v as any)} options={[{ value: 'list', label: 'Danh sách' }, { value: 'flow', label: 'Sơ đồ' }]} />
              {view === 'list' ? <GroupsReadOnly s={seg} /> : <ConditionFlow groups={seg.groups} conns={seg.conns} />}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <Card title="Diễn giải"><Sentence groups={seg.groups} conns={seg.conns} /></Card>
              <Card title="Chỉnh sửa" style={{ flex: 1 }}><p className="muted">Điều kiện của segment đã tạo không sửa được. Muốn đổi, nhân bản rồi chỉnh.</p><Button icon={<CopyOutlined />} onClick={clone}>Nhân bản</Button></Card>
            </div>
          </div>,
        },
        {
          key: 'runs', label: `Lịch sử chạy (${seg.runs.length})`, children: <>
            <Card title="30 lần chạy gần nhất" style={{ marginBottom: 16 }}><RunTracker runs={seg.runs} size={30} /></Card>
            <Card title={<span>Lần chạy gần nhất <span className="faint small" style={{ fontWeight: 400 }}>· {last.kind} · {last.at}</span></span>} style={{ marginBottom: 16 }}>
              <PipelineFlow states={states} errors={errors} outs={seg.outputs} keys={last.keys} approval={seg.approval} schedule={seg.sched ? seg.cron : undefined} />
            </Card>
            <Table rowKey="at" dataSource={seg.runs} size="middle" pagination={{ pageSize: 8, hideOnSinglePage: true }}
              columns={[{ title: 'Loại', dataIndex: 'kind', width: 90 }, { title: 'Thời điểm', dataIndex: 'at', width: 150 },
                { title: 'Build', width: 120, render: (_, r) => <Status tone={r.status}>{r.status === 'ok' ? 'Thành công' : 'Lỗi'}</Status> },
                { title: 'Thời gian', width: 90, align: 'right', render: (_, r) => <span className="num">{r.dur} giây</span> },
                { title: 'Số key', align: 'right', width: 110, render: (_, r) => <span className="num">{nf(r.keys)}</span> },
                { title: 'Thêm', align: 'right', width: 100, render: (_, r) => <span className="num" style={{ color: '#276530' }}>+{nf(r.added)}</span> },
                { title: 'Bỏ', align: 'right', width: 100, render: (_, r) => <span className="num" style={{ color: '#8E2A10' }}>-{nf(r.removed)}</span> },
                { title: 'Output', render: (_, r, idx) => r.kind === 'Làm mới' ? <span className="faint">Không gửi</span> : r.outs.length ? r.outs.map((o) => <div key={o.n}><Status tone={o.s}>{o.n}</Status>{o.m && <span className="small faint"> · {o.m}</span>}{o.s === 'bad' && idx === 0 && <Button size="small" type="link" icon={<RedoOutlined />} onClick={() => retry(o.n)}>Gửi lại</Button>}</div>) : <span className="faint">Chờ đối soát</span> }]} />
          </>,
        },
        {
          key: 'out', label: 'Output & lịch', children: <><div className="eq c2">
            <Card title="Output">
              <Flex vertical gap={8}>
                {Object.entries(page?.outputs ?? {}).map(([n, m]) => <Checkbox key={n} checked={m === 'required' || seg.outputs.includes(n)} disabled={m === 'required' || !seg.sched}
                  onChange={(ev) => patch(seg.id, { outputs: ev.target.checked ? [...seg.outputs, n] : seg.outputs.filter((x) => x !== n) })}>{n} <span className="faint">· {m === 'required' ? 'bắt buộc' : 'tùy chọn'}</span></Checkbox>)}
              </Flex>
              {!seg.sched && <p className="faint small" style={{ margin: '10px 0 0' }}>Segment tĩnh: danh sách output chốt lúc tạo.</p>}
            </Card>
            <Card title="Lịch chạy">
              {seg.sched ? <Descriptions column={1} size="small" items={[{ label: 'Cron', children: <span className="mono">{seg.cron}</span> }, { label: 'Ý nghĩa', children: cronText(seg.cron) }, { label: 'Trạng thái', children: <Status tone="ok">Đang hoạt động</Status> }]} />
                : <p style={{ margin: 0 }}>Segment tĩnh, không có lịch. Có thể dùng lại trong cùng page, namespace và loại key.</p>}
            </Card>
          </div>
            <Card title="Kiểm tra trước khi gửi" style={{ marginBottom: 16 }}>
              {[{ t: 'ok' as const, x: `Dữ liệu cập nhật ${DATA_AS_OF}, cách đây 8 giờ (giới hạn 24 giờ).` }, { t: 'warn' as const, x: `${nf(e.verify)} điểm bán cần xác minh sẽ không được gửi.` }, ...seg.outputs.map((n) => { const o = outsCfg.find((x) => x.name === n); const m = msgSize(o?.tpl ?? '', seg.keys, o?.batch ?? 0); return { t: m.over ? 'bad' as const : 'ok' as const, x: m.over ? `${n}: tin nhắn ${bytes(m.bytes)} vượt giới hạn 1 MB, sẽ lỗi.` : `${n}: ${nf(m.messages)} tin, mỗi tin ${bytes(m.bytes)}, trong giới hạn.` } })].map((c, i) => <div key={i} style={{ padding: '6px 0', borderBottom: '1px solid #DDE3F3' }}><Status tone={c.t}>{c.x}</Status></div>)}
            </Card>
            <Card title={`Kích thước tin nhắn Kafka với ${nf(seg.keys)} key`}>
              <Table size="small" rowKey="n" pagination={false} dataSource={seg.outputs.map((n) => { const o = outsCfg.find((x) => x.name === n); const m = msgSize(o?.tpl ?? '', seg.keys, o?.batch ?? 0); return { n, ...m } })}
                columns={[{ title: 'Output', dataIndex: 'n' }, { title: 'Dùng', render: (_, r) => (r.uses === 'list' ? 'Danh sách key' : r.uses === 'bitmap' ? 'Bitmap' : '-') }, { title: 'Số tin', align: 'right', render: (_, r) => <span className="num">{nf(r.messages)}</span> }, { title: 'Kích thước mỗi tin', align: 'right', render: (_, r) => <span className="num">{bytes(r.bytes)}</span> },
                  { title: 'Giới hạn 1 MB', render: (_, r) => (r.over ? <Status tone="bad">Vượt giới hạn, sẽ lỗi</Status> : <Status tone="ok">Trong giới hạn</Status>) }]} />
            </Card></>,
        },
        { key: 'slot', label: 'Ước tính suất', children: <SlotEstimator keys={seg.keys} code={seg.code} delta={Math.round(seg.runs.filter((r) => r.kind === 'Làm mới').reduce((a, r, _i, arr) => a + (r.added + r.removed) / arr.length, 0)) || undefined} /> },
        {
          key: 'rel', label: 'Liên kết', children: <>
            <div className="eq c2">
              <Card title="Thông tin"><Descriptions column={1} size="small" items={[{ label: 'Chủ sở hữu', children: seg.owner }, { label: 'Nhóm', children: seg.team }, { label: 'Vòng đời', children: <Status tone={seg.lifecycle === 'đang dùng' ? 'ok' : seg.lifecycle === 'thử nghiệm' ? 'wait' : 'off'}>{seg.lifecycle}</Status> }, { label: 'Thẻ', children: seg.tags.map((t) => <Tag key={t} variant="outlined">{t}</Tag>) }]} /></Card>
              <Card title="Đưa vào PMC"><Flex vertical gap={8}><div>Mã để nhập vào PMC: <b className="mono">{seg.code}</b></div><div>SKU áp dụng: <b style={{ fontWeight: 500 }}>{scopeText(seg.skuScope)}</b></div>{seg.outputs.map((o) => <div key={o}>Gửi tới <b style={{ fontWeight: 500 }}>{o}</b></div>)}<div className="muted small">CTKM đang dùng segment này: chưa đọc được từ PMC. Việc gán segment vào CTKM làm trực tiếp trong PMC.</div></Flex></Card>
            </div>
            <Card title="Sơ đồ quan hệ"><MapFlow height={300}
              nodes={[{ id: 's', x: 260, y: 90, data: { title: seg.name, sub: `${nfc(seg.keys)} key`, tone: 'ok' } },
                { id: 'src', x: 0, y: 90, data: { title: 'Nguồn dữ liệu', sub: [...new Set(seg.groups.map((g) => SRC[g.src].name))].join(' · ') } },
                ...seg.outputs.map((o, i) => ({ id: `o${i}`, x: 560, y: i * 90, data: { title: o, sub: 'Output Kafka', tone: 'in' as const } })),
                { id: 'c', x: 560, y: seg.outputs.length * 90, data: { title: 'CTKM trong PMC', sub: 'Gán thủ công trong PMC' } }]}
              edges={[{ a: 'src', b: 's' }, ...seg.outputs.map((_, i) => ({ a: 's', b: `o${i}` })), { a: 's', b: 'c', dashed: true }]} /></Card>
          </>,
        },
      ]} />
      <Drawer open={!!open} onClose={() => setOpen(null)} size={480} title={open ? <span><span className="faint small">{open.code}</span><br />{open.name}</span> : ''}>
        {open && <>
          <p><Status tone={open.st}>{OUTLET_LABEL[open.st]}</Status></p>
          <h3 style={{ fontSize: 14 }}>Lý do</h3><p>{open.why}</p>
          <h3 style={{ fontSize: 14, marginTop: 16 }}>Đối chiếu từng điều kiện</h3>
          <Table size="small" rowKey="k" pagination={false} dataSource={checks} columns={[{ title: 'Điều kiện', dataIndex: 'name' },
            { title: 'Kết quả', render: (_, r) => r.res === 1 ? <Status tone="ok">Đạt</Status> : r.res === 0 ? <Status tone="warn">Chưa chắc</Status> : <Status tone="bad">Không đạt</Status> }]} />
          {open.st === 'warn' && <Button type="primary" style={{ marginTop: 16 }} onClick={() => { message.success('Đã gửi yêu cầu xác minh tới phụ trách DMS'); setOpen(null) }}>Gửi yêu cầu xác minh</Button>}
        </>}
      </Drawer>
      <Drawer open={rec} onClose={() => setRec(false)} size={460} title="Đối soát với nguồn của bạn">
        <p className="muted">Tự đối chiếu số điểm bán với nguồn dữ liệu của bạn. Nếu khớp, bấm xác nhận để gửi output. Bước này không bắt buộc.</p>
        <Descriptions column={1} size="small" style={{ marginBottom: 16 }} items={[{ label: 'Hệ thống tính ra', children: <b className="num">{nf(e.ok + e.verify)}</b> }, { label: 'Trong đó cần xác minh', children: <span className="num">{nf(e.verify)}</span> }]} />
        <div style={{ marginBottom: 6 }}>Số điểm bán theo nguồn của bạn</div>
        <InputNumber style={{ width: '100%' }} min={0} value={own} onChange={setOwn} formatter={(v) => (v === undefined || v === null ? '' : nf(Number(v)))} parser={(v) => Number((v ?? '').replace(/\./g, ''))} />
        {diff !== null && <Alert style={{ marginTop: 12 }} showIcon type={Math.abs(pct) <= 0.5 ? 'success' : 'warning'} title={`Chênh lệch ${diff > 0 ? '+' : ''}${nf(diff)} (${pct.toFixed(2).replace('.', ',')}%)`} description={Math.abs(pct) <= 0.5 ? 'Trong ngưỡng ±0,5%.' : 'Vượt ngưỡng ±0,5%. Kiểm tra lại nguồn trước khi gửi.'} />}
        <Flex gap={8} style={{ marginTop: 18 }}><Button type="primary" disabled={own === null} onClick={confirmRec}>Xác nhận khớp và gửi output</Button><Button onClick={() => setRec(false)}>Để sau</Button></Flex>
      </Drawer>
      <Modal open={rename !== null} onCancel={() => setRename(null)} onOk={doRename} okText="Lưu" cancelText="Hủy" title="Đổi tên hiển thị">
        <Input value={rename ?? ''} onChange={(ev) => setRename(ev.target.value)} maxLength={120} onPressEnter={doRename} />
        <p className="faint small" style={{ margin: '8px 0 0' }}>Mã <span className="mono">{seg.code}</span> không đổi. Mọi liên kết và output dùng mã này.</p>
      </Modal>
    </>
  )
}
