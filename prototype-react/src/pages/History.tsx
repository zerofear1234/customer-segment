import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Input, Segmented, Table } from 'antd'
import { CopyOutlined } from '@ant-design/icons'
import { useApp } from '../store'
import { nf } from '../data'
import type { Run, Segment } from '../data'
import { PAGER, PageHead, Stats, Status } from '../components/ui'
import { Clip } from '../components/charts'

const key = (r: Run) => r.at.slice(6, 10) + r.at.slice(3, 5) + r.at.slice(0, 2) + r.at.slice(11)
interface R { id: string; s: Segment; r: Run }

export default function History() {
  const nav = useNavigate()
  const segs = useApp((s) => s.segs)
  const setDraft = useApp((s) => s.setDraft)
  const [f, setF] = useState('all'); const [q, setQ] = useState('')
  const all = useMemo<R[]>(() => segs.flatMap((s) => s.runs.map((r, i) => ({ id: `${s.id}-${i}`, s, r }))).sort((a, b) => (key(b.r) > key(a.r) ? 1 : -1)), [segs])
  const bad = useMemo(() => all.filter((x) => x.r.status === 'bad' || x.r.outs.some((o) => o.s === 'bad')), [all])
  const rows = useMemo(() => (f === 'bad' ? bad : all).filter((x) => !q || (x.s.name + ' ' + x.s.code).toLowerCase().includes(q.toLowerCase())), [all, bad, f, q])
  const clone = (s: Segment) => { setDraft({ page: s.page, keyType: s.keyType, groups: JSON.parse(JSON.stringify(s.groups)), conns: [...s.conns], cloned: s.name }); nav('/new') }
  return (
    <>
      <PageHead title="Lịch sử chạy" meta={<span>Quản trị viên thấy mọi lần chạy, người dùng chỉ thấy của mình</span>} />
      <Stats items={[
        { label: 'Lần chạy', value: all.length, hint: `${segs.length} segment` },
        { label: 'Build lỗi', value: all.filter((x) => x.r.status === 'bad').length, hint: 'Cần xem lại' },
        { label: 'Output lỗi', value: all.filter((x) => x.r.outs.some((o) => o.s === 'bad')).length, hint: 'Build vẫn thành công' },
        { label: 'Thời gian chạy trung bình', value: `${Math.round(all.reduce((a, x) => a + x.r.dur, 0) / all.length)} giây`, hint: 'Mỗi lần build' },
      ]} />
      <div style={{ display: 'flex', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
        <Segmented value={f} onChange={(v) => setF(v as string)} options={[{ value: 'all', label: `Tất cả (${nf(all.length)})` }, { value: 'bad', label: `Có lỗi (${nf(bad.length)})` }]} />
        <Input.Search allowClear placeholder="Tìm theo mã hoặc tên segment" style={{ width: 340 }} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Table<R> rowKey="id" dataSource={rows} virtual tableLayout="fixed" pagination={PAGER(100, [50, 100, 200])} scroll={{ x: 1110, y: 560 }} size="middle" rowClassName="clickable" onRow={(x) => ({ onClick: () => nav(`/segment/${x.s.code}`) })}
        columns={[
          { title: 'Mã', width: 120, render: (_, x) => <span className="mono">{x.s.code}</span> },
          { title: 'Segment', width: 190, render: (_, x) => <Clip style={{ fontWeight: 500 }}>{x.s.name}</Clip> },
          { title: 'Loại', width: 76, render: (_, x) => x.r.kind }, { title: 'Thời điểm', width: 132, render: (_, x) => x.r.at },
          { title: 'Build', width: 108, render: (_, x) => <Status tone={x.r.status}>{x.r.status === 'ok' ? 'Thành công' : 'Lỗi'}</Status> },
          { title: 'Thời gian', width: 80, align: 'right', render: (_, x) => <span className="num">{x.r.dur} giây</span> },
          { title: 'Số key', width: 88, align: 'right', render: (_, x) => <span className="num">{nf(x.r.keys)}</span> },
          { title: 'Thêm', width: 78, align: 'right', render: (_, x) => <span className="num" style={{ color: '#276530' }}>+{nf(x.r.added)}</span> },
          { title: 'Bỏ', width: 78, align: 'right', render: (_, x) => <span className="num" style={{ color: '#8E2A10' }}>-{nf(x.r.removed)}</span> },
          { title: 'Output', width: 116, render: (_, x) => x.r.kind === 'Làm mới' ? <span className="faint">Không gửi</span> : !x.r.outs.length ? <span className="faint">Chờ đối soát</span> : x.r.outs.some((o) => o.s === 'bad') ? <Status tone="bad">{x.r.outs.filter((o) => o.s === 'bad').length} lỗi</Status> : <Status tone="ok">{x.r.outs.length} thành công</Status> },
          { title: '', width: 44, render: (_, x) => <Button size="small" icon={<CopyOutlined />} aria-label="Nhân bản" title="Nhân bản" onClick={(e) => { e.stopPropagation(); clone(x.s) }} /> },
        ]} />
      <p className="faint small" style={{ marginTop: 8 }}>Cuộn ảo trong mỗi trang. Bộ lọc áp dụng cho toàn bộ {nf(rows.length)} dòng.</p>
    </>
  )
}
