import { format } from 'd3-format'

export type Role = 'KEY' | 'DIMENSION' | 'MEASURE'
export type FType = 'enum' | 'text' | 'codes' | 'num' | 'date' | 'month'
export interface Field { n: string; l: string; role: Role; type: FType; section: string; vals?: string[]; unit?: string; pending?: 'DA' | 'PMC' }
export interface Source { name: string; db: string; table: string; universe: number; fields: Field[] }
export interface Cond { f: string; op: string; v?: string; v2?: string; vs?: string[]; not?: boolean; join?: 'AND' | 'OR' }
/** mode 'out' = rule đầu của nhóm có NOT. join = quan hệ với nhóm trước trong cùng khối. logic = cách kết hợp tháng và mã (khối CTTB). */
export interface Group { src: string; mode: 'in' | 'out'; conds: Cond[]; join?: 'AND' | 'OR'; logic?: 'AND' | 'OR' }
export interface RunOut { n: string; s: 'ok' | 'bad'; m?: string }
export interface Run { kind: 'Tạo' | 'Làm mới'; at: string; status: 'ok' | 'bad'; keys: number; added: number; removed: number; dur: number; outs: RunOut[] }
export type SegStatus = 'ok' | 'wait' | 'off'
export type Lifecycle = 'đang dùng' | 'thử nghiệm' | 'ngừng'
export interface Segment {
  id: number; code: string; name: string; page: string; sched: boolean; cron: string; status: SegStatus
  approval: boolean; groups: Group[]; conns: ('AND' | 'OR')[]; outputs: string[]; keyType: string; owner: string; runs: Run[]
  trend: number[]; team: string; lifecycle: Lifecycle; tags: string[]; keys: number; skuScope?: SkuScope
}
export interface Output { name: string; topic: string; mode: 'Not allow' | 'Force'; tpl: string; batch: number }
export interface Conn { name: string; type: 'CLICKHOUSE' | 'KAFKA'; host: string; info: string }
export interface Page { name: string; ns: string; conn: string; status: 'ACTIVE' | 'DRAFT'; sources: string[]; users: string[]; outputs: Record<string, 'required' | 'optional'> }
export interface Namespace { code: string; keys: string[] }
export interface User { n: string; admin: boolean }
export interface SkuSet { n: string; v: string; codes: number; members?: string[] }

export const DATA_AS_OF = '17/12/2026 06:00'
export const UNIVERSE = 2_460_000
export const KAFKA_LIMIT = 1_048_576

export const MONTHS = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`)
export const SRC: Record<string, Source> = {
  outlet: {
    name: 'Thông tin cơ bản', db: 'gold_user_segmentation', table: 'g_user_segmentation_mart_vnm_outlet', universe: UNIVERSE,
    fields: [
      { n: 'customer_code', l: 'Mã KH (khóa)', role: 'KEY', type: 'codes', section: 'Thông tin cơ bản' },
      { n: 'region', l: 'Miền', role: 'DIMENSION', type: 'enum', section: 'Thông tin cơ bản', vals: ['MY', 'MB', 'MN', 'MT'] },
      { n: 'npp_code', l: 'NPP', role: 'DIMENSION', type: 'codes', section: 'Thông tin cơ bản' },
      { n: 'customer_type', l: 'Loại KH', role: 'DIMENSION', type: 'enum', section: 'Thông tin cơ bản', vals: ['Bán lẻ', 'Bán sỉ', 'Đại lý'] },
      { n: 'province', l: 'Tỉnh/thành phố', role: 'DIMENSION', type: 'enum', section: 'Thông tin cơ bản', vals: ['TP.HCM', 'Hà Nội', 'Đà Nẵng', 'Cần Thơ', 'Bình Dương', 'Đồng Nai', 'Hải Phòng', 'Nghệ An', 'Khánh Hòa', 'Lâm Đồng'] },
      { n: 'district', l: 'Quận/huyện', role: 'DIMENSION', type: 'codes', section: 'Thông tin cơ bản' },
      { n: 'ward', l: 'Phường/xã', role: 'DIMENSION', type: 'codes', section: 'Thông tin cơ bản' },
      { n: 'location_type', l: 'Loại vị trí', role: 'DIMENSION', type: 'enum', section: 'Thông tin cơ bản', vals: ['Mặt tiền', 'Trong chợ', 'Trong hẻm', 'Chuỗi cửa hàng'] },
      { n: 'created_date', l: 'Ngày tạo', role: 'DIMENSION', type: 'date', section: 'Thông tin cơ bản' },
      { n: 'tax_code', l: 'MST', role: 'DIMENSION', type: 'text', section: 'Thông tin cơ bản' },
      { n: 'freezer', l: 'Tủ đông', role: 'DIMENSION', type: 'enum', section: 'Thông tin cơ bản', vals: ['Có', 'Không'] },
      { n: 'cooler', l: 'Tủ mát', role: 'DIMENSION', type: 'enum', section: 'Thông tin cơ bản', vals: ['Có', 'Không'] },
      { n: 'mixed_cooler', l: 'Tủ hỗn hợp', role: 'DIMENSION', type: 'enum', section: 'Thông tin cơ bản', vals: ['Có', 'Không'] },
      { n: 'customer_code_f', l: 'Mã KH', role: 'DIMENSION', type: 'codes', section: 'Thông tin cơ bản' },
      { n: 'outlet_type', l: 'Loại hình KH', role: 'DIMENSION', type: 'enum', section: 'Thông tin cơ bản', vals: ['Kem Shop', 'Tạp hóa', 'Siêu thị mini'] },
    ],
  },
  sales: {
    name: 'Doanh số', db: 'gold_user_segmentation', table: 'g_user_segmentation_mart_vnm_outlet_converted_sales', universe: 1_550_000,
    fields: [
      { n: 'customer_code', l: 'Mã KH (khóa)', role: 'KEY', type: 'codes', section: 'Danh mục sản phẩm' },
      { n: 'period', l: 'Tháng', role: 'DIMENSION', type: 'month', section: 'Danh mục sản phẩm' },
      { n: 'industry', l: 'Ngành', role: 'DIMENSION', type: 'enum', section: 'Danh mục sản phẩm', vals: ['Kem', 'Sữa tươi', 'Sữa chua', 'Sữa bột', 'Sữa đặc'] },
      { n: 'product_group', l: 'Nhóm', role: 'DIMENSION', type: 'enum', section: 'Danh mục sản phẩm', vals: ['Kem hộp', 'Kem ly', 'Kem que', 'Sữa chua ăn', 'Sữa chua uống'] },
      { n: 'brand', l: 'Nhãn', role: 'DIMENSION', type: 'enum', section: 'Danh mục sản phẩm', vals: ['Delight', 'Vinamilk', 'Probi', 'Ông Thọ', 'Sữa đậu nành'] },
      { n: 'sku_code', l: 'SKU', role: 'DIMENSION', type: 'codes', section: 'Danh mục sản phẩm' },
      { n: 'revenue', l: 'Tổng doanh số', role: 'MEASURE', type: 'num', section: 'Mức doanh số', unit: 'VND' },
    ],
  },
  display: {
    name: 'CTTB', db: 'dm_pa_tracking', table: 'dms__bc_cmkh_transformed', universe: 480_000,
    fields: [
      { n: 'customer_code', l: 'Mã KH (khóa)', role: 'KEY', type: 'codes', section: 'CTTB' },
      { n: 'cttb_month', l: 'Tháng CTTB', role: 'DIMENSION', type: 'month', section: 'CTTB' },
      { n: 'cttb_in', l: 'Phải tham gia CTTB', role: 'DIMENSION', type: 'codes', section: 'CTTB' },
      { n: 'cttb_out', l: 'Không được tham gia CTTB', role: 'DIMENSION', type: 'codes', section: 'CTTB' },
    ],
  },
}
/** Tháng nội bộ 2026-09 hiển thị là T9/2026. */
export const monthLabel = (m?: string) => { const [y, mm] = (m ?? '').split('-'); return mm ? `T${Number(mm)}/${y}` : '?' }

/** Ký hiệu như Streamlit, giữ tiếng Anh. */
export const OP_SYMBOL: Record<string, string> = {
  eq: '==', neq: '!=', in: 'Any in', nin: 'Not in', null: 'Is null', nnull: 'Is not null',
  lt: '<', gt: '>', lte: '<=', gte: '>=', between: 'between',
}
const SET_OPS = ['eq', 'neq', 'in', 'nin', 'null', 'nnull']
export const OPS_BY: Record<FType, string[]> = {
  enum: SET_OPS, text: SET_OPS, codes: SET_OPS, date: SET_OPS, month: SET_OPS,
  num: ['eq', 'lt', 'gt', 'gte', 'lte', 'between'],
}
export const multi = (op: string) => op === 'in' || op === 'nin'
export const fieldOf = (src: string, n: string) => SRC[src].fields.find((f) => f.n === n)!
export const defCond = (_src: string, f: Field): Cond => ({ f: f.n, op: f.type === 'num' ? 'gte' : 'in', v: '', vs: [], join: 'AND' })
/** Rule đã đủ giá trị chưa. Trả về thông báo lỗi tiếng Việt hoặc rỗng. */
export function condError(c: Cond): string {
  if (c.op === 'null' || c.op === 'nnull') return ''
  if (multi(c.op)) return c.vs && c.vs.length ? '' : 'chọn ít nhất một giá trị'
  if (c.op === 'between') return c.v && c.v2 ? (Number(c.v) > Number(c.v2) ? 'khoảng bị ngược' : '') : 'khoảng chưa đủ hai đầu'
  return c.v !== undefined && c.v !== '' ? '' : 'nhập giá trị'
}
export function groupsError(groups: Group[]): string {
  if (!groups.some((g) => g.mode === 'in' && g.conds.length)) return 'Cần ít nhất một nhóm điều kiện không đặt NOT.'
  const name = (g: Group) => SRC[g.src].name
  for (const g of groups) {
    if (!g.conds.length) return `Khối ${name(g)} có nhóm chưa có điều kiện. Thêm điều kiện hoặc xóa nhóm.`
    if (g.src === 'display') {
      if (!g.conds.some((c) => c.f === 'cttb_month')) return 'CTTB: chọn tháng CTTB.'
      if (!g.conds.some((c) => c.f !== 'cttb_month')) return 'CTTB: chọn ít nhất một mã phải tham gia hoặc không được tham gia.'
    }
    for (let j = 0; j < g.conds.length; j++) { const e = condError(g.conds[j]); if (e) return `${name(g)}, điều kiện ${j + 1} (${fieldOf(g.src, g.conds[j].f).l}): ${e}.` }
  }
  return ''
}
/** Quan hệ của nhóm i với nhóm 'in' liền trước. Khác khối thì luôn AND. */
export function joinOf(groups: Group[], i: number): 'AND' | 'OR' {
  for (let p = i - 1; p >= 0; p--) if (groups[p].mode === 'in') return groups[p].src === groups[i].src ? groups[i].join ?? 'AND' : 'AND'
  return 'AND'
}

const KDL = Array.from({ length: 12 }, (_, i) => `KDL-${String(i + 1).padStart(3, '0')}`)
const KHL = Array.from({ length: 8 }, (_, i) => `KHL-${String(i + 1).padStart(3, '0')}`)
export const SKU_SET_MEMBERS: Record<string, string[]> = { 'Bộ Delight 12 SKU': KDL, 'Bộ Kem hộp lớn': KHL }
export const templateGroups = (): Group[] => [
  { src: 'outlet', mode: 'in', conds: [{ f: 'outlet_type', op: 'eq', v: 'Kem Shop' }, { f: 'region', op: 'eq', v: 'MY', join: 'AND' }] },
  { src: 'sales', mode: 'out', conds: [{ f: 'sku_code', op: 'in', vs: KDL }, { f: 'period', op: 'in', vs: ['2026-09'], join: 'AND' }] },
]

export const nf = (n: number) => Math.round(n).toLocaleString('vi-VN')
const si = format('.3~s')
/** Số gọn: 1,2 nghìn, 2,46 triệu */
export const nfc = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(2).replace('.', ',')} triệu` : n >= 1e4 ? `${(n / 1e3).toFixed(1).replace('.', ',')} nghìn` : nf(n))
export const bytes = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : b >= 1024 ? `${(b / 1024).toFixed(0)} KB` : `${b} B`)
export const siFmt = (n: number) => si(n)

const num = (v?: string) => Number(v ?? 0) || 0
/** Tỉ lệ ước tính của một điều kiện trên tập nguồn (giả lập). */
function fraction(g: Group, c: Cond): number {
  const f = fieldOf(g.src, c.f), U = SRC[g.src].universe
  if (condError(c)) return 1
  const n = (c.vs ?? []).length
  const neg = c.op === 'neq' || c.op === 'nin'
  let r: number
  if (c.op === 'null') r = 0.08
  else if (c.op === 'nnull') r = 0.92
  else if (c.f === 'outlet_type') r = c.op === 'eq' || c.op === 'neq' ? (c.v === 'Kem Shop' ? 0.3 : c.v === 'Tạp hóa' ? 0.5 : 0.2) : Math.min(0.9, 0.3 * Math.max(1, n))
  else if (c.f === 'region') r = c.op === 'eq' || c.op === 'neq' ? (c.v === 'MY' ? 0.35 : 0.22) : Math.min(0.95, (c.vs ?? []).reduce((a, x) => a + (x === 'MY' ? 0.35 : 0.22), 0))
  else if (c.f === 'sku_code') r = Math.min(0.5, (c.op === 'eq' || c.op === 'neq' ? 1 : n) * 5125 / U)
  else if (f.type === 'month') r = c.op === 'eq' || c.op === 'neq' ? 0.9 : (c.vs ?? []).includes('2026-09') || n > 3 ? 1 : 0.9
  else if (f.type === 'codes') r = Math.min(0.9, Math.max(1, c.op === 'eq' || c.op === 'neq' ? 1 : n) / U * (f.n === 'customer_code_f' ? 1 : 400))
  else if (f.type === 'date') r = c.op === 'eq' || c.op === 'neq' ? 0.01 : Math.min(0.5, 0.02 * Math.max(1, n))
  else if (f.type === 'num') {
    const ref = 2_000_000
    const x = Math.min(1, Math.max(0, num(c.v) / ref))
    r = c.op === 'between' ? Math.min(0.9, Math.max(0.05, Math.abs(num(c.v2) - num(c.v)) / ref)) : c.op === 'eq' ? 0.1 : c.op === 'lt' || c.op === 'lte' ? 0.05 + 0.9 * x : 0.95 - 0.9 * x
  }
  else if (f.type === 'enum' || f.type === 'text') r = c.op === 'eq' || c.op === 'neq' ? 0.25 : Math.min(0.9, 0.15 * Math.max(1, n))
  else r = 0.5
  return neg ? 1 - r : r
}
export function groupCount(g: Group): number {
  if (!g.conds.length) return 0
  let cur = fraction(g, g.conds[0])
  for (let i = 1; i < g.conds.length; i++) { const x = fraction(g, g.conds[i]); cur = g.conds[i].join === 'OR' ? cur + x - cur * x : cur * x }
  return Math.round(SRC[g.src].universe * cur)
}

const short = (a: string[], n = 3) => (a.length <= n ? a.join(', ') : `${a.slice(0, n).join(', ')} +${a.length - n}`)
const monthVi = (m?: string) => { const [y, mm] = (m ?? '').split('-'); return mm ? `tháng ${Number(mm)}/${y}` : '?' }
const dateVi = (d?: string) => { const [y, m, dd] = (d ?? '').split('-'); return dd ? `${dd}/${m}/${y}` : '?' }
/** Dòng rule dạng ký hiệu, giống Streamlit: tên field tiếng Việt, toán tử tiếng Anh. */
export function ruleText(g: Group, c: Cond): string {
  const f = fieldOf(g.src, c.f)
  const sym = OP_SYMBOL[c.op]
  const nv = (x?: string) => (f.type === 'num' ? nf(num(x)) : f.type === 'month' ? monthLabel(x) : x || '?')
  let v = ''
  if (multi(c.op)) v = `[${(c.vs ?? []).length ? short(f.type === 'month' ? (c.vs ?? []).map(monthLabel) : f.type === 'date' ? (c.vs ?? []).map(dateVi) : c.vs ?? []) : '?'}]`
  else if (c.op === 'between') v = `${nv(c.v)} .. ${nv(c.v2)}`
  else if (c.op !== 'null' && c.op !== 'nnull') v = f.type === 'date' ? dateVi(c.v) : nv(c.v)
  return `${f.l} ${sym}${v ? ' ' + v : ''}`.trim()
}

/* ================= Diễn giải tiếng Việt cho người đọc ================= */
export type Part = { text: string; kind?: 'em' | 's' | 'b' }
const shortVi = (a: string[], n = 3) => (a.length === 0 ? '?' : a.length <= n ? a.join(', ') : `${a.slice(0, n).join(', ')} và ${a.length - n} mã khác`)
const skuVi = (a: string[]) => (a.length <= 3 ? `SKU ${a.join(', ') || '?'}` : `${a.length} SKU (${a.slice(0, 3).join(', ')}…)`)
const orVals = (a: string[]) => (a.length === 0 ? '?' : a.length === 1 ? a[0] : a.length <= 4 ? `${a.slice(0, -1).join(', ')} hoặc ${a[a.length - 1]}` : `${a.slice(0, 3).join(', ')} hoặc ${a.length - 3} giá trị khác`)
const vals = (c: Cond) => shortVi(c.vs ?? [], 4)
const cmpVi = (c: Cond, f: Field, unit: string, fmt: (x?: string) => string) => {
  const u = unit ? ` ${unit}` : ''
  switch (c.op) {
    case 'gt': return `lớn hơn ${fmt(c.v)}${u}`
    case 'gte': return `từ ${fmt(c.v)}${u} trở lên`
    case 'lt': return `nhỏ hơn ${fmt(c.v)}${u}`
    case 'lte': return `tối đa ${fmt(c.v)}${u}`
    case 'between': return `trong khoảng ${fmt(c.v)} đến ${fmt(c.v2)}${u}`
    default: return `bằng ${fmt(c.v)}${u}`
  }
}
const FIELD_VI: Record<string, { noun: string; verb: 'thuộc' | 'ở' | 'có' }> = {
  region: { noun: 'miền', verb: 'thuộc' }, province: { noun: 'tỉnh/thành phố', verb: 'ở' }, district: { noun: 'quận/huyện', verb: 'ở' }, ward: { noun: 'phường/xã', verb: 'ở' },
  npp_code: { noun: 'NPP', verb: 'thuộc' }, location_type: { noun: 'loại vị trí', verb: 'có' }, customer_type: { noun: 'loại KH', verb: 'có' }, outlet_type: { noun: 'loại hình KH', verb: 'có' },
}
const EQUIP_VI: Record<string, string> = { freezer: 'tủ đông', cooler: 'tủ mát', mixed_cooler: 'tủ hỗn hợp' }
/** Câu tiếng Việt cho một rule. */
export function condPhrase(g: Group, c: Cond): string {
  const f = fieldOf(g.src, c.f)
  const fm = FIELD_VI[c.f]
  const isNeg = c.op === 'neq' || c.op === 'nin'
  if (c.op === 'null') return fm ? `chưa có ${fm.noun}` : `chưa có ${f.l}`
  if (c.op === 'nnull') return fm ? `đã có ${fm.noun}` : `đã có ${f.l}`
  if (fm) {
    const v = c.op === 'eq' || c.op === 'neq' ? c.v || '?' : isNeg ? vals(c) : orVals(c.vs ?? [])
    const base = fm.verb === 'có' ? `có ${fm.noun} là ${v}` : `${fm.verb} ${fm.noun} ${v}`
    return isNeg ? `không ${base}` : base
  }
  switch (c.f) {
    case 'customer_code_f': return `${isNeg ? 'không nằm' : 'nằm'} trong danh sách ${c.op === 'eq' || c.op === 'neq' ? 1 : (c.vs ?? []).length} mã khách hàng`
    case 'tax_code': return c.op === 'eq' || c.op === 'neq' ? `${isNeg ? 'không có' : 'có'} MST là ${c.v || '?'}` : `${isNeg ? 'không có' : 'có'} MST thuộc ${vals(c)}`
    case 'created_date': {
      const d = c.op === 'eq' || c.op === 'neq' ? dateVi(c.v) : (c.vs ?? []).map(dateVi).join(', ') || '?'
      return `${isNeg ? 'không được' : 'được'} tạo ngày ${d}`
    }
    case 'freezer': case 'cooler': case 'mixed_cooler': {
      const val = c.op === 'eq' || c.op === 'neq' ? c.v : (c.vs ?? [])[0]
      const has = (val === 'Có') !== isNeg
      return `${has ? 'có' : 'không có'} ${EQUIP_VI[c.f]}`
    }
    case 'period': case 'cttb_month': {
      const ms = c.op === 'eq' || c.op === 'neq' ? [c.v] : c.vs ?? []
      return `${isNeg ? 'ngoài ' : 'trong '}${ms.map(monthVi).join(', ') || '?'}`
    }
    case 'industry': return `${isNeg ? 'ngoài ' : ''}ngành ${c.op === 'eq' || c.op === 'neq' ? c.v || '?' : vals(c)}`
    case 'product_group': return `${isNeg ? 'ngoài ' : ''}nhóm ${c.op === 'eq' || c.op === 'neq' ? c.v || '?' : vals(c)}`
    case 'brand': return `${isNeg ? 'ngoài ' : ''}nhãn ${c.op === 'eq' || c.op === 'neq' ? c.v || '?' : vals(c)}`
    case 'sku_code': return `${isNeg ? 'ngoài ' : ''}${c.op === 'eq' || c.op === 'neq' ? `SKU ${c.v || '?'}` : skuVi(c.vs ?? [])}`
    case 'revenue': return `tổng doanh số ${cmpVi(c, f, 'đ', (x) => nf(num(x)))}`
    case 'cttb_in': return `tham gia CTTB ${shortVi(c.vs ?? [], 3)}`
    case 'cttb_out': return `không tham gia CTTB ${shortVi(c.vs ?? [], 3)}`
    default: return `${f.l} ${OP_SYMBOL[c.op]} ${c.vs?.length ? vals(c) : c.v ?? '?'}`
  }
}
const SALES_DIM = ['sku_code', 'brand', 'product_group', 'industry', 'period']
/** Câu tiếng Việt cho cả một nhóm điều kiện (không có chủ ngữ). */
export function groupPhrase(g: Group): string {
  if (!g.conds.length) return '(chưa có điều kiện)'
  if (g.src === 'sales') {
    const dims = g.conds.filter((c) => SALES_DIM.includes(c.f)).sort((a, b) => SALES_DIM.indexOf(a.f) - SALES_DIM.indexOf(b.f)).map((c) => condPhrase(g, c))
    const ms = g.conds.filter((c) => !SALES_DIM.includes(c.f)).map((c) => condPhrase(g, c))
    return dims.length ? `đã mua ${dims.join(' ')}${ms.length ? `, ${ms.join(' và ')}` : ''}` : `có ${ms.join(' và ')}`
  }
  if (g.src === 'display') {
    const m = g.conds.filter((c) => c.f === 'cttb_month').map((c) => condPhrase(g, c)); const r = g.conds.filter((c) => c.f !== 'cttb_month').map((c) => condPhrase(g, c))
    const codes = r.join(' và ') || 'có CTTB'
    return m.length ? (g.logic === 'OR' ? `${codes}, hoặc có CTTB ${m.join(' ')}` : `${codes} ${m.join(' ')}`) : codes
  }
  // Gộp các điều kiện OR liền nhau cùng một field (== hoặc Any in) thành một.
  const cs: Cond[] = []
  g.conds.forEach((c, i) => {
    const p = cs[cs.length - 1]
    const pos = (x: Cond) => x.op === 'eq' || x.op === 'in'
    if (i && c.join === 'OR' && p && p.f === c.f && pos(p) && pos(c)) cs[cs.length - 1] = { ...p, op: 'in', vs: [...new Set([...(p.op === 'eq' ? [p.v ?? ''] : p.vs ?? []), ...(c.op === 'eq' ? [c.v ?? ''] : c.vs ?? [])])] }
    else cs.push(c)
  })
  // Đọc từ trái sang phải. Khi đổi từ AND sang OR (hoặc ngược lại) thì đóng ngoặc phần đã gom.
  let acc = condPhrase(g, cs[0]); let prev = ''
  cs.slice(1).forEach((c) => { const op = c.join === 'OR' ? ' hoặc ' : ' và '; if (prev && prev !== op) acc = `(${acc})`; acc += op + condPhrase(g, c); prev = op })
  return acc
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const describeGroup = (g: Group) => groupPhrase(g)
export function sentenceParts(groups: Group[], _conns?: ('AND' | 'OR')[]): Part[] {
  groups = groups.map((g) => ({ ...g, conds: g.conds.filter((c) => !condError(c)) }))
  const ins = groups.map((g, i) => ({ g, i })).filter((x) => x.g.mode === 'in' && x.g.conds.length)
  const outs = groups.filter((g) => g.mode === 'out' && g.conds.length)
  if (!ins.length) return [{ text: 'Chưa có điều kiện nào. Thêm một điều kiện để bắt đầu.' }]
  const p: Part[] = [{ text: 'Lấy khách hàng ' }]
  ins.forEach((x, k) => {
    if (k) p.push({ text: joinOf(groups, x.i) === 'OR' ? ', hoặc ' : ', đồng thời ' })
    p.push({ text: groupPhrase(x.g), kind: 'em' })
  })
  if (outs.length) {
    p.push({ text: '. Bỏ những khách ' })
    outs.forEach((g, k) => { if (k) p.push({ text: ', hoặc ' }); p.push({ text: groupPhrase(g), kind: 's' }) })
  }
  p.push({ text: '.' })
  return p
}

export interface Step { l: string; n: number; g?: number; out?: boolean }
export interface Estimate { steps: Step[]; final: number; verify: number; ok: number; groups: number[]; excluded: number; scope: number }
export function estimate(groups: Group[], _conns?: ('AND' | 'OR')[]): Estimate {
  const steps: Step[] = [{ l: 'Toàn bộ điểm bán toàn quốc', n: UNIVERSE }]
  let cur: number | null = null
  const per: number[] = []
  groups.forEach((g, i) => {
    if (!g.conds.length) { per.push(0); return }
    let c = groupCount(g)
    if (g.mode === 'out') c = Math.min(c, Math.round((cur === null ? UNIVERSE : cur) * 0.4))
    per.push(c)
    if (g.mode === 'in') {
      cur = cur === null ? c : Math.round(joinOf(groups, i) === 'OR' ? cur + c * 0.2 : cur * 0.7)
      steps.push({ l: i ? `${joinOf(groups, i) === 'OR' ? 'Hoặc' : 'Và'}: ${groupPhrase(g)}` : cap(`khách hàng ${groupPhrase(g)}`), n: cur, g: c })
    } else {
      cur = Math.max(0, (cur === null ? UNIVERSE : cur) - c)
      steps.push({ l: `Bỏ khách ${groupPhrase(g)}`, n: cur, g: c, out: true })
    }
  })
  const final = cur ?? 0
  const verify = Math.round(final * 0.0523)
  const firstIn = steps.find((s) => !s.out && s.g !== undefined)
  const scope = Math.max(final, firstIn?.n ?? final)
  return { steps, final, verify, ok: final - verify, groups: per, excluded: Math.max(0, scope - final), scope }
}


const pad2 = (n: number) => String(n).padStart(2, '0')
export interface Cron { min: number; hour: number; dom: number | null; dow: number | null }
export function parseCron(c: string): Cron | null {
  const f = c.trim().split(/\s+/); if (f.length !== 5) return null
  const min = Number(f[0]), hour = Number(f[1]); if (!Number.isInteger(min) || !Number.isInteger(hour) || min < 0 || min > 59 || hour < 0 || hour > 23) return null
  return { min, hour, dom: f[2] === '*' ? null : Number(f[2]), dow: f[4] === '*' ? null : (Number(f[4]) + 6) % 7 }
}
const DOW = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật']
export const cronText = (c: string) => {
  const p = parseCron(c); if (!p) return 'Lịch tùy chỉnh'
  const t = `${pad2(p.hour)}:${pad2(p.min)}`
  return p.dom !== null ? `Ngày ${p.dom} hằng tháng ${t}` : p.dow !== null ? `${DOW[p.dow]} hằng tuần ${t}` : `Hằng ngày ${t}`
}

/* ================= Bộ dữ liệu điểm bán lớn, sinh theo công thức ================= */
export type RowSt = 'ok' | 'warn' | 'bad'
export const OUTLET_LABEL = { ok: 'Đủ điều kiện', warn: 'Cần xác minh', bad: 'Loại' } as const
export interface RowCtx { N: number; ok: number; verify: number; A: number; B: number; invA: number; badWhy: string }
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
function modInv(a: number, m: number): number {
  let [r0, r1] = [BigInt(m), BigInt(a % m)]; let [t0, t1] = [0n, 1n]
  while (r1) { const q = r0 / r1;[r0, r1] = [r1, r0 - q * r1];[t0, t1] = [t1, t0 - q * t1] }
  return Number(((t0 % BigInt(m)) + BigInt(m)) % BigInt(m))
}
export function rowCtx(e: Estimate, badWhy: string): RowCtx {
  const N = Math.max(1, e.ok + e.verify + e.excluded)
  let A = 1_000_003; while (gcd(A, N) !== 1) A += 2
  return { N, ok: e.ok, verify: e.verify, A, B: 7919 % N, invA: modInv(A, N), badWhy }
}
const perm = (c: RowCtx, i: number) => (i * c.A + c.B) % c.N
const REGS = ['MY', 'MB', 'MN', 'MT']
const N1 = ['Kem', 'Tạp hóa', 'Cửa hàng', 'Đại lý', 'Quầy']
const N2 = ['Cô Lan', 'Hồng Nhung', 'Minh Tâm', 'Phước Thịnh', 'Thanh Hà', 'Hai Lúa', 'Út Hiền', 'Bảy Hòa', 'Kim Ngân', 'Tám Đức', 'Năm Sáu', 'Ngọc Anh', 'Thu Hương', 'Văn Phát']
const WARN = ['Có 2 mã gốc, giao dịch nằm ở mã cũ', 'Chưa có dữ liệu kỳ gần nhất (chưa đồng bộ)', 'Mã tạo trong kỳ, chưa đủ lịch sử']
export interface Row { pos: number; code: string; name: string; st: RowSt; why: string }
export function rowAt(c: RowCtx, i: number): Row {
  const x = perm(c, i)
  const st: RowSt = x < c.ok ? 'ok' : x < c.ok + c.verify ? 'warn' : 'bad'
  return {
    pos: i, st, code: `${REGS[x % 4]}-${String(x).padStart(7, '0')}`,
    name: `${N1[x % N1.length]} ${N2[(x * 7) % N2.length]} ${(x % 97) + 1}`,
    why: st === 'ok' ? 'Thỏa mọi điều kiện' : st === 'warn' ? WARN[x % 3] : c.badWhy,
  }
}
const cache = new Map<string, Int32Array>()
export function positionsOf(c: RowCtx, st: RowSt): Int32Array {
  const key = `${c.N}|${c.A}|${c.ok}|${c.verify}|${st}`
  const hit = cache.get(key); if (hit) return hit
  const lo = st === 'ok' ? 0 : st === 'warn' ? c.ok : c.ok + c.verify
  const hi = st === 'ok' ? c.ok : st === 'warn' ? c.ok + c.verify : c.N
  const out = new Int32Array(hi - lo); let k = 0
  for (let i = 0; i < c.N; i++) { const x = perm(c, i); if (x >= lo && x < hi) out[k++] = i }
  if (cache.size > 8) cache.delete(cache.keys().next().value as string)
  cache.set(key, out); return out
}
/** Tìm vị trí của mã điểm bán (dạng MY-0001234) trong dãy. Trả -1 nếu không có. */
export function posOfCode(c: RowCtx, code: string): number {
  const m = /^(?:[A-Z]{2}-)?(\d{1,7})$/i.exec(code.trim()); if (!m) return -1
  const x = Number(m[1]); if (x >= c.N) return -1
  if (/^[A-Z]{2}-/i.test(code.trim()) && REGS[x % 4] !== code.trim().slice(0, 2).toUpperCase()) return -1
  return Number((BigInt(((x - c.B) % c.N + c.N) % c.N) * BigInt(c.invA)) % BigInt(c.N))
}

/* ================= Template output và kích thước tin nhắn ================= */
export const VARS = ['segment_code', 'segment_name', 'tenant_id', 'namespace', 'key_list', 'in_key_list', 'out_key_list', 'key_bitmap', 'in_key_bitmap', 'out_key_bitmap']
export function validateTpl(t: string): string {
  const re = /\{\{([^}]*)\}\}/g
  let m: RegExpExecArray | null
  while ((m = re.exec(t))) {
    if (!/^ [a-z_]+ $/.test(m[1])) return `Placeholder phải viết đúng dạng {{ tên }}, có một dấu cách mỗi bên (gặp "{{${m[1]}}}").`
    if (!VARS.includes(m[1].trim())) return `Biến "${m[1].trim()}" không tồn tại.`
  }
  for (const s of t.match(/"(?:[^"\\]|\\.)*"/g) ?? []) {
    if (s.includes('{{') && !/^"\{\{ [a-z_]+ \}\}"$/.test(s)) return `Biến phải là toàn bộ giá trị, không ghép với chữ khác (${s}).`
  }
  try {
    const j = JSON.parse(t.replace(/\{\{ [a-z_]+ \}\}/g, 'null'))
    if (typeof j !== 'object' || Array.isArray(j) || !j) return 'Template phải là một đối tượng JSON.'
  } catch { return 'Template không phải JSON hợp lệ.' }
  if (t.length > 5000) return 'Template tối đa 5000 ký tự.'
  return ''
}
const SAMPLE: Record<string, string> = {
  segment_code: '"SEG-GT-000001"',
  segment_name: '"Chua_PSDS_Bo_Kem_Delight_T9"', tenant_id: '"vnm"', namespace: '"SFA_GT"',
  key_list: '["MY-0012001","MY-0034002","…"]', in_key_list: '["MY-0012001","MY-0034002","…"]', out_key_list: '[]',
  key_bitmap: '"OjAAAAEAAAAAAAEAEAAAAA…"', in_key_bitmap: '"OjAAAAEAAAAAAAEAEAAAAA…"', out_key_bitmap: '""',
}
export const renderTpl = (t: string) => t.replace(/"?\{\{ ([a-z_]+) \}\}"?/g, (_a, n) => SAMPLE[n])
/** Ước tính kích thước một tin nhắn Kafka: mỗi mã khoảng 14 byte trong danh sách, khoảng 0,5 byte trong bitmap.
 *  batch > 0: tách danh sách thành nhiều tin, mỗi tin tối đa batch mã (đề xuất, bitmap không tách được). */
export function msgSize(tpl: string, keys: number, batch = 0) {
  const list = /\{\{ (key_list|in_key_list) \}\}/.test(tpl)
  const bmp = /\{\{ (key_bitmap|in_key_bitmap) \}\}/.test(tpl)
  const per = list && batch > 0 ? Math.min(keys, batch) : keys
  const b = 400 + (list ? per * 14 : 0) + (bmp ? Math.round(per * 0.5) : 0)
  return { bytes: b, over: b > KAFKA_LIMIT, uses: list ? 'list' : bmp ? 'bitmap' : 'none', messages: list && batch > 0 ? Math.ceil(keys / batch) : 1 } as const
}

/* ================= Dữ liệu mẫu ================= */
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const pad = (n: number) => String(n).padStart(2, '0')
const fmtDate = (d: Date) => `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`
const keysOf = (g: Group[], c: ('AND' | 'OR')[] = []) => estimate(g, c).final

const run = (o: Partial<Run> & Pick<Run, 'at' | 'keys' | 'added' | 'removed'>): Run => ({ kind: 'Tạo', status: 'ok', dur: 38, outs: [], ...o })
const TEAMS = ['Marketing GT', 'Trade Marketing', 'CRM', 'D2C', 'B2C', 'Loyalty']
const TAGS = ['CTKM', 'Kem', 'Sữa tươi', 'Sữa chua', 'Điểm bán mới', 'Rủi ro rời bỏ', 'Tăng trưởng', 'Giá trị cao', 'Theo mùa']
const PREFIX = ['Chua_PSDS', 'Mua_it', 'Moi_90_ngay', 'Giam_2_ky', 'Gia_tri_cao', 'Roi_bo', 'Tang_truong', 'Kem_hop_lon', 'Sua_chua_hu', 'Sua_tuoi_tiet_trung', 'Theo_mua', 'Doi_tac_vang']
const OUT_NAMES = ['PMC · tệp khách hàng', 'Loyalty · nhóm khách hàng']

function ruleSet(k: number): { g: Group[]; c: ('AND' | 'OR')[] } {
  const types = ['Kem Shop', 'Tạp hóa', 'Siêu thị mini'], regs = ['MY', 'MB', 'MN', 'MT'], pers = ['2026-07', '2026-08', '2026-09', '2026-10']
  const t = types[k % 3], r = regs[k % 4], p = pers[k % 4]
  switch (k % 7) {
    case 0: return { g: [{ src: 'outlet', mode: 'in', conds: [{ f: 'outlet_type', op: 'eq', v: t }, { f: 'region', op: 'eq', v: r }] }], c: [] }
    case 1: return { g: [{ src: 'sales', mode: 'in', conds: [{ f: 'revenue', op: 'lt', v: String(200000 + 50000 * (k % 8)) }] }], c: [] }
    case 2: return { g: [{ src: 'sales', mode: 'in', conds: [{ f: 'industry', op: 'in', vs: [k % 2 ? 'Kem' : 'Sữa chua'] }, { f: 'period', op: 'in', vs: [p], join: 'AND' }] }], c: [] }
    case 3: return { g: [{ src: 'outlet', mode: 'in', conds: [{ f: 'customer_type', op: 'eq', v: ['Bán lẻ', 'Bán sỉ', 'Đại lý'][k % 3] }, { f: 'region', op: 'neq', v: r, join: 'AND' }] }], c: [] }
    case 4: return { g: [{ src: 'outlet', mode: 'in', conds: [{ f: 'region', op: 'eq', v: r }] }, { src: 'sales', mode: 'out', conds: [{ f: 'sku_code', op: 'in', vs: k % 2 ? KHL : KDL }] }], c: [] }
    case 5: return { g: [{ src: 'outlet', mode: 'in', conds: [{ f: 'outlet_type', op: 'eq', v: t }] }, { src: 'sales', mode: 'in', conds: [{ f: 'revenue', op: 'gt', v: String(500000 + 100000 * (k % 5)) }], join: 'OR' }], c: [] }
    default: return { g: [{ src: 'outlet', mode: 'in', conds: [{ f: 'outlet_type', op: 'eq', v: t }] }, { src: 'sales', mode: 'out', conds: [{ f: 'period', op: 'in', vs: [p] }] }], c: [] }
  }
}

function genRuns(rand: () => number, keys: number, sched: boolean, outs: string[]): Run[] {
  const n = 12 + Math.floor(rand() * 26)
  const runs: Run[] = []
  let cur = keys
  for (let i = 0; i < n; i++) {
    const d = new Date(Date.UTC(2026, 11, 17, 6, 0) - i * (sched ? 7 : 3 + Math.floor(rand() * 5)) * 86400000)
    const last = i === n - 1
    const delta = Math.round(cur * (rand() * 0.04 - 0.015))
    const added = last ? cur : Math.max(0, delta > 0 ? delta + Math.round(cur * 0.005) : Math.round(cur * 0.004))
    const removed = last ? 0 : Math.max(0, added - delta)
    const bad = rand() < 0.03
    const kind: Run['kind'] = last ? 'Tạo' : sched ? 'Làm mới' : 'Làm mới'
    runs.push({
      kind, at: fmtDate(d), status: bad ? 'bad' : 'ok', keys: cur, added, removed, dur: 20 + Math.floor(rand() * 90),
      outs: kind === 'Tạo' ? outs.map((o) => (rand() < 0.1 ? { n: o, s: 'bad' as const, m: 'Tin nhắn vượt giới hạn kích thước Kafka' } : { n: o, s: 'ok' as const })) : [],
    })
    cur = Math.max(1000, cur - delta)
  }
  return runs
}

function genSegments(count: number): Segment[] {
  const rand = rng(20261217)
  const out: Segment[] = []
  for (let k = 0; k < count; k++) {
    const { g, c } = ruleSet(k)
    const keys = keysOf(g, c)
    const sched = rand() < 0.35
    const outputs = rand() < 0.5 ? [OUT_NAMES[0]] : [...OUT_NAMES]
    const team = TEAMS[Math.floor(rand() * TEAMS.length)]
    const lifecycle: Lifecycle = rand() < 0.12 ? 'ngừng' : rand() < 0.2 ? 'thử nghiệm' : 'đang dùng'
    const tags = [TAGS[Math.floor(rand() * TAGS.length)], TAGS[Math.floor(rand() * TAGS.length)]].filter((x, i, a) => a.indexOf(x) === i)
    out.push({
      id: 100 + k, code: `SEG-GT-${String(4 + k).padStart(6, '0')}`, name: `${PREFIX[k % PREFIX.length]}_${String(k + 1).padStart(3, '0')}`, page: 'SFA_GT_Marketing', sched, cron: sched ? ['0 6 * * *', '0 6 * * 1', '0 6 1 * *'][k % 3] : '',
      status: lifecycle === 'thử nghiệm' ? 'off' : 'ok', approval: false, groups: g, conns: c, outputs, keyType: 'customer_code',
      owner: ['Nguyễn An', 'Trần Bình', 'Lê Chi', 'Phạm Dũng'][k % 4], team, lifecycle, tags, keys,
      trend: Array.from({ length: 12 }, (_, i) => Math.round(keys * (0.82 + 0.18 * (i / 11) + (rand() - 0.5) * 0.03))),
      runs: genRuns(rand, keys, sched, outputs),
    })
  }
  return out
}

const t1 = templateGroups()
const k1 = keysOf(t1)
const g2: Group[] = [{ src: 'sales', mode: 'in', conds: [{ f: 'revenue', op: 'lt', v: '400000' }] }]
const g3: Group[] = [{ src: 'outlet', mode: 'in', conds: [{ f: 'outlet_type', op: 'eq', v: 'Kem Shop' }, { f: 'region', op: 'eq', v: 'MN', join: 'AND' }] }]
const k2 = keysOf(g2), k3 = keysOf(g3)
const tr = (k: number) => [0.86, 0.89, 0.93, 0.96, 0.99, 1].map((x) => Math.round(k * x))

export const seed = {
  ns: [{ code: 'SFA_GT', keys: ['customer_code', 'original_customer_code'] }, { code: 'SFA_MT', keys: ['customer_code'] }] as Namespace[],
  conns: [
    { name: 'ch-gold', type: 'CLICKHOUSE', host: 'clickhouse.data.vnm.internal', info: 'Bảng key mapping: key_mapping.customer_key_map · DB segment: segment_db' },
    { name: 'kafka-pmc', type: 'KAFKA', host: 'kafka.data.vnm.internal:9092', info: 'Đã kiểm tra kết nối khi lưu' },
  ] as Conn[],
  outs: [
    { name: 'PMC · tệp khách hàng', topic: 'PMC_UPSERT_SEGMENT_EVENT', mode: 'Not allow', batch: 5000, tpl: '{\n  "segmentCode": "{{ segment_code }}",\n  "tntInstId": "{{ tenant_id }}",\n  "createdBy": "segmentation",\n  "values": {{ in_key_list }},\n  "removalValues": {{ out_key_list }}\n}' },
    { name: 'Loyalty · nhóm khách hàng', topic: 'loyalty.segment.keys', mode: 'Force', batch: 0, tpl: '{\n  "segment_name": "{{ segment_name }}",\n  "key_list": {{ key_list }}\n}' },
  ] as Output[],
  pages: [
    { name: 'SFA_GT_Marketing', ns: 'SFA_GT', conn: 'ch-gold', status: 'ACTIVE', sources: ['outlet', 'sales', 'display'], users: ['Nguyễn An', 'Trần Bình', 'Lê Chi', 'Phạm Dũng'], outputs: { 'PMC · tệp khách hàng': 'required', 'Loyalty · nhóm khách hàng': 'optional' } },
    { name: 'SFA_GT_Trade', ns: 'SFA_GT', conn: 'ch-gold', status: 'DRAFT', sources: [], users: [], outputs: {} },
  ] as Page[],
  users: [{ n: 'Nguyễn An', admin: true }, { n: 'Trần Bình', admin: false }, { n: 'Lê Chi', admin: false }, { n: 'Phạm Dũng', admin: false }, { n: 'Hoàng Em', admin: false }] as User[],
  skus: [{ n: 'Bộ Delight 12 SKU', v: 'v2', codes: 12, members: KDL }, { n: 'Bộ Kem hộp lớn', v: 'v1', codes: 8, members: KHL }] as SkuSet[],
  segs: [
    { id: 1, code: 'SEG-GT-000001', name: 'Chua_PSDS_Bo_Kem_Delight_T9', page: 'SFA_GT_Marketing', sched: false, cron: '', status: 'wait', approval: true, groups: t1, conns: [], outputs: ['PMC · tệp khách hàng'], keyType: 'customer_code', owner: 'Nguyễn An', team: 'Marketing GT', lifecycle: 'đang dùng', tags: ['CTKM', 'Kem'], keys: k1, skuScope: { mode: 'sets', sets: ['Bộ Delight 12 SKU'], codes: [] },
      trend: tr(k1), runs: [run({ at: '17/12/2026 06:12', keys: k1, added: k1, removed: 0, dur: 74 }), run({ kind: 'Làm mới', at: '10/12/2026 06:00', keys: Math.round(k1 * 0.96), added: 1840, removed: 960, dur: 69 })] },
    { id: 2, code: 'SEG-GT-000002', name: 'Cua_hang_mua_it', page: 'SFA_GT_Marketing', sched: true, cron: '0 6 * * 1', status: 'ok', approval: false, groups: g2, conns: [], outputs: ['PMC · tệp khách hàng', 'Loyalty · nhóm khách hàng'], keyType: 'customer_code', owner: 'Trần Bình', team: 'Trade Marketing', lifecycle: 'đang dùng', tags: ['CTKM', 'Rủi ro rời bỏ'], keys: k2,
      trend: tr(k2), runs: [run({ kind: 'Làm mới', at: '14/12/2026 06:00', keys: k2, added: 11240, removed: 8110, dur: 96 }), run({ kind: 'Làm mới', at: '07/12/2026 06:00', keys: Math.round(k2 * 0.985), added: 5120, removed: 9980, dur: 91 }), run({ at: '30/11/2026 10:05', keys: Math.round(k2 * 0.99), added: Math.round(k2 * 0.99), removed: 0, dur: 102, outs: [{ n: 'PMC · tệp khách hàng', s: 'ok' }, { n: 'Loyalty · nhóm khách hàng', s: 'bad', m: `Tin nhắn ${bytes(Math.round(k2 * 14))} vượt giới hạn Kafka 1 MB` }] })] },
    { id: 3, code: 'SEG-GT-000003', name: 'Kem_Shop_mien_Nam', page: 'SFA_GT_Marketing', sched: false, cron: '', status: 'ok', approval: false, groups: g3, conns: [], outputs: ['PMC · tệp khách hàng'], keyType: 'customer_code', owner: 'Lê Chi', team: 'CRM', lifecycle: 'đang dùng', tags: ['Kem'], keys: k3,
      trend: tr(k3), runs: [run({ at: '12/12/2026 09:20', keys: k3, added: k3, removed: 0, dur: 51, outs: [{ n: 'PMC · tệp khách hàng', s: 'ok' }] })] },
    ...genSegments(237),
  ] as Segment[],
}


export const nsPrefix = (ns: string) => ns.replace(/^SFA_/, '')
/** Mã tăng dần toàn hệ thống, tiền tố theo namespace. */
export const nextCode = (segs: { code: string }[], ns = 'SFA_GT') => `SEG-${nsPrefix(ns)}-${String(Math.max(0, ...segs.map((x) => Number(x.code.slice(-6)) || 0)) + 1).padStart(6, '0')}`

/* ================= Lịch chạy và tải hệ thống ================= */
// Các hằng số dưới đây là giả định, cần xác nhận với team Data.
export const MART_READY = 360   // dữ liệu nguồn sẵn sàng lúc 06:00
export const SAFE_FROM = 390    // chạy sớm nhất 06:30 (đệm 30 phút)
export const CH_LIMIT = 6       // số build chạy đồng thời tối đa trên ClickHouse
export const buildSeconds = (keys: number) => Math.round(30 + keys / 4000)
export const buildMinutes = (keys: number) => Math.max(1, Math.ceil(buildSeconds(keys) / 60))
export interface SchedItem { id: number; code: string; name: string; keys: number; cron: string; days: number[]; start: number; dur: number }
export function schedItems(segs: Segment[], extra?: { cron: string; keys: number }): SchedItem[] {
  const list = segs.filter((x) => x.sched && x.lifecycle !== 'ngừng').map((x) => ({ id: x.id, code: x.code, name: x.name, keys: x.keys, cron: x.cron }))
  if (extra) list.push({ id: -1, code: 'mới', name: 'Segment đang tạo', keys: extra.keys, cron: extra.cron })
  const out: SchedItem[] = []
  for (const x of list) {
    const p = parseCron(x.cron); if (!p) continue
    out.push({ ...x, days: p.dom !== null ? [7] : p.dow !== null ? [p.dow] : [0, 1, 2, 3, 4, 5, 6], start: p.hour * 60 + p.min, dur: buildMinutes(x.keys) })
  }
  return out
}
export function loadModel(items: SchedItem[]) {
  const conc = Array.from({ length: 8 }, () => new Uint16Array(1440))
  for (const it of items) for (const d of it.days) for (let m = it.start; m < Math.min(1440, it.start + it.dur); m++) conc[d][m]++
  let peak = 0; conc.forEach((r) => r.forEach((v) => { if (v > peak) peak = v }))
  const issues = items.map((it) => {
    const early = it.start < SAFE_FROM
    let over = 0; for (const d of it.days) for (let m = it.start; m < Math.min(1440, it.start + it.dur); m++) over = Math.max(over, conc[d][m])
    return { it, early, over: over > CH_LIMIT ? over : 0 }
  })
  return { conc, peak, issues, bad: issues.filter((x) => x.early || x.over) }
}
const fmtCron = (it: SchedItem, t: number) => {
  const p = parseCron(it.cron)!
  return `${t % 60} ${Math.floor(t / 60)} ${p.dom !== null ? p.dom : '*'} * ${p.dow !== null ? (p.dow + 1) % 7 : '*'}`
}
/** Xếp lịch lần lượt, từ mốc an toàn, mỗi lần chọn khung giờ gần nhất mà số build đồng thời không vượt giới hạn. */
export function staggered(items: SchedItem[]): Map<number, string> {
  const conc = Array.from({ length: 8 }, () => new Uint16Array(1440))
  const out = new Map<number, string>()
  for (const it of [...items].sort((a, b) => b.keys - a.keys)) {
    let pick = -1
    for (let t = SAFE_FROM; t + it.dur < 1440 && pick < 0; t += 5) {
      let ok = true
      for (const d of it.days) { for (let m = t; m < t + it.dur; m++) if (conc[d][m] >= CH_LIMIT - 1) { ok = false; break } if (!ok) break }
      if (ok) pick = t
    }
    if (pick < 0) pick = it.start
    for (const d of it.days) for (let m = pick; m < pick + it.dur; m++) conc[d][m]++
    out.set(it.id, fmtCron(it, pick))
  }
  return out
}

/* ================= Ước tính số suất theo cách phân bổ của PMC ================= */
// Theo AllocationV2ModeEnum trong promotion-center.
export type SlotMode = { v: string; label: string; entity: 'CUSTOMER' | 'REGION' | 'STORE' | 'DISTRIBUTOR' | null; daily: boolean }
export const SLOT_MODES: SlotMode[] = [
  { v: 'MAX_GIFT_PER_CUSTOMER', label: 'Tối đa mỗi khách hàng', entity: 'CUSTOMER', daily: false },
  { v: 'MAX_GIFT_PER_STORE', label: 'Tối đa mỗi cửa hàng', entity: 'STORE', daily: false },
  { v: 'MAX_GIFT_PER_REGION', label: 'Tối đa mỗi vùng', entity: 'REGION', daily: false },
  { v: 'MAX_GIFT_PER_DISTRIBUTOR', label: 'Tối đa mỗi nhà phân phối', entity: 'DISTRIBUTOR', daily: false },
  { v: 'MAX_TOTAL', label: 'Tổng tối đa', entity: null, daily: false },
  { v: 'MAX_GIFT_DAILY_PER_CUSTOMER', label: 'Tối đa mỗi ngày trên mỗi khách hàng', entity: 'CUSTOMER', daily: true },
  { v: 'MAX_GIFT_DAILY_PER_STORE', label: 'Tối đa mỗi ngày trên mỗi cửa hàng', entity: 'STORE', daily: true },
  { v: 'MAX_GIFT_DAILY_PER_REGION', label: 'Tối đa mỗi ngày trên mỗi vùng', entity: 'REGION', daily: true },
  { v: 'MAX_GIFT_DAILY_PER_DISTRIBUTOR', label: 'Tối đa mỗi ngày trên mỗi nhà phân phối', entity: 'DISTRIBUTOR', daily: true },
  { v: 'MAX_TOTAL_DAILY', label: 'Tổng tối đa mỗi ngày', entity: null, daily: true },
]
export const REGION_COUNT = 4
export const DISTRIBUTOR_COUNT = 320 // giả định
export function estimateSlots(o: { mode: string; quota: number; days: number; rate: number; keys: number }) {
  const m = SLOT_MODES.find((x) => x.v === o.mode)!
  const entities = m.entity === 'CUSTOMER' || m.entity === 'STORE' ? o.keys : m.entity === 'REGION' ? REGION_COUNT : m.entity === 'DISTRIBUTOR' ? DISTRIBUTOR_COUNT : 1
  const span = m.daily ? o.days : 1
  const max = entities * o.quota * span
  const demand = Math.round(o.keys * o.rate * (m.entity === null ? 1 : Math.max(1, o.quota)) * span)
  const used = m.entity === null ? Math.min(max, demand) : Math.round(max * o.rate)
  const peakTps = m.entity === null ? (used / (Math.max(1, o.days) * 8 * 3600)) * 3 : 0
  return { m, entities, max, demand, used, peakTps, perKey: o.keys ? max / o.keys : 0 }
}
/* Phân vùng bảng segment_value_t của PMC: cluster = |hashCode(mã segment) % 100|, chia 10 phân vùng. */
export function javaHash(str: string) { let h = 0; for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0; return h }
export const clusterOf = (code: string) => Math.abs(javaHash(code) % 100)
export const partitionOf = (code: string) => (Math.floor(clusterOf(code) / 10) + 1) * 10
export const LOAD_ROWS_PER_SEC = 2000 // giả định tốc độ ghi vào segment_value_t, cần đo

/* ================= Danh mục SKU mẫu và đọc danh sách mã dán vào ================= */
const range = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}-${String(i + 1).padStart(3, '0')}`)
export const SKU_CATALOG = new Set<string>([...range('KDL', 60), ...range('KHL', 40), ...range('SCH', 80), ...range('STT', 60)])
export interface Parsed { codes: string[]; lines: number; dup: number; unknown: string[]; known: number }
/** Tách mã từ văn bản dán (xuống dòng, dấu phẩy, chấm phẩy, tab, khoảng trắng). Mã viết hoa, bỏ trùng. */
export function parseCodes(text: string, catalog?: Set<string>): Parsed {
  const raw = text.split(/[\s,;]+/).map((x) => x.trim().toUpperCase()).filter(Boolean)
  const seen = new Set<string>(); const codes: string[] = []; let dup = 0
  for (const c of raw) { if (seen.has(c)) dup++; else { seen.add(c); codes.push(c) } }
  const unknown = catalog ? codes.filter((c) => !catalog.has(c)) : []
  return { codes, lines: raw.length, dup, unknown, known: codes.length - unknown.length }
}
export interface SkuScope { mode: 'all' | 'sets' | 'list'; sets: string[]; codes: string[] }
export const scopeText = (s?: SkuScope) => (!s || s.mode === 'all' ? 'Tất cả SKU' : s.mode === 'sets' ? (s.sets.length ? `${s.sets.length} bộ SKU: ${s.sets.join(', ')}` : 'Chưa chọn bộ SKU') : `${nf(s.codes.length)} SKU`)
