import type { ReactNode } from 'react'
import { Card, Flex, Select } from 'antd'
import { nf } from '../data'

/** Bảng màu biểu đồ dùng chung. Tối đa 5 đường cùng lúc để dễ đọc. */
export const CHART_COLORS = ['#0213B0', '#4798F8', '#F17641', '#458C4A', '#8F44AA']
export const MAX_SERIES = 5
export const tick = (n: number) => (n >= 1e8 ? `${Math.round(n / 1e6)}tr` : n >= 1e6 ? `${(n / 1e6).toFixed(2).replace('.', ',')}tr` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n))

/** Gom điểm dữ liệu theo nhóm để biểu đồ không quá dày. Lấy trung bình mỗi nhóm. */
export function downsample<T extends Record<string, number | string>>(rows: T[], max: number, keys: string[]): T[] {
  if (rows.length <= max) return rows
  const step = Math.ceil(rows.length / max); const out: T[] = []
  for (let i = 0; i < rows.length; i += step) {
    const part = rows.slice(i, i + step); const r = { ...part[part.length - 1] } as Record<string, number | string>
    keys.forEach((k) => { r[k] = Math.round(part.reduce((a, x) => a + Number(x[k]), 0) / part.length) })
    out.push(r as T)
  }
  return out
}

/** Thẻ biểu đồ: tiêu đề, mô tả ngắn, bộ lọc bên phải, chiều cao cố định. */
export function ChartCard({ title, desc, extra, children, height = 280 }: { title: ReactNode; desc?: ReactNode; extra?: ReactNode; children: ReactNode; height?: number }) {
  return (
    <Card title={<div><div style={{ fontSize: 15 }}>{title}</div>{desc && <div className="faint small" style={{ fontWeight: 400, lineHeight: 1.4 }}>{desc}</div>}</div>} extra={extra} styles={{ header: { minHeight: 56 } }}>
      <div style={{ height }}>{children}</div>
    </Card>
  )
}

export interface SeriesItem { key: string; label: string; sub?: string }

/** Chọn tối đa MAX_SERIES đường để vẽ. Có ô tìm, hiện mã và tên. Legend là chip bật tắt, không bao giờ tràn. */
export function SeriesPicker({ all, value, onChange, hidden, onHidden }: { all: SeriesItem[]; value: string[]; onChange: (v: string[]) => void; hidden: string[]; onHidden: (v: string[]) => void }) {
  return (
    <Flex gap={8} wrap align="center" style={{ marginBottom: 12 }}>
      <Select mode="multiple" maxCount={MAX_SERIES} showSearch optionFilterProp="search" style={{ minWidth: 340, maxWidth: 560, flex: 1 }} maxTagCount={0}
        maxTagPlaceholder={() => `Chọn segment (${value.length}/${MAX_SERIES})`} placeholder={`Chọn tối đa ${MAX_SERIES} segment`} popupMatchSelectWidth={false}
        value={value} onChange={(v) => { onChange(v); onHidden([]) }}
        options={all.map((s) => ({ value: s.key, search: `${s.label} ${s.sub ?? ''}`, label: <span><span className="mono">{s.label}</span><span className="faint small"> · {s.sub}</span></span> }))} />
      {value.map((k, i) => {
        const s = all.find((x) => x.key === k); const off = hidden.includes(k)
        return (
          <button key={k} type="button" title={s?.sub} onClick={() => onHidden(off ? hidden.filter((x) => x !== k) : [...hidden, k])}
            style={{ display: 'inline-flex', gap: 6, alignItems: 'center', border: '1px solid #DDE3F3', background: '#fff', borderRadius: 99, padding: '2px 10px', fontSize: 12.5, opacity: off ? 0.45 : 1, cursor: 'pointer' }}>
            <i style={{ width: 8, height: 8, borderRadius: 2, background: CHART_COLORS[i % MAX_SERIES] }} /><span className="mono">{s?.label}</span>
          </button>
        )
      })}
    </Flex>
  )
}

/** Tooltip gọn: mã, tên và giá trị. */
export function SeriesTooltip({ active, payload, label, names }: { active?: boolean; payload?: { dataKey: string; value: number; color: string }[]; label?: string; names: Record<string, string> }) {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: '#fff', border: '1px solid #DDE3F3', borderRadius: 8, padding: '8px 10px', boxShadow: '0 4px 14px rgba(2,19,176,.12)', maxWidth: 300 }}>
      <div className="faint small" style={{ marginBottom: 4 }}>{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} style={{ display: 'flex', gap: 8, alignItems: 'baseline', fontSize: 12.5 }}>
          <i style={{ width: 8, height: 8, borderRadius: 2, background: p.color, flex: 'none' }} />
          <span style={{ minWidth: 0, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><span className="mono">{p.dataKey}</span>{names[p.dataKey] ? ` · ${names[p.dataKey]}` : ''}</span>
          <b className="num">{nf(p.value)}</b>
        </div>
      ))}
    </div>
  )
}

/** Văn bản một dòng, cắt bằng dấu ba chấm và có tooltip khi bị cắt. */
export function Clip({ children, className, style }: { children: string; className?: string; style?: React.CSSProperties }) {
  return <span className={className} title={children} style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', ...style }}>{children}</span>
}
