import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Flex, Input, Select, Table, Tag, Tour } from 'antd'
import { PlusOutlined, QuestionCircleOutlined } from '@ant-design/icons'
import { Line, LineChart, YAxis } from 'recharts'
import { useApp } from '../store'
import { DATA_AS_OF, nf } from '../data'
import type { Segment } from '../data'
import { PAGER, PageHead, Stats, Status } from '../components/ui'
import { Clip } from '../components/charts'
import type { Tone } from '../components/ui'

export const SEG_STATUS = { ok: ['ok', 'Đang hoạt động'], wait: ['wait', 'Chờ đối soát'], off: ['off', 'Nháp'] } as const
const LIFE_TONE: Record<string, Tone> = { 'đang dùng': 'ok', 'thử nghiệm': 'wait', ngừng: 'off' }

export const Spark = ({ data, color = '#0213B0' }: { data: number[]; color?: string }) => (
  <LineChart width={96} height={28} data={data.map((v, i) => ({ i, v }))} margin={{ top: 4, bottom: 4, left: 2, right: 2 }}>
    <YAxis hide domain={['dataMin', 'dataMax']} />
    <Line type="monotone" dataKey="v" stroke={color} strokeWidth={1.8} dot={false} isAnimationActive={false} />
  </LineChart>
)

export default function Catalog() {
  const nav = useNavigate()
  const segs = useApp((s) => s.segs)
  const [q, setQ] = useState(''); const [life, setLife] = useState<string[]>([]); const [team, setTeam] = useState<string[]>([]); const [tag, setTag] = useState<string[]>([]); const [kind, setKind] = useState<string[]>([])
  const [tour, setTour] = useState(false)
  const count = (f: (s: Segment) => string[]) => { const m = new Map<string, number>(); segs.forEach((s) => f(s).forEach((k) => m.set(k, (m.get(k) ?? 0) + 1))); return [...m.entries()].sort((a, b) => b[1] - a[1]) }
  const lifeOpts = useMemo(() => count((s) => [s.lifecycle]), [segs]) // eslint-disable-line
  const teamOpts = useMemo(() => count((s) => [s.team]), [segs]) // eslint-disable-line
  const tagOpts = useMemo(() => count((s) => s.tags), [segs]) // eslint-disable-line
  const data = useMemo(() => segs.filter((s) => (!q || (s.name + ' ' + s.code).toLowerCase().includes(q.toLowerCase())) && (!life.length || life.includes(s.lifecycle)) && (!team.length || team.includes(s.team)) && (!tag.length || s.tags.some((t) => tag.includes(t))) && (!kind.length || kind.includes(s.sched ? 'Theo lịch' : 'Tĩnh'))), [segs, q, life, team, tag, kind])
  const failed = segs.reduce((a, s) => a + s.runs.filter((r) => r.outs.some((o) => o.s === 'bad')).length, 0)
  return (
    <>
      <PageHead title="Danh sách segment"
        meta={<><span>Page <b>SFA_GT_Marketing</b></span><span>Phạm vi <b>Toàn quốc</b></span><span>Dữ liệu cập nhật <b>{DATA_AS_OF}</b></span></>}
        actions={<><Button icon={<QuestionCircleOutlined />} onClick={() => setTour(true)}>Hướng dẫn</Button><Button type="primary" id="tour-new" icon={<PlusOutlined />} onClick={() => nav('/new')}>Tạo segment</Button></>} />
      <Stats items={[
        { label: 'Segment', value: segs.length, hint: `${segs.filter((s) => s.lifecycle === 'đang dùng').length} đang dùng` },
        { label: 'Theo lịch', value: segs.filter((s) => s.sched).length, hint: 'Tự làm mới' },
        { label: 'Chờ đối soát', value: segs.filter((s) => s.status === 'wait').length, hint: 'Tùy chọn, không chặn gửi' },
        { label: 'Lần gửi output lỗi', value: failed, hint: 'Trong toàn bộ lịch sử' },
      ]} />
      <Flex gap={10} wrap align="center" style={{ marginBottom: 12 }}>
        <Input.Search id="tour-search" allowClear placeholder={`Tìm theo mã hoặc tên trong ${segs.length} segment`} style={{ width: 300 }} onChange={(e) => setQ(e.target.value)} />
        <div id="tour-facets" style={{ display: 'contents' }}>
          <Select mode="multiple" allowClear maxTagCount={0} maxTagPlaceholder={(o) => `Vòng đời: ${o.length}`} placeholder="Vòng đời" style={{ width: 170 }} value={life} onChange={setLife} options={lifeOpts.map(([k, n]) => ({ value: k, label: `${k} (${n})` }))} />
          <Select mode="multiple" allowClear maxTagCount={0} maxTagPlaceholder={(o) => `Loại: ${o.length}`} placeholder="Loại" style={{ width: 140 }} value={kind} onChange={setKind} options={[{ value: 'Tĩnh', label: `Tĩnh (${segs.filter((s) => !s.sched).length})` }, { value: 'Theo lịch', label: `Theo lịch (${segs.filter((s) => s.sched).length})` }]} />
          <Select mode="multiple" allowClear maxTagCount={0} maxTagPlaceholder={(o) => `Nhóm sở hữu: ${o.length}`} placeholder="Nhóm sở hữu" style={{ width: 190 }} value={team} onChange={setTeam} options={teamOpts.map(([k, n]) => ({ value: k, label: `${k} (${n})` }))} />
          <Select mode="multiple" allowClear maxTagCount={0} maxTagPlaceholder={(o) => `Thẻ: ${o.length}`} placeholder="Thẻ" style={{ width: 170 }} value={tag} onChange={setTag} options={tagOpts.map(([k, n]) => ({ value: k, label: `${k} (${n})` }))} />
        </div>
        {(life.length + kind.length + team.length + tag.length > 0 || q) && <Button type="link" onClick={() => { setLife([]); setKind([]); setTeam([]); setTag([]) }}>Xóa bộ lọc</Button>}
      </Flex>
      <Table<Segment> rowKey="id" dataSource={data} size="middle" rowClassName="clickable nowrap" scroll={{ x: 1190 }} onRow={(r) => ({ onClick: () => nav(`/segment/${r.code}`) })}
        tableLayout="fixed" pagination={PAGER(15, [15, 30, 50, 100])}
        columns={[
          { title: 'Mã', dataIndex: 'code', width: 130, sorter: (a, b) => a.code.localeCompare(b.code), render: (v) => <span className="mono">{v}</span> },
          { title: 'Tên', dataIndex: 'name', width: 270, sorter: (a, b) => a.name.localeCompare(b.name), render: (v, r) => <div style={{ minWidth: 0 }}><Clip style={{ fontWeight: 500 }}>{v}</Clip><Clip className="faint small">{`${r.team} · ${r.owner}`}</Clip></div> },
          { title: 'Vòng đời', width: 130, render: (_, r) => <Status tone={r.status === 'wait' ? 'wait' : LIFE_TONE[r.lifecycle]}>{r.status === 'wait' ? 'Chờ đối soát' : r.lifecycle}</Status> },
          { title: 'Loại', width: 160, render: (_, r) => (r.sched ? <>Theo lịch <span className="mono faint">{r.cron}</span></> : 'Tĩnh') },
          { title: 'Thẻ', width: 200, render: (_, r) => r.tags.map((t) => <Tag key={t} variant="outlined" style={{ marginInlineEnd: 4 }}>{t}</Tag>) },
          { title: 'Số key', width: 120, align: 'right', sorter: (a, b) => a.keys - b.keys, render: (_, r) => <span className="num">{nf(r.keys)}</span> },
          { title: 'Xu hướng', width: 110, render: (_, r) => <Spark data={r.trend} /> },
          { title: 'Chạy cuối', width: 150, render: (_, r) => <span className="muted">{r.runs[0].at}</span> },
        ]} />
      <Tour open={tour} onClose={() => setTour(false)} steps={[
        { title: 'Tạo segment mới', description: 'Chọn page, dựng điều kiện, xem trước rồi tạo.', target: () => document.getElementById('tour-new')! },
        { title: 'Lọc theo vòng đời, nhóm, thẻ', description: 'Danh sách có hàng trăm segment, dùng bộ lọc để thu hẹp.', target: () => document.getElementById('tour-facets')! },
        { title: 'Tìm theo tên', description: 'Gõ một phần tên segment.', target: () => document.getElementById('tour-search')! },
      ]} />
    </>
  )
}
