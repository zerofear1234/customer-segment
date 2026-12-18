import { useMemo, useState } from 'react'
import { Alert, Checkbox, Flex, Input, Modal, Tag } from 'antd'
import { nf, parseCodes } from '../data'

const T = {
  en: { ok: (n: number) => `Add ${nf(n)} codes`, cancel: 'Cancel', hint: 'One code per line, or separated by comma, semicolon, tab or space. Paste straight from Excel.', lines: 'Pasted', unique: 'Unique', dup: 'Duplicates', unknown: 'Not found', drop: 'Remove codes not found', big: 'Very long list. Prefer an SKU set or a file.', ph: 'KDL-001\nKDL-002\n...' },
  vi: { ok: (n: number) => `Dùng ${nf(n)} mã`, cancel: 'Hủy', hint: 'Mỗi mã một dòng, hoặc ngăn cách bằng dấu phẩy, chấm phẩy, tab, khoảng trắng. Dán thẳng từ Excel được.', lines: 'Đã dán', unique: 'Mã khác nhau', dup: 'Trùng', unknown: 'Không có trong danh mục', drop: 'Bỏ các mã không có trong danh mục', big: 'Danh sách rất dài. Nên dùng bộ SKU hoặc tệp.', ph: 'KDL-001\nKDL-002\n...' },
}

/** Hộp dán danh sách mã. Có kiểm tra trùng và (tùy chọn) kiểm tra theo danh mục. */
export function PasteCodes({ open, title, catalog, existing = [], lang = 'vi', onOk, onCancel }: {
  open: boolean; title: string; catalog?: Set<string>; existing?: string[]; lang?: 'en' | 'vi'; onOk: (codes: string[]) => void; onCancel: () => void
}) {
  const t = T[lang]
  const [text, setText] = useState(''); const [drop, setDrop] = useState(true)
  const p = useMemo(() => parseCodes(text, catalog), [text, catalog])
  const final = useMemo(() => { const base = catalog && drop ? p.codes.filter((c) => catalog.has(c)) : p.codes; return [...new Set([...existing, ...base])] }, [p, drop, catalog, existing])
  const added = final.length - existing.length
  const close = () => { setText(''); onCancel() }
  return (
    <Modal open={open} title={title} width={620} onCancel={close} okText={t.ok(Math.max(0, added))} cancelText={t.cancel} okButtonProps={{ disabled: added <= 0 }} onOk={() => { onOk(final); setText('') }}>
      <p className="faint small" style={{ marginTop: 0 }}>{t.hint}</p>
      <Input.TextArea rows={9} className="mono" value={text} onChange={(e) => setText(e.target.value)} placeholder={t.ph} autoFocus />
      <Flex gap={20} wrap style={{ margin: '12px 0 4px' }} className="small">
        <span>{t.lines}: <b className="num">{nf(p.lines)}</b></span><span>{t.unique}: <b className="num">{nf(p.codes.length)}</b></span>
        <span>{t.dup}: <b className="num" style={{ color: p.dup ? 'var(--warn)' : undefined }}>{nf(p.dup)}</b></span>
        {catalog && <span>{t.unknown}: <b className="num" style={{ color: p.unknown.length ? 'var(--bad)' : undefined }}>{nf(p.unknown.length)}</b></span>}
      </Flex>
      {catalog && p.unknown.length > 0 && <div style={{ margin: '8px 0' }}>{p.unknown.slice(0, 8).map((c) => <Tag key={c} color="error" variant="outlined" className="mono">{c}</Tag>)}{p.unknown.length > 8 && <span className="faint small">+{nf(p.unknown.length - 8)}</span>}</div>}
      {catalog && p.unknown.length > 0 && <Checkbox checked={drop} onChange={(e) => setDrop(e.target.checked)}>{t.drop}</Checkbox>}
      {p.codes.length > 50000 && <Alert style={{ marginTop: 10 }} type="warning" showIcon title={t.big} />}
    </Modal>
  )
}
