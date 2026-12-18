import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Alert, App, Button, Card, Modal, Segmented, Table } from 'antd'
import { useApp } from '../store'
import { CH_LIMIT, MART_READY, SAFE_FROM, buildSeconds, clusterOf, cronText, loadModel, nf, partitionOf, schedItems, staggered } from '../data'
import { PageHead, Prop, Stats, Status } from '../components/ui'
import { Clip } from '../components/charts'

const DAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN', 'Ngày 1']
const hh = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

export default function Schedule() {
  const nav = useNavigate(); const { message } = App.useApp()
  const segs = useApp((s) => s.segs); const apply = useApp((s) => s.applyCrons)
  const [day, setDay] = useState(0); const [ask, setAsk] = useState(false)
  const items = useMemo(() => schedItems(segs), [segs])
  const model = useMemo(() => loadModel(items), [items])
  const plan = useMemo(() => staggered(items), [items])
  const after = useMemo(() => loadModel(schedItems(segs.map((x) => (plan.has(x.id) ? { ...x, cron: plan.get(x.id)! } : x)))), [segs, plan])
  const data = useMemo(() => Array.from({ length: 144 }, (_, i) => { let mx = 0; for (let m = i * 10; m < i * 10 + 10; m++) mx = Math.max(mx, model.conc[day][m]); return { t: i * 10, v: mx } }), [model, day])
  const parts = useMemo(() => {
    const m = new Map<number, { p: number; rows: number; n: number }>()
    for (let p = 10; p <= 100; p += 10) m.set(p, { p, rows: 0, n: 0 })
    segs.filter((x) => x.lifecycle !== 'ngừng').forEach((x) => { const e = m.get(partitionOf(x.code))!; e.rows += x.keys; e.n++ })
    return [...m.values()].map((x) => ({ ...x, name: `_${x.p}` }))
  }, [segs])
  const avgRows = parts.reduce((a, x) => a + x.rows, 0) / parts.length
  const hot = parts.reduce((a, b) => (b.rows > a.rows ? b : a))
  const dayPeak = Math.max(...data.map((d) => d.v))
  const early = model.issues.filter((x) => x.early).length, over = model.issues.filter((x) => x.over).length
  const doApply = () => { apply(plan); setAsk(false); message.success(`Đã dàn đều ${plan.size} lịch chạy.`) }
  return (
    <>
      <PageHead title="Lịch chạy và tải" meta={<span>Các segment theo lịch cùng đọc ClickHouse, cần dàn đều để không quá tải<Prop /></span>}
        actions={<Button type="primary" disabled={!model.bad.length} onClick={() => setAsk(true)}>Dàn đều lịch</Button>} />
      <Stats items={[
        { label: 'Segment theo lịch', value: items.length, hint: 'Đang hoạt động' },
        { label: 'Đỉnh build đồng thời', value: model.peak, hint: `Giới hạn giả định ${CH_LIMIT}` },
        { label: <Status tone={over ? 'bad' : 'ok'}>Quá tải đồng thời</Status>, value: over, hint: 'Segment chạy khi vượt giới hạn' },
        { label: <Status tone={early ? 'warn' : 'ok'}>Chạy trước khi có dữ liệu</Status>, value: early, hint: `Trước ${hh(SAFE_FROM)}` },
      ]} />
      {model.bad.length > 0 && <Alert style={{ marginBottom: 16 }} type="warning" showIcon title={`${model.bad.length} segment đang đặt lịch chưa an toàn.`} description={`Dàn đều sẽ chuyển lịch sang sau ${hh(SAFE_FROM)} và giữ tối đa ${CH_LIMIT} build chạy cùng lúc. Đỉnh đồng thời giảm từ ${model.peak} còn ${after.peak}.`} />}
      <Card title="Số build chạy đồng thời" extra={<Segmented size="small" value={day} onChange={(v) => setDay(v as number)} options={DAYS.map((d, i) => ({ value: i, label: d }))} />} style={{ marginBottom: 16 }}>
        <div style={{ height: 280 }}><ResponsiveContainer><BarChart data={data} margin={{ left: 0, right: 12 }} barCategoryGap={0}>
          <CartesianGrid stroke="#DDE3F3" vertical={false} /><XAxis dataKey="t" tickLine={false} interval={11} tickFormatter={(v) => hh(Number(v))} /><YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
          <ReferenceArea x1={0} x2={SAFE_FROM - 10} fill="#F17641" fillOpacity={0.12} label={{ value: 'Chưa có dữ liệu mới', fontSize: 11, fill: '#9A3B0A', position: 'insideTopLeft' }} />
          <ReferenceLine y={CH_LIMIT} stroke="#B73B1D" strokeDasharray="5 4" label={{ value: `Giới hạn ${CH_LIMIT}`, position: 'insideTopRight', fontSize: 11, fill: '#B73B1D' }} />
          <Tooltip labelFormatter={(l) => `Từ ${hh(Number(l))}`} formatter={(v) => [String(v), 'Build đồng thời']} />
          <Bar dataKey="v" isAnimationActive={false}>{data.map((d) => <Cell key={d.t} fill={d.v > CH_LIMIT ? '#B73B1D' : '#0213B0'} />)}</Bar>
        </BarChart></ResponsiveContainer></div>
        <p className="faint small" style={{ margin: '6px 0 0' }}>Đỉnh của {DAYS[day]}: {dayPeak} build. Mỗi build ước tính chạy {Math.round(buildSeconds(250000) / 60 * 10) / 10} phút với khoảng 250.000 key.</p>
      </Card>
      <Card title={`Segment cần chỉnh lịch (${model.bad.length})`}>
        <Table size="small" rowKey={(r) => r.it.id} dataSource={model.bad} virtual pagination={false} scroll={{ y: 360, x: 910 }} rowClassName="clickable" onRow={(r) => ({ onClick: () => nav(`/segment/${r.it.code}`) })}
          columns={[
            { title: 'Mã', width: 120, render: (_, r) => <span className="mono">{r.it.code}</span> }, { title: 'Segment', width: 200, render: (_, r) => <Clip style={{ fontWeight: 500 }}>{r.it.name}</Clip> },
            { title: 'Lịch hiện tại', width: 170, render: (_, r) => cronText(r.it.cron) },
            { title: 'Vấn đề', width: 250, render: (_, r) => <span style={{ whiteSpace: 'nowrap' }}>{r.early && <Status tone="warn">Trước giờ có dữ liệu</Status>}{r.early && r.over > 0 && <span className="faint"> · </span>}{r.over > 0 && <Status tone="bad">{r.over} cùng lúc</Status>}</span> },
            { title: 'Lịch đề xuất', width: 170, render: (_, r) => cronText(plan.get(r.it.id) ?? r.it.cron) },
          ]} />
        {!model.bad.length && <p className="muted" style={{ margin: 0 }}>Không có segment nào cần chỉnh.</p>}
      </Card>
      <Card title="Phân bố dữ liệu segment trên PMC" style={{ marginTop: 16 }} extra={<span className="muted small">Phân vùng nặng nhất gấp {(hot.rows / Math.max(1, avgRows)).toFixed(1).replace('.', ',')} lần trung bình</span>}>
        <div style={{ height: 240 }}><ResponsiveContainer><BarChart data={parts} margin={{ left: 0, right: 12 }}>
          <CartesianGrid stroke="#DDE3F3" vertical={false} /><XAxis dataKey="name" tickLine={false} /><YAxis tickLine={false} axisLine={false} width={56} tickFormatter={(v) => `${Math.round(Number(v) / 1e6 * 10) / 10}tr`} />
          <Tooltip formatter={(v, _n, it) => [`${nf(Number(v))} dòng, ${it.payload.n} segment`, `segment_value_t${it.payload.name}`]} />
          <ReferenceLine y={avgRows} stroke="#4A5073" strokeDasharray="4 4" />
          <Bar dataKey="rows" isAnimationActive={false}>{parts.map((x) => <Cell key={x.p} fill={x.rows > avgRows * 1.5 ? '#F17641' : '#0213B0'} />)}</Bar>
        </BarChart></ResponsiveContainer></div>
        <p className="faint small" style={{ margin: '6px 0 0' }}>PMC lưu giá trị segment vào 10 phân vùng theo mã segment (cluster = giá trị băm của mã, chia 100). Một segment lớn không chia được sang phân vùng khác. Ví dụ {segs[0].code} nằm ở cluster {clusterOf(segs[0].code)}.</p>
      </Card>
      <Card title="Giả định cần xác nhận với team Data" style={{ marginTop: 16 }}>
        <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
          <li>Dữ liệu nguồn làm mới xong lúc {hh(MART_READY)}. Segment nên chạy sau {hh(SAFE_FROM)}.</li>
          <li>ClickHouse chịu tối đa {CH_LIMIT} build đồng thời trước khi chậm các truy vấn khác.</li>
          <li>Thời gian build khoảng 30 giây cộng 1 giây cho mỗi 4.000 key.</li>
        </ul>
      </Card>
      <Modal open={ask} onCancel={() => setAsk(false)} onOk={doApply} okText="Áp dụng" cancelText="Hủy" title="Dàn đều lịch chạy" width={640}>
        <p>{plan.size} segment sẽ đổi giờ chạy. Loại lịch (hằng ngày, hằng tuần, hằng tháng) giữ nguyên.</p>
        <Table size="small" rowKey="id" pagination={false} dataSource={items.slice(0, 6)} columns={[{ title: 'Segment', render: (_, r) => r.name }, { title: 'Trước', render: (_, r) => cronText(r.cron) }, { title: 'Sau', render: (_, r) => cronText(plan.get(r.id) ?? r.cron) }]} />
        <p className="faint small" style={{ marginTop: 8 }}>Hiển thị 6 trong {nf(plan.size)}. Đỉnh build đồng thời: {model.peak} → {after.peak}.</p>
      </Modal>
    </>
  )
}
