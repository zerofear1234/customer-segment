import { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react'
import type { ReactNode } from 'react'

export interface VHandle { scrollToIndex: (i: number) => void }
interface Props {
  total: number
  rowHeight?: number
  height?: number
  columns: { title: ReactNode; width: string; align?: 'right' }[]
  renderRow: (i: number) => ReactNode[]
  onRowClick?: (i: number) => void
  active?: number
  empty?: ReactNode
}

/** Bảng cuộn ảo: chỉ dựng các dòng đang nhìn thấy, chịu được hàng triệu dòng. */
export const VirtualRows = forwardRef<VHandle, Props>(function VirtualRows({ total, rowHeight = 44, height = 520, columns, renderRow, onRowClick, active, empty }, ref) {
  const box = useRef<HTMLDivElement>(null)
  const [top, setTop] = useState(0)
  const grid = columns.map((c) => c.width).join(' ')
  const view = height - 40
  // Trình duyệt giới hạn chiều cao phần tử khoảng 33 triệu px, nên với dãy rất dài ta co tỉ lệ cuộn.
  const MAX = 30_000_000
  const full = total * rowHeight
  const scale = full > MAX ? full / MAX : 1
  const h = full / scale
  const start = Math.max(0, Math.floor((top * scale) / rowHeight) - 6)
  const end = Math.min(total, Math.ceil(((top * scale) + view) / rowHeight) + 6)
  const onScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => setTop(e.currentTarget.scrollTop), [])
  useImperativeHandle(ref, () => ({ scrollToIndex: (i) => { if (box.current) box.current.scrollTop = Math.max(0, (i * rowHeight) / scale - view / 2) } }), [rowHeight, scale, view])
  const rows: ReactNode[] = []
  for (let i = start; i < end; i++) {
    const cells = renderRow(i)
    rows.push(
      <div key={i} role="row" aria-rowindex={i + 1} onClick={onRowClick ? () => onRowClick(i) : undefined}
        style={{ position: 'absolute', left: 0, right: 0, top: top + (i - (top * scale) / rowHeight) * rowHeight, height: rowHeight, display: 'grid', gridTemplateColumns: grid, alignItems: 'center', gap: 12, padding: '0 14px', borderBottom: '1px solid #DDE3F3', background: active === i ? '#E2EEFB' : '#fff', cursor: onRowClick ? 'pointer' : undefined }}
        onMouseEnter={(e) => { if (active !== i) e.currentTarget.style.background = '#F5F7FD' }} onMouseLeave={(e) => { e.currentTarget.style.background = active === i ? '#E2EEFB' : '#fff' }}>
        {cells.map((c, j) => <div key={j} style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: columns[j].align }}>{c}</div>)}
      </div>,
    )
  }
  return (
    <div role="table" aria-rowcount={total} style={{ border: '1px solid #DDE3F3', borderRadius: 8, background: '#fff', overflow: 'hidden' }}>
      <div role="row" style={{ display: 'grid', gridTemplateColumns: grid, gap: 12, padding: '0 14px', height: 40, alignItems: 'center', background: '#F5F7FD', color: '#4A5073', fontWeight: 500, fontSize: 13, borderBottom: '1px solid #DDE3F3' }}>
        {columns.map((c, i) => <div key={i} style={{ textAlign: c.align }}>{c.title}</div>)}
      </div>
      <div ref={box} onScroll={onScroll} tabIndex={0} aria-label="Danh sách cuộn" style={{ height: view, overflow: 'auto', position: 'relative' }}>
        {total === 0 ? <div style={{ padding: 24 }} className="muted">{empty ?? 'Không có dòng nào.'}</div> : <div style={{ height: h, position: 'relative' }}>{rows}</div>}
      </div>
    </div>
  )
})
