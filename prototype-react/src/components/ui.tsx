import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Breadcrumb, Card, Flex, Segmented, Tooltip } from 'antd'
import type { Run, Group } from '../data'
import { nf, sentenceParts } from '../data'

/** Cấu hình phân trang dùng chung cho mọi bảng dài. */
export const PAGER = (size = 25, opts: number[] = [25, 50, 100]) => ({ defaultPageSize: size, showSizeChanger: true, pageSizeOptions: opts, showQuickJumper: true, hideOnSinglePage: true, showTotal: (t: number) => `${nf(t)} dòng` })
export type Tone = 'ok' | 'warn' | 'bad' | 'wait' | 'off' | 'info'
export const Status = ({ tone, children }: { tone: Tone; children: ReactNode }) => <span className={`st ${tone}`}>{children}</span>
export const Prop = ({ children = 'Đề xuất' }: { children?: ReactNode }) => <span className="prop">{children}</span>

export function PageHead({ title, meta, actions, crumbs }: { title: ReactNode; meta?: ReactNode; actions?: ReactNode; crumbs?: { title: ReactNode; onClick?: () => void }[] }) {
  return (
    <div style={{ marginBottom: 20 }}>
      {crumbs && <Breadcrumb style={{ marginBottom: 8 }} items={crumbs.map((c) => ({ title: c.onClick ? <a onClick={c.onClick}>{c.title}</a> : c.title }))} />}
      <Flex justify="space-between" align="flex-start" gap={16} wrap>
        <div style={{ flex: 1, minWidth: 280 }}>
          <h1 className="h1">{title}</h1>
          {meta && <div className="meta">{meta}</div>}
        </div>
        {actions && <Flex gap={8} wrap>{actions}</Flex>}
      </Flex>
    </div>
  )
}

/** Số đếm lên khi hiện, tắt khi người dùng chọn giảm chuyển động. */
export function CountUp({ value }: { value: number }) {
  const [v, setV] = useState(value)
  const prev = useRef(value)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setV(value); prev.current = value; return }
    const from = prev.current, t0 = performance.now(); let raf = 0
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / 600); setV(Math.round(from + (value - from) * (1 - Math.pow(1 - p, 3)))); if (p < 1) raf = requestAnimationFrame(tick); else prev.current = value }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <>{nf(v)}</>
}

export interface StatItem { value: number | string; label: ReactNode; tag?: ReactNode; hint?: ReactNode }
/** Hàng thẻ số liệu: mọi thẻ cùng chiều cao, nhãn một dòng, dòng chú thích luôn chiếm chỗ. */
export function Stats({ items }: { items: StatItem[] }) {
  return (
    <div className="stats">
      {items.map((s, i) => (
        <Card key={i} size="small" styles={{ body: { padding: '12px 16px', display: 'flex', flexDirection: 'column', height: '100%' } }}>
          <Flex justify="space-between" align="center" gap={8} style={{ minHeight: 22 }}>
            <span className="muted small stat-label" title={typeof s.label === 'string' ? s.label : undefined}>{s.label}</span>{s.tag}
          </Flex>
          <div className="num" style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.25, margin: '2px 0' }}>{typeof s.value === 'number' ? <CountUp value={s.value} /> : s.value}</div>
          <div className="faint small" style={{ minHeight: 20 }}>{s.hint ?? '\u00A0'}</div>
        </Card>
      ))}
    </div>
  )
}

export function CompositionBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const total = parts.reduce((a, p) => a + p.value, 0) || 1
  return (
    <div>
      <div style={{ display: 'flex', height: 10, borderRadius: 99, overflow: 'hidden', background: '#DDE3F3', margin: '8px 0 10px' }} role="img" aria-label={parts.map((p) => `${p.label} ${((p.value / total) * 100).toFixed(1)}%`).join(', ')}>
        {parts.map((p) => <Tooltip key={p.label} title={`${p.label}: ${nf(p.value)}`}><i style={{ width: `${(p.value / total) * 100}%`, background: p.color, display: 'block' }} /></Tooltip>)}
      </div>
      <Flex gap={20} wrap className="muted small">
        {parts.map((p) => <span key={p.label}><i style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: p.color, marginRight: 7 }} />{p.label} {nf(p.value)} ({((p.value / total) * 100).toFixed(1).replace('.', ',')}%)</span>)}
      </Flex>
    </div>
  )
}

/** Danh sách thanh ngang (kiểu BarList của tremor). */
export function BarList({ items, color = '#0213B0', onItemClick }: { items: { name: string; value: number; color?: string }[]; color?: string; onItemClick?: (i: number) => void }) {
  const max = Math.max(1, ...items.map((i) => i.value))
  return (
    <Flex vertical gap={10}>
      {items.map((i, idx) => (
        <div key={i.name} onClick={onItemClick ? () => onItemClick(idx) : undefined} style={{ cursor: onItemClick ? 'pointer' : undefined, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 90px', gap: 12, alignItems: 'center' }}>
          <div style={{ position: 'relative', height: 28, background: '#F5F7FD', borderRadius: 6 }}>
            <div style={{ width: `${(i.value / max) * 100}%`, height: '100%', background: i.color ?? color, opacity: 0.18, borderRadius: 6 }} />
            <span title={i.name} style={{ position: 'absolute', left: 10, top: 0, lineHeight: '28px', fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 'calc(100% - 20px)' }}>{i.name}</span>
          </div>
          <span className="num" style={{ textAlign: 'right', fontWeight: 500 }}>{nf(i.value)}</span>
        </div>
      ))}
    </Flex>
  )
}

export function RunTracker({ runs, size = 24 }: { runs: Run[]; size?: number }) {
  const list = runs.slice(0, size).reverse()
  const cells = Array.from({ length: size }, (_, i) => list[i - (size - list.length)])
  return (
    <Flex gap={2} role="img" aria-label="Các lần chạy gần nhất">
      {cells.map((r, i) => (
        <Tooltip key={i} title={r ? `${r.kind} · ${r.at} · ${nf(r.keys)} key${r.outs.some((o) => o.s === 'bad') ? ' · có output lỗi' : ''}` : 'Chưa chạy'}>
          <i style={{ flex: 1, minWidth: 4, height: 24, borderRadius: 2, background: !r ? '#DDE3F3' : r.status === 'bad' ? 'var(--bad)' : r.outs.some((o) => o.s === 'bad') ? 'var(--warn)' : 'var(--ok)' }} />
        </Tooltip>
      ))}
    </Flex>
  )
}

export function Sentence({ groups, conns }: { groups: Group[]; conns: ('AND' | 'OR')[] }) {
  return (
    <div className="sentence">
      {sentenceParts(groups, conns).map((p, i) => p.kind === 'em' ? <em key={i}>{p.text}</em> : p.kind === 's' ? <s key={i}>{p.text}</s> : p.kind === 'b' ? <b key={i}>{p.text}</b> : <span key={i}>{p.text}</span>)}
    </div>
  )
}

type Choice = 'open' | 'yes' | 'no'
function Decision({ text }: { text: string }) {
  const [v, setV] = useState<Choice>('open')
  return (
    <div style={{ padding: '8px 0', borderBottom: '1px solid #DDE3F3' }}>
      <div style={{ marginBottom: 6 }}>{text}</div>
      <Segmented size="small" value={v} onChange={(x) => setV(x as Choice)} options={[{ value: 'open', label: 'Chưa chốt' }, { value: 'yes', label: 'Đồng ý' }, { value: 'no', label: 'Không' }]} />
    </div>
  )
}

/** Kế hoạch triển khai cho một hướng mở rộng: để doanh nghiệp xem và quyết định. */
export function PlanCard({ phase, goals, notNow, decisions, exit }: { phase: 'Thử nghiệm' | 'Thí điểm' | 'Chính thức'; goals: string[]; notNow: string[]; decisions: string[]; exit: string[] }) {
  const [open, setOpen] = useState(false)
  const list = (a: string[]) => <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>{a.map((x) => <li key={x}>{x}</li>)}</ul>
  return (
    <Card title="Kế hoạch triển khai" extra={<Flex gap={12} align="center"><Status tone={phase === 'Chính thức' ? 'ok' : phase === 'Thí điểm' ? 'info' : 'wait'}>{phase}</Status><a onClick={() => setOpen(!open)}>{open ? 'Thu gọn' : 'Xem chi tiết'}</a></Flex>} style={{ marginBottom: 16 }} styles={open ? undefined : { body: { display: 'none' } }}>
      {open && <div className="eq c4" style={{ marginBottom: 0 }}>
        <div><b>Làm gì</b>{list(goals)}</div>
        <div><b>Chưa làm</b>{list(notNow)}</div>
        <div><b>Điều kiện sang giai đoạn sau</b>{list(exit)}</div>
        <div><b>Cần doanh nghiệp quyết định</b>{decisions.map((d) => <Decision key={d} text={d} />)}</div>
      </div>}
    </Card>
  )
}
