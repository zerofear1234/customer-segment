import { useState } from 'react'
import { Button, Card, DatePicker, Dropdown, Flex, Input, InputNumber, Segmented, Select } from 'antd'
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
  if (op === 'null' || op === 'nnull') return <span className="faint" style={{ lineHeight: '36px' }}>Không cần giá trị</span>
  if (f.type === 'num') return op === 'between'
    ? <Flex gap={8}>{numIn(c.v, (x) => set({ ...c, v: x }), 'Từ')}{numIn(c.v2, (x) => set({ ...c, v2: x }), 'Đến')}</Flex>
    : numIn(c.v, (x) => set({ ...c, v: x }), 'Nhập số')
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

interface RuleProps { g: Group; c: Cond; i: number; set: (c: Cond) => void; del: () => void; skus: SkuSet[]; toggleNot: () => void }
function Rule({ g, c, i, set, del, skus, toggleNot }: RuleProps) {
  const f = fieldOf(g.src, c.f)
  const changeOp = (op: string) => {
    const was = multi(c.op), now = multi(op)
    set({ ...c, op, v: was && !now ? c.vs?.[0] ?? '' : c.v, v2: op === 'between' ? c.v2 : '', vs: !was && now ? (c.v ? [c.v] : []) : c.vs })
  }
  return (
    <div className="rule-row">
      <div className="rr-logic">
        {i === 0
          ? <Button type={g.mode === 'out' ? 'primary' : 'default'} danger={g.mode === 'out'} aria-pressed={g.mode === 'out'} title="NOT: loại các khách khớp nhóm điều kiện này" onClick={toggleNot} style={{ width: '100%' }}>NOT</Button>
          : <Segmented block value={c.join ?? 'AND'} onChange={(v) => set({ ...c, join: v as 'AND' | 'OR' })} options={JOIN} />}
      </div>
      <div className="rr-field"><Select showSearch filterOption={filter} value={c.f} onChange={(v) => set({ ...defCond(g.src, fieldOf(g.src, v)), join: c.join })} options={fieldOptions(g.src)} aria-label="Field" style={{ width: '100%' }} /></div>
      <div className="rr-op"><Select value={c.op} onChange={changeOp} popupMatchSelectWidth={false} style={{ width: '100%' }} options={OPS_BY[f.type].map((o) => ({ value: o, label: <span className="mono">{OP_SYMBOL[o]}</span> }))} aria-label="Operator" /></div>
      <div className="rr-val"><Value f={f} c={c} set={set} skus={skus} /></div>
      <div className="rr-del"><Button type="text" icon={<CloseOutlined />} onClick={del} aria-label="Xóa điều kiện" /></div>
    </div>
  )
}

/* ---------- Khối CTTB: tháng, cách kết hợp, mã phải tham gia, mã không được tham gia ---------- */
function CttbForm({ g, upd }: { g: Group; upd: (p: Partial<Group>) => void }) {
  const get = (f: string) => g.conds.find((c) => c.f === f)?.vs ?? []
  const put = (f: string, vs: string[]) => {
    const cur = { cttb_month: get('cttb_month'), cttb_in: get('cttb_in'), cttb_out: get('cttb_out'), [f]: vs }
    upd({ conds: (['cttb_month', 'cttb_in', 'cttb_out'] as const).filter((k) => cur[k].length).map((k) => ({ f: k, op: 'in', vs: cur[k], join: 'AND' as const })) })
  }
  const lab = (t: string) => <div className="small muted" style={{ marginBottom: 4 }}>{t}</div>
  return (
    <div className="cttb-form">
      <div>{lab('Tháng CTTB')}<Select mode="multiple" style={{ width: '100%' }} placeholder="Chọn tháng CTTB" maxTagCount="responsive" value={get('cttb_month')} onChange={(v) => put('cttb_month', v)} options={MONTH_OPTS} /></div>
      <div>{lab('Kết hợp tháng và mã CTTB')}<Segmented value={g.logic ?? 'AND'} onChange={(v) => upd({ logic: v as 'AND' | 'OR' })} options={JOIN} />
        <div className="faint small" style={{ marginTop: 4 }}>{(g.logic ?? 'AND') === 'AND' ? 'AND: thỏa cả tháng và mã.' : 'OR: thỏa tháng hoặc thỏa mã.'}</div></div>
      <div>{lab('Phải tham gia CTTB')}<Codes f={SRC.display.fields[2]} vs={get('cttb_in')} set={(v) => put('cttb_in', v)} /></div>
      <div>{lab('Không được tham gia CTTB')}<Codes f={SRC.display.fields[3]} vs={get('cttb_out')} set={(v) => put('cttb_out', v)} /></div>
    </div>
  )
}

const BLOCK_TITLE: Record<string, string> = { outlet: 'Cấu hình thông tin cơ bản', sales: 'Cấu hình doanh số', display: 'Cấu hình điều kiện CTTB' }
const firstField = (src: string, section?: string) => SRC[src].fields.find((x) => x.role !== 'KEY' && (!section || x.section === section))!

interface Props { groups: Group[]; setGroups: (g: Group[]) => void; sources: string[]; skus: SkuSet[] }
export function RuleBuilder({ groups, setGroups, sources, skus }: Props) {
  const order = (src: string) => sources.indexOf(src)
  const upd = (i: number, p: Partial<Group>) => setGroups(groups.map((g, j) => (j === i ? { ...g, ...p } : g)))
  /** Chèn nhóm mới vào cuối khối của nó, giữ thứ tự khối. */
  const insert = (g: Group) => {
    let at = 0
    groups.forEach((x, i) => { if (order(x.src) <= order(g.src)) at = i + 1 })
    setGroups([...groups.slice(0, at), g, ...groups.slice(at)])
  }
  const newRule = (src: string, section?: string) => defCond(src, firstField(src, section))
  const addRule = (gi: number, section?: string) => upd(gi, { conds: [...groups[gi].conds, newRule(groups[gi].src, section)] })
  const del = (gi: number) => setGroups(groups.filter((_, j) => j !== gi))

  return (
    <Flex vertical gap={12}>
      {sources.map((src, bi) => {
        const items = groups.map((g, gi) => ({ g, gi })).filter((x) => x.g.src === src)
        return (
          <div key={src}>
            {bi > 0 && <Flex align="center" gap={10} style={{ margin: '0 0 12px' }}><div className="rb-line" /><span className="faint small mono">AND</span><div className="rb-line" /></Flex>}
            <Card size="small" title={BLOCK_TITLE[src] ?? SRC[src].name} className="rb-block">
              {items.length === 0 && (
                <Flex align="center" justify="space-between" gap={12} wrap="wrap">
                  <span className="faint">Chưa có điều kiện.</span>
                  <Button icon={<PlusOutlined />} onClick={() => insert(src === 'display' ? { src, mode: 'in', conds: [], logic: 'AND' } : { src, mode: 'in', conds: [newRule(src, src === 'sales' ? 'Danh mục sản phẩm' : undefined)] })}>{src === 'display' ? 'Thêm cấu hình CTTB' : 'Thêm điều kiện'}</Button>
                </Flex>
              )}
              {items.map(({ g, gi }, k) => (
                <div key={gi}>
                  {k > 0 && <Flex align="center" gap={10} style={{ margin: '10px 0' }}><div className="rb-line" /><Segmented value={g.join ?? 'AND'} onChange={(v) => upd(gi, { join: v as 'AND' | 'OR' })} options={JOIN} /><div className="rb-line" /></Flex>}
                  <div className={`rb-group ${g.mode}`}>
                    <Flex gap={10} align="center" wrap="wrap" style={{ marginBottom: 6 }}>
                      <b style={{ fontWeight: 600 }}>Nhóm {k + 1}</b>
                      {g.mode === 'out' && <span className="faint small">Khách khớp nhóm này bị loại khỏi kết quả.</span>}
                      <span style={{ flex: 1 }} />
                      <span className="faint small num">{nf(groupCount(g))} KH</span>
                      <Button danger type="text" onClick={() => del(gi)}>Xóa nhóm</Button>
                    </Flex>
                    {src === 'display'
                      ? <CttbForm g={g} upd={(p) => upd(gi, p)} />
                      : <>
                        {g.conds.map((c, ci) => <Rule key={ci} g={g} c={c} i={ci} skus={skus} toggleNot={() => upd(gi, { mode: g.mode === 'out' ? 'in' : 'out' })}
                          set={(n) => upd(gi, { conds: g.conds.map((x, j) => (j === ci ? n : x)) })} del={() => upd(gi, { conds: g.conds.filter((_, j) => j !== ci) })} />)}
                        <Flex gap={8} wrap="wrap" style={{ marginTop: 6 }}>
                          {src === 'sales'
                            ? <><Button icon={<PlusOutlined />} onClick={() => addRule(gi, 'Danh mục sản phẩm')}>Thêm điều kiện sản phẩm</Button><Button icon={<PlusOutlined />} onClick={() => addRule(gi, 'Mức doanh số')}>Thêm mức doanh số</Button></>
                            : <Button icon={<PlusOutlined />} onClick={() => addRule(gi)}>Thêm điều kiện</Button>}
                        </Flex>
                      </>}
                  </div>
                </div>
              ))}
              {items.length > 0 && src !== 'display' && <Button icon={<PlusOutlined />} style={{ marginTop: 12 }} onClick={() => insert({ src, mode: 'in', join: 'AND', conds: [newRule(src, src === 'sales' ? 'Danh mục sản phẩm' : undefined)] })}>Thêm nhóm</Button>}
            </Card>
          </div>
        )
      })}
    </Flex>
  )
}
