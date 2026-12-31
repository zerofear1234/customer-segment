import { useState } from 'react'
import { Alert, Button, Card, DatePicker, Dropdown, Flex, Input, InputNumber, Segmented, Select } from 'antd'
import { CloseOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type { Dayjs } from 'dayjs'
import { MONTHS, OPS_BY, OP_SYMBOL, SKU_CATALOG, SKU_SET_MEMBERS, SRC, defCond, fieldOf, groupCount, monthLabel, multi, nf } from '../data'
import { PasteCodes } from './PasteCodes'
import type { Cond, Field, Group, SkuSet } from '../data'

const SEP = [',', ';', ' ', '\n', '\t']
const JOIN = [{ value: 'AND', label: 'AND' }, { value: 'OR', label: 'OR' }]
const MONTH_OPTS = MONTHS.map((m) => ({ value: m, label: monthLabel(m) }))
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const filter = (i: string, o?: any) => String(o?.search ?? '').toLowerCase().includes(i.toLowerCase())

function fieldOptions(src: string) {
  const m = new Map<string, Field[]>()
  SRC[src].fields.filter((x) => x.role !== 'KEY').forEach((x) => m.set(x.section, [...(m.get(x.section) ?? []), x]))
  const groups = [...m].map(([label, fs]) => ({ label, options: fs.map((x) => ({ value: x.n, search: x.l, label: x.l })) }))
  return groups.length === 1 ? groups[0].options : groups
}

/** Ô nhập danh sách mã: gõ hoặc dán, có nút Dán và (với SKU) nút chèn Bộ SKU. */
function Codes({ f, vs, set, skus }: { f: Field; vs: string[]; set: (vs: string[]) => void; skus?: SkuSet[] }) {
  const [open, setOpen] = useState(false)
  const n = vs.length
  const isSku = f.n === 'sku_code'
  const addSet = (name: string) => { const s = skus?.find((x) => x.n === name); const m = s?.members ?? SKU_SET_MEMBERS[name] ?? []; set([...new Set([...vs, ...m])]) }
  return (
    <div>
      <Flex gap={6} wrap="wrap">
        <Select mode="tags" style={{ flex: '1 1 160px', minWidth: 0 }} tokenSeparators={SEP} placeholder="Gõ hoặc dán mã" maxTagCount="responsive" value={vs} onChange={set} open={false} suffixIcon={null} />
        <Button onClick={() => setOpen(true)}>Dán</Button>
        {isSku && !!skus?.length && <Dropdown trigger={['click']} menu={{ items: skus.map((s) => ({ key: s.n, label: `${s.n} · ${s.codes} mã` })), onClick: (e) => addSet(e.key) }}><Button>Bộ SKU</Button></Dropdown>}
      </Flex>
      {n > 0 && <div className={n > 2000 ? 'small' : 'faint small'} style={{ color: n > 2000 ? 'var(--warn)' : undefined, marginTop: 2 }}>{nf(n)} mã{n > 2000 ? '. Danh sách dài, nên dùng bộ SKU hoặc tệp.' : ''}</div>}
      <PasteCodes lang="vi" open={open} title={`Dán ${f.l}`} catalog={isSku ? SKU_CATALOG : undefined} existing={vs} onCancel={() => setOpen(false)} onOk={(x) => { set(x); setOpen(false) }} />
    </div>
  )
}

function Value({ f, c, set, skus }: { f: Field; c: Cond; set: (c: Cond) => void; skus: SkuSet[] }) {
  const { op } = c
  const w = { width: '100%' }
  const vs = c.vs ?? []
  const m = multi(op)
  const numIn = (v: string | undefined, on: (x: string) => void, ph?: string) => (
    <InputNumber style={w} value={v === undefined || v === '' ? null : Number(v)} placeholder={ph} addonAfter={f.unit} onChange={(x) => on(x === null ? '' : String(x))}
      formatter={(x) => (x === undefined || x === null || String(x) === '' ? '' : nf(Number(x)))} parser={(x) => Number((x ?? '').replace(/\./g, ''))} />
  )
  if (f.type === 'num') {
    const agg = f.role === 'MEASURE' && <Select style={{ width: 96, flex: 'none' }} value={c.agg ?? 'SUM'} onChange={(a) => set({ ...c, agg: a })} options={['SUM', 'COUNT', 'AVG', 'MIN', 'MAX'].map((a) => ({ value: a }))} aria-label="Hàm tổng hợp" />
    return <Flex gap={8}>{agg}{op === 'between'
      ? <>{numIn(c.v, (x) => set({ ...c, v: x }), 'Từ')}{numIn(c.v2, (x) => set({ ...c, v2: x }), 'Đến')}</>
      : numIn(c.v, (x) => set({ ...c, v: x }), 'Nhập số')}</Flex>
  }
  if (f.type === 'date') return m
    ? <DatePicker multiple maxTagCount="responsive" style={w} placeholder="Chọn ngày" format="DD/MM/YYYY" value={vs.map((d) => dayjs(d))} onChange={(ds: Dayjs[] | null) => set({ ...c, vs: (ds ?? []).map((d) => d.format('YYYY-MM-DD')) })} />
    : <DatePicker style={w} placeholder="Chọn ngày" format="DD/MM/YYYY" value={c.v && /^\d{4}-/.test(c.v) ? dayjs(c.v) : null} onChange={(d) => set({ ...c, v: d?.format('YYYY-MM-DD') ?? '' })} />
  if (f.type === 'month') return m
    ? <Select mode="multiple" style={w} placeholder="Chọn tháng" maxTagCount="responsive" value={vs} onChange={(x) => set({ ...c, vs: x })} options={MONTH_OPTS} />
    : <Select style={w} placeholder="Chọn tháng" value={c.v || undefined} onChange={(v) => set({ ...c, v })} options={MONTH_OPTS} />
  if (f.type === 'codes') return m
    ? <Codes f={f} vs={vs} set={(x) => set({ ...c, vs: x })} skus={skus} />
    : <Input value={c.v} onChange={(e) => set({ ...c, v: e.target.value })} placeholder="Nhập mã" />
  if (f.type === 'text') return m
    ? <Select mode="tags" style={w} tokenSeparators={SEP} placeholder="Gõ hoặc dán danh sách" maxTagCount="responsive" value={vs} onChange={(x) => set({ ...c, vs: x })} open={false} suffixIcon={null} />
    : <Input value={c.v} onChange={(e) => set({ ...c, v: e.target.value })} placeholder="Nhập giá trị" />
  const opts = (f.vals ?? []).map((v) => ({ value: v }))
  return m
    ? <Select mode="multiple" showSearch style={w} placeholder="Chọn giá trị" maxTagCount="responsive" value={vs} onChange={(x) => set({ ...c, vs: x })} options={opts} />
    : <Select showSearch style={w} placeholder="Chọn giá trị" value={c.v || undefined} onChange={(v) => set({ ...c, v })} options={opts} />
}


interface RuleProps { g: Group; c: Cond; i: number; set: (c: Cond) => void; del: () => void; skus: SkuSet[] }
function Rule({ g, c, i, set, del, skus }: RuleProps) {
  const f = fieldOf(g.src, c.f)
  const changeOp = (op: string) => {
    const was = multi(c.op), now = multi(op)
    set({ ...c, op, v: was && !now ? c.vs?.[0] ?? '' : c.v, v2: op === 'between' ? c.v2 : '', vs: !was && now ? (c.v ? [c.v] : []) : c.vs })
  }
  return (
    <div className="rule-row">
      <div className="rr-logic">
        {i === 0 ? <span className="faint" style={{ lineHeight: '36px' }}>Khi</span> : <Segmented block value={c.join ?? 'AND'} onChange={(v) => set({ ...c, join: v as 'AND' | 'OR' })} options={JOIN} />}
      </div>
      <div className="rr-field"><Select showSearch filterOption={filter} value={c.f} onChange={(v) => set({ ...defCond(g.src, fieldOf(g.src, v)), join: c.join })} options={fieldOptions(g.src)} aria-label="Field" style={{ width: '100%' }} /></div>
      <div className="rr-op"><Select value={c.op} onChange={changeOp} popupMatchSelectWidth={false} style={{ width: '100%' }} options={OPS_BY[f.type].map((o) => ({ value: o, label: <span className="mono">{OP_SYMBOL[o]}</span> }))} aria-label="Operator" /></div>
      <div className="rr-val"><Value f={f} c={c} set={set} skus={skus} /></div>
      <div className="rr-del"><Button type="text" icon={<CloseOutlined />} onClick={del} aria-label="Xóa điều kiện" /></div>
    </div>
  )
}

export interface Template { id: number; name: string; keys: number; groups: Group[]; sched: boolean }
interface Props { groups: Group[]; setGroups: (g: Group[]) => void; sources: string[]; skus: SkuSet[]; templates: Template[]; from: { id: number; name: string } | null; setFrom: (f: { id: number; name: string } | null) => void }
const shiftMonth = (m: string, d: number) => { const [y, mm] = m.split('-').map(Number); const t = y * 12 + (mm - 1) + d; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}` }
/** Dời mọi giá trị tháng trong các điều kiện. Tháng ra ngoài danh sách thì bỏ. */
function shiftMonths(groups: Group[], d: number): Group[] {
  return groups.map((g) => ({ ...g, conds: g.conds.map((c) => {
    if (fieldOf(g.src, c.f).type !== 'month') return c
    const sh = (m?: string) => (m ? shiftMonth(m, d) : m)
    return { ...c, v: sh(c.v), v2: sh(c.v2), vs: (c.vs ?? []).map((m) => shiftMonth(m, d)).filter((m) => MONTHS.includes(m)) }
  }) }))
}
/** Giống nền tảng: khối OR gồm nhiều nhóm AND. Mỗi nhóm là một nguồn dữ liệu hoặc một segment tĩnh đã có. */
export function RuleBuilder({ groups, setGroups, sources, skus, templates, from, setFrom }: Props) {
  const upd = (i: number, p: Partial<Group>) => setGroups(groups.map((g, j) => (j === i ? { ...g, ...p } : g)))
  const del = (gi: number) => { const n = groups.filter((_, j) => j !== gi); if (n[0]) n[0] = { ...n[0], join: undefined }; setGroups(n) }
  const blocks: number[][] = []
  groups.forEach((g, i) => { if (i === 0 || g.join === 'OR') blocks.push([i]); else blocks[blocks.length - 1].push(i) })
  const firstRule = (src: string, section?: string) => defCond(src, SRC[src].fields.find((x) => x.role !== 'KEY' && (!section || x.section === section))!)
  const mk = (key: string, join: 'AND' | 'OR'): Group => ({ src: key, mode: 'in', join, conds: [firstRule(key, key === 'sales' ? 'Danh mục sản phẩm' : undefined)] })
  const copyFrom = (id: number) => {
    const t = templates.find((x) => x.id === id); if (!t) return
    setGroups(JSON.parse(JSON.stringify(t.groups))); setFrom({ id: t.id, name: t.name })
  }
  const addAnd = (b: number, key: string) => { const at = blocks[b][blocks[b].length - 1] + 1; setGroups([...groups.slice(0, at), mk(key, 'AND'), ...groups.slice(at)]) }
  const addOr = (key: string) => setGroups([...groups, mk(key, groups.length ? 'OR' : 'AND')])
  const menu = (onPick: (k: string) => void) => ({
    items: [
      { type: 'group' as const, label: 'Nguồn dữ liệu', children: sources.map((k) => ({ key: k, label: SRC[k].name })) },
    ],
    onClick: (e: { key: string }) => onPick(e.key),
    style: { maxHeight: 320, overflowY: 'auto' as const },
  })

  if (!groups.length) return (
    <Card size="small" className="rb-block"><Flex align="center" justify="space-between" gap={12} wrap="wrap"><span className="faint">Chưa có điều kiện.</span>
      <Flex gap={8} wrap="wrap">
        <Select showSearch style={{ width: 300 }} placeholder="Bắt đầu từ segment có sẵn" value={undefined} onChange={copyFrom} optionFilterProp="label" popupMatchSelectWidth={false}
          options={templates.map((t) => ({ value: t.id, label: `#${t.id} ${t.name}`, search: `${t.id} ${t.name}` }))} filterOption={(i, o) => String((o as { search?: string })?.search ?? '').toLowerCase().includes(i.toLowerCase())} />
        <Dropdown trigger={['click']} menu={menu((k) => addOr(k))}><Button type="primary" icon={<PlusOutlined />}>Thêm nhóm mới</Button></Dropdown>
      </Flex></Flex></Card>
  )
  return (
    <Flex vertical gap={12}>
      {from && (
        <Alert type="info" showIcon style={{ alignItems: 'center' }} title={`Chép điều kiện từ #${from.id} ${from.name}. Sửa tự do, segment gốc không đổi.`}
          action={<Flex gap={6} wrap="wrap"><span className="small muted" style={{ alignSelf: 'center' }}>Dời tháng:</span><Button size="small" onClick={() => setGroups(shiftMonths(groups, -1))}>−1</Button><Button size="small" onClick={() => setGroups(shiftMonths(groups, 1))}>+1</Button><Button size="small" type="text" onClick={() => setFrom(null)}>Ẩn</Button></Flex>} />
      )}
      {blocks.map((ids, b) => (
        <div key={ids[0]}>
          {b > 0 && <Flex align="center" gap={10} style={{ margin: '0 0 12px' }}><div className="rb-line" /><span className="small mono" style={{ color: 'var(--blue)', fontWeight: 600 }}>OR</span><div className="rb-line" /></Flex>}
          <Card size="small" title={blocks.length > 1 ? `Khối ${b + 1}` : 'Điều kiện'} className="rb-block">
            {ids.map((gi, k) => {
              const g = groups[gi]
              return (
                <div key={gi}>
                  {k > 0 && <Flex align="center" gap={10} style={{ margin: '10px 0' }}><div className="rb-line" /><span className="faint small mono">AND</span><div className="rb-line" /></Flex>}
                  <div className="rb-group in">
                    <Flex gap={10} align="center" wrap="wrap" style={{ marginBottom: 6 }}>
                      <b style={{ fontWeight: 600 }}>{g.ref ? 'Segment đã có' : SRC[g.src].name}</b>
                      {g.ref && <span className="muted">#{g.ref.id} {g.ref.name}</span>}
                      <span style={{ flex: 1 }} />
                      <span className="faint small num">{nf(groupCount(g))} KH</span>
                      <Button danger type="text" onClick={() => del(gi)}>Xóa nhóm</Button>
                    </Flex>
                    {!g.ref && <>
                      {g.conds.map((c, ci) => <Rule key={ci} g={g} c={c} i={ci} skus={skus}
                        set={(n) => upd(gi, { conds: g.conds.map((x, j) => (j === ci ? n : x)) })} del={() => upd(gi, { conds: g.conds.filter((_, j) => j !== ci) })} />)}
                      <Flex gap={8} wrap="wrap" style={{ marginTop: 6 }}>
                        {g.src === 'sales'
                          ? <><Button icon={<PlusOutlined />} onClick={() => upd(gi, { conds: [...g.conds, firstRule('sales', 'Danh mục sản phẩm')] })}>Thêm điều kiện</Button><Button icon={<PlusOutlined />} onClick={() => upd(gi, { conds: [...g.conds, firstRule('sales', 'Mức doanh số')] })}>Thêm mức doanh số</Button></>
                          : <Button icon={<PlusOutlined />} onClick={() => upd(gi, { conds: [...g.conds, firstRule(g.src)] })}>Thêm điều kiện</Button>}
                      </Flex>
                    </>}
                  </div>
                </div>
              )
            })}
            <Dropdown trigger={['click']} menu={menu((key) => addAnd(b, key))}><Button icon={<PlusOutlined />} style={{ marginTop: 12 }}>Thêm nhóm AND</Button></Dropdown>
          </Card>
        </div>
      ))}
      <Dropdown trigger={['click']} menu={menu((k) => addOr(k))}><Button icon={<PlusOutlined />} style={{ alignSelf: 'flex-start' }}>Thêm khối OR</Button></Dropdown>
    </Flex>
  )
}
