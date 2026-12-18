import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Alert, App, Button, Card, Checkbox, Flex, Form, Input, InputNumber, Radio, Segmented, Select, Spin, Steps, Switch, Table } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import { useApp } from '../store'
import { DATA_AS_OF, OUTLET_LABEL, SKU_CATALOG, SRC, nf as nfx, buildSeconds, bytes, cronText, describeGroup, estimate, groupCount, groupsError, loadModel, msgSize, nextCode, nf, rowAt, rowCtx, schedItems, staggered } from '../data'
import type { Estimate, Group, Segment, SkuScope } from '../data'
import { PageHead, Sentence, Stats, Status } from '../components/ui'
import { ConditionFlow, PipelineFlow } from '../components/Flows'
import { RuleBuilder } from '../components/RuleBuilder'
import { PasteCodes } from '../components/PasteCodes'
import type { NodeState } from '../components/Flows'
import { VirtualRows } from '../components/VirtualRows'

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export default function Wizard() {
  const nav = useNavigate()
  const { message } = App.useApp()
  const creating = useRef(false)
  const lastPv = useRef(0)
  const { segs, pages, outs, ns, skus, draft, setDraft, addSeg } = useApp()
  const act = pages.filter((p) => p.status === 'ACTIVE')
  const [step, setStep] = useState(draft ? 1 : 0)
  const [page, setPage] = useState(draft?.page ?? act[0].name)
  const [keyType, setKeyType] = useState(draft?.keyType ?? 'customer_code')
  const [groups, setGroups] = useState<Group[]>(draft?.groups ?? [])
  const [conns, setConns] = useState<('AND' | 'OR')[]>(draft?.conns ?? [])
  const [view, setView] = useState<'list' | 'flow'>('list')
  const [pv, setPv] = useState<{ e: Estimate; left: number } | null>(null)
  const [name, setName] = useState(''); const [err, setErr] = useState('')
  const [opts, setOpts] = useState<string[]>([]); const [sched, setSched] = useState(false); const [cron, setCron] = useState('0 6 * * *'); const [approval, setApproval] = useState(false)
  const [scope, setScope] = useState<SkuScope>({ mode: 'all', sets: [], codes: [] }); const [paste, setPaste] = useState(false)
  const [states, setStates] = useState<Record<string, NodeState>>({}); const [created, setCreated] = useState<Segment | null>(null)
  const cloned = draft?.cloned
  useEffect(() => { if (draft) setDraft(null) }, [])  // eslint-disable-line

  const pg = pages.find((p) => p.name === page)!
  const nsKeys = ns.find((n) => n.code === pg.ns)?.keys ?? []
  const required = Object.entries(pg.outputs).filter(([, m]) => m === 'required').map(([n]) => n)
  const allOuts: string[] = [] // output (PMC, Loyalty...) cấu hình sau, bước đầu chỉ cần ra mã segment
  const est = useMemo(() => estimate(groups, conns), [groups, conns])
  const newCode = useMemo(() => nextCode(segs, pg.ns), [segs, pg.ns])
  const cronOk = useMemo(() => {
    if (!sched) return null
    const items = schedItems(segs, { cron, keys: est.final }); const mdl = loadModel(items)
    const me = mdl.issues.find((x) => x.it.id === -1); if (!me) return { bad: true as const, msg: 'Cron không hợp lệ. Dùng 5 trường, ví dụ 30 7 * * *.', sug: '' }
    const sug = staggered(items).get(-1) ?? ''
    return { bad: !!(me.early || me.over), msg: me.early ? 'Giờ này trước khi dữ liệu nguồn sẵn sàng.' : me.over ? `Lúc này đã có ${me.over} build chạy cùng lúc, vượt giới hạn.` : 'Khung giờ này còn trống.', sug }
  }, [sched, cron, segs, est.final])
  const timer = useRef<number | undefined>(undefined)

  const runPreview = async () => { const now = Date.now(); if (lastPv.current && now - lastPv.current < 8000) { message.warning('Vừa chạy xem trước xong. Chờ vài giây rồi chạy lại để tránh tải nặng ClickHouse.'); return } lastPv.current = now; setPv(null); await wait(900); setPv({ e: estimate(groups, conns), left: 30 * 60 }) }
  useEffect(() => { if (step === 2) runPreview() }, [step])  // eslint-disable-line
  useEffect(() => {
    clearInterval(timer.current)
    if (step === 2 && pv && pv.left > 0) timer.current = window.setInterval(() => setPv((p) => (p ? { ...p, left: Math.max(0, p.left - 1) } : p)), 1000)
    return () => clearInterval(timer.current)
  }, [step, !!pv])  // eslint-disable-line

  const next = () => {
    if (step === 1) {
      const ge = groupsError(groups); if (ge) return setErr(ge)
    }
    if (step === 3) {
      if (name.trim().length < 3 || name.trim().length > 120) return setErr('Tên từ 3 đến 120 ký tự.')
      if (sched && !cron.trim()) return setErr('Segment theo lịch cần có cron.')
      if (scope.mode === 'sets' && !scope.sets.length) return setErr('Chọn ít nhất một bộ SKU, hoặc chọn "Tất cả SKU".')
      if (scope.mode === 'list' && !scope.codes.length) return setErr('Dán ít nhất một mã SKU, hoặc chọn "Tất cả SKU".')
    }
    setErr(''); setStep(step + 1)
    if (step === 3) create()
  }

  const create = async () => {
    if (creating.current) return
    creating.current = true
    const e = estimate(groups, conns)
    const set = (p: Record<string, NodeState>) => setStates((s) => ({ ...s, ...p }))
    setStates({}); setCreated(null)
    set({ create: 'run' }); await wait(700); set({ create: 'ok', preview: 'run' }); await wait(800)
    set({ preview: 'ok', build: 'run' }); await wait(1000); set({ build: 'ok' })
    const seg: Segment = { id: Date.now(), code: newCode, name: name.trim(), page, sched, cron: sched ? cron : '', status: approval ? 'wait' : 'ok', approval, groups: JSON.parse(JSON.stringify(groups)), conns: [...conns], outputs: allOuts, keyType, owner: 'Nguyễn An', team: 'Marketing GT', lifecycle: 'đang dùng', tags: [], keys: e.final, skuScope: scope, trend: Array(6).fill(e.final), runs: [{ kind: 'Tạo', at: '18/12/2026 09:41', status: 'ok', keys: e.final, added: e.final, removed: 0, dur: 64, outs: [] }] }
    if (approval) set({ approve: 'wait' })
    else for (let i = 0; i < allOuts.length; i++) {
      const o = outs.find((x) => x.name === allOuts[i]); const sz = msgSize(o?.tpl ?? '', e.final, o?.batch ?? 0)
      set({ [`o${i}`]: 'run' }); await wait(700)
      if (sz.over) { set({ [`o${i}`]: 'bad' }); seg.runs[0].outs.push({ n: allOuts[i], s: 'bad', m: `Tin nhắn ${bytes(sz.bytes)} vượt giới hạn Kafka 1 MB` }) }
      else { set({ [`o${i}`]: 'ok' }); seg.runs[0].outs.push({ n: allOuts[i], s: 'ok' }) }
    }
    addSeg(seg); setCreated(seg); creating.current = false
  }

  const m = pv ? Math.floor(pv.left / 60) : 0; const s = pv ? String(pv.left % 60).padStart(2, '0') : ''
  const pvCtx = useMemo(() => (pv ? rowCtx(pv.e, 'Không thỏa điều kiện') : null), [pv])
  const items = ['Page', 'Điều kiện', 'Xem trước', 'Cấu hình', 'Tạo và chạy'].map((title) => ({ title }))
  const sizeRows = allOuts.map((n) => { const o = outs.find((x) => x.name === n); return { n, ...msgSize(o?.tpl ?? '', est.final, o?.batch ?? 0) } })

  return (
    <>
      <PageHead title="Tạo segment" meta={cloned ? <span>Nhân bản từ <b>{cloned}</b></span> : <span>Page <b>{page}</b></span>} />
      <Steps current={step} items={items} size="small" style={{ margin: '0 0 22px', maxWidth: 760 }} />
      {err && <Alert type="error" title={err} showIcon style={{ marginBottom: 14 }} closable={{ onClose: () => setErr('') }} />}

      {step === 0 && <div className="eq c2">
        <Card title="Chọn page">
          <Form layout="vertical">
            <Form.Item label="Page" extra="Chỉ hiện page đang hoạt động mà bạn được cấp quyền."><Select value={page} onChange={(v) => { setPage(v); setGroups([]); setConns([]) }} options={act.map((p) => ({ value: p.name }))} /></Form.Item>
            <Form.Item label="Loại key" extra="Loại key của khách hàng mà segment trả về."><Select value={keyType} onChange={setKeyType} options={nsKeys.map((k) => ({ value: k }))} /></Form.Item>
          </Form>
        </Card>
        <Card title="Nguồn dữ liệu của page">
          <Flex vertical gap={8}>{pg.sources.map((k) => <div key={k}><b style={{ fontWeight: 500 }}>{SRC[k].name}</b><div className="faint small mono" style={{ overflowWrap: 'anywhere' }}>{SRC[k].db}.{SRC[k].table}</div></div>)}</Flex>
        </Card>
      </div>}

      {step === 1 && <div className="eq c-side">
        <div>
          <Segmented style={{ marginBottom: 12 }} value={view} onChange={(v) => setView(v as any)} options={[{ value: 'list', label: 'Danh sách' }, { value: 'flow', label: 'Sơ đồ' }]} />
          {view === 'list' ? <RuleBuilder groups={groups} setGroups={setGroups} sources={pg.sources} skus={skus} /> : <><ConditionFlow groups={groups} conns={conns} /><p className="faint small" style={{ marginTop: 8 }}>Sơ đồ chỉ để xem cấu trúc. Chỉnh điều kiện ở chế độ Danh sách.</p></>}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card title="Diễn giải"><Sentence groups={groups} conns={conns} /></Card>
          <Card title="Ước tính nhanh" style={{ flex: 1 }}>
            <div className="num" style={{ fontSize: 28, fontWeight: 700 }}>{groupsError(groups) ? '—' : `≈ ${nf(est.final)}`}</div>
            <div className="muted small">{groupsError(groups) ? 'Nhập đủ điều kiện để có ước tính' : 'key, số mô phỏng. Số thật có ở bước Xem trước.'}</div>
            <div className="faint small" style={{ marginTop: 6 }}>Bản thật: đếm bitmap trên dữ liệu nguồn cập nhật lúc {DATA_AS_OF}.</div>
          </Card>
        </div>
      </div>}

      {step === 2 && (!pv || !pvCtx ? <Card><Flex gap={12} align="center"><Spin /><div><div>Đang chạy xem trước trên ClickHouse...</div><div className="faint small">Dựng truy vấn bitmap theo từng nhóm, đếm key và lưu kết quả 30 phút.</div></div></Flex></Card> : <>
        <Stats items={[
          { label: 'Số key kết quả', value: pv.e.final, hint: `Bitmap khoảng ${bytes(Math.round(pv.e.final * 0.5))}` },
          { label: <Status tone="warn">Cần xác minh</Status>, value: pv.e.verify, hint: 'Thiếu hoặc mâu thuẫn dữ liệu' },
          { label: 'Thời gian build dự kiến', value: `${buildSeconds(pv.e.final)} giây`, hint: 'Ước tính theo số key' },
          { label: 'Thời hạn kết quả xem trước', value: pv.left ? `${m}:${s}` : 'Hết hạn', hint: 'Hết hạn thì tự chạy lại khi tạo' },
        ]} />
        <div className="eq c2">
          <Card title="Số key theo nhóm">
            <Table size="small" pagination={false} rowKey="i" dataSource={[...groups.map((g, i) => ({ i: String(i), mode: g.mode, d: describeGroup(g), n: groupCount(g) })), { i: 'r', mode: 'r', d: 'Kết quả', n: pv.e.final }]}
              columns={[{ title: 'Nhóm', width: 100, render: (_, r) => r.mode === 'out' ? <Status tone="bad">Loại trừ</Status> : r.mode === 'in' ? <Status tone="info">Gồm</Status> : <b>Kết quả</b> }, { title: 'Điều kiện', dataIndex: 'd' }, { title: 'Số key', align: 'right', render: (_, r) => <span className="num">{nf(r.n)}</span> }]} />
          </Card>
          <Card title={`Mẫu key (${nf(pv.e.final)} dòng, đã đổi về mã điểm bán gốc)`}>
            <VirtualRows total={pvCtx.N} height={300} rowHeight={40} columns={[{ title: 'Mã điểm bán', width: '130px' }, { title: 'Tên', width: 'minmax(0,1fr)' }, { title: 'Trạng thái', width: '130px' }]}
              renderRow={(i) => { const r = rowAt(pvCtx, i); return [r.code, r.name, <Status key="s" tone={r.st}>{OUTLET_LABEL[r.st]}</Status>] }} />
          </Card>
        </div>
        <Flex gap={12} align="center" wrap><Button icon={<ReloadOutlined />} onClick={runPreview}>Chạy lại xem trước</Button></Flex>
      </>)}

      {step === 3 && <>
        <div className="eq c2">
          <Card title="Thông tin">
            <Form layout="vertical">
              <Form.Item label="Mã segment" extra="Tự sinh, duy nhất, không đổi. Dùng trong API, tin nhắn Kafka và liên kết."><Input className="mono" value={newCode} readOnly /></Form.Item>
              <Form.Item label="Tên hiển thị" extra={segs.some((x) => x.name.trim().toLowerCase() === name.trim().toLowerCase() && name.trim()) ? 'Đã có segment trùng tên. Hai segment vẫn phân biệt được bằng mã.' : 'Đổi được sau khi tạo.'}><Input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Chưa mua bộ Delight T10" /></Form.Item>
            </Form>
          </Card>
          <Card title="Chạy">
            <Flex vertical gap={16}>
              <Flex gap={12} align="flex-start"><Switch checked={sched} onChange={setSched} /><div>Chạy theo lịch<div className="faint small">Tự làm mới. Segment theo lịch không dùng lại được ở segment khác.</div></div></Flex>
              {sched && <Flex gap={8}><Select style={{ width: 230 }} value={['0 6 * * *', '0 6 * * 1', '0 6 1 * *'].includes(cron) ? cron : undefined} onChange={setCron} placeholder="Chọn lịch mẫu" options={[{ value: '0 6 * * *', label: 'Hằng ngày 06:00' }, { value: '0 6 * * 1', label: 'Thứ Hai hằng tuần 06:00' }, { value: '0 6 1 * *', label: 'Ngày 1 hằng tháng 06:00' }]} /><Input className="mono" value={cron} onChange={(e) => setCron(e.target.value)} aria-label="Cron" /></Flex>}
              {sched && cronOk && <Alert type={cronOk.bad ? 'warning' : 'success'} showIcon title={`${cronText(cron)}. ${cronOk.msg}`} action={cronOk.bad && cronOk.sug ? <Button size="small" onClick={() => setCron(cronOk.sug)}>Dùng {cronText(cronOk.sug)}</Button> : undefined} />}
              <div className="faint small">Chưa gửi sang PMC hay Loyalty. Tạo xong chỉ có mã segment, việc gửi output cấu hình sau trong trang segment.</div>
            </Flex>
          </Card>
        </div>
        <Card title={<span>Áp dụng cho SKU<span className="prop">Đề xuất</span></span>} style={{ marginBottom: 16 }}>
          <Segmented value={scope.mode} onChange={(v) => setScope({ ...scope, mode: v as SkuScope['mode'] })} options={[{ value: 'all', label: 'Tất cả SKU' }, { value: 'sets', label: 'Theo bộ SKU' }, { value: 'list', label: 'Dán danh sách SKU' }]} />
          <div style={{ marginTop: 14 }}>
            {scope.mode === 'all' && <p className="muted" style={{ margin: 0 }}>Segment dùng được cho mọi SKU khi làm CTKM.</p>}
            {scope.mode === 'sets' && <Select mode="multiple" style={{ width: '100%', maxWidth: 560 }} placeholder="Chọn bộ SKU" value={scope.sets} onChange={(sets) => setScope({ ...scope, sets })} options={skus.map((x) => ({ value: x.n, label: `${x.n} · ${x.v} · ${x.codes} mã` }))} />}
            {scope.mode === 'list' && <Flex gap={12} align="center" wrap>
              <Button onClick={() => setPaste(true)}>Dán SKU từ Excel</Button>
              <span className="muted">{scope.codes.length ? `${nfx(scope.codes.length)} SKU: ${scope.codes.slice(0, 5).join(', ')}${scope.codes.length > 5 ? '…' : ''}` : 'Chưa có SKU nào'}</span>
              {scope.codes.length > 0 && <Button type="link" onClick={() => setScope({ ...scope, codes: [] })}>Xóa hết</Button>}
            </Flex>}
          </div>
          <p className="faint small" style={{ margin: '12px 0 0' }}>Cho biết segment này dùng cho SKU nào khi gán vào CTKM trong PMC. PMC có loại segment sản phẩm lưu danh sách SKU.</p>
          <PasteCodes lang="vi" open={paste} title="Dán danh sách SKU" catalog={SKU_CATALOG} existing={scope.codes} onCancel={() => setPaste(false)} onOk={(codes) => { setScope({ ...scope, codes }); setPaste(false) }} />
        </Card>
        {allOuts.length > 0 && <Card title={`Kích thước tin nhắn Kafka với ${nf(est.final)} key`}>
          <Table size="small" rowKey="n" pagination={false} dataSource={sizeRows} columns={[{ title: 'Output', dataIndex: 'n' }, { title: 'Dùng', render: (_, r) => (r.uses === 'list' ? 'Danh sách key' : r.uses === 'bitmap' ? 'Bitmap' : '-') },
            { title: 'Số tin', align: 'right', render: (_, r) => <span className="num">{nf(r.messages)}</span> }, { title: 'Kích thước mỗi tin', align: 'right', render: (_, r) => <span className="num">{bytes(r.bytes)}</span> }, { title: 'Giới hạn 1 MB', render: (_, r) => (r.over ? <Status tone="bad">Vượt giới hạn, sẽ lỗi</Status> : <Status tone="ok">Trong giới hạn</Status>) }]} />
          {sizeRows.some((r) => r.over) && <Alert style={{ marginTop: 12 }} type="warning" showIcon title="Có output vượt giới hạn tin nhắn. Bỏ output đó, thu hẹp điều kiện, hoặc đổi template sang bitmap." />}
        </Card>}
      </>}

      {step === 4 && <Card title="Tạo và chạy">
        <PipelineFlow states={states} outs={allOuts} keys={est.final} approval={approval} schedule={sched ? cron : undefined} />
        {created && <Flex gap={8} style={{ marginTop: 16 }}>
          <Button type="primary" onClick={() => nav(`/segment/${created.code}`)}>Xem segment</Button>
          <Button onClick={() => nav('/')}>Về danh sách</Button>
        </Flex>}
      </Card>}

      {step < 4 && <Flex gap={8} style={{ marginTop: 18 }}>
        {step > 0 && <Button onClick={() => { setErr(''); setStep(step - 1) }}>Quay lại</Button>}
        <Button type="primary" onClick={next} disabled={step === 2 && !pv}>{step === 3 ? 'Tạo segment' : 'Tiếp tục'}</Button>
      </Flex>}
    </>
  )
}
