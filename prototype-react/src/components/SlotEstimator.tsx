import { useEffect, useState } from 'react'
import { Card, Flex, InputNumber, Segmented, Select, Slider, Table } from 'antd'
import { LOAD_ROWS_PER_SEC, SLOT_MODES, bytes, clusterOf, estimateSlots, nf, partitionOf } from '../data'
import { Prop, Stats, Status } from './ui'
import type { Tone } from './ui'

/** Ước tính số suất theo cách phân bổ của PMC và kiểm tra an toàn khi nạp segment vào PMC. */
export function SlotEstimator({ keys, code, delta }: { keys: number; code: string; delta?: number }) {
  const [mode, setMode] = useState('MAX_GIFT_PER_CUSTOMER')
  const [unit, setUnit] = useState<'COUNT' | 'AMOUNT'>('COUNT')
  const [quota, setQuota] = useState(2)
  const [days, setDays] = useState(30)
  const [rate, setRate] = useState(35)
  const [chunk, setChunk] = useState(5000)
  const m = SLOT_MODES.find((x) => x.v === mode)!
  useEffect(() => { setQuota(m.entity === null ? Math.round(keys * 0.6) : unit === 'AMOUNT' ? 200000 : 2) }, [mode, unit, keys]) // eslint-disable-line
  const e = estimateSlots({ mode, quota, days, rate: rate / 100, keys })
  const u = unit === 'COUNT' ? 'suất' : 'đ'
  const total = m.entity === null
  const cover = total ? Math.min(100, (e.max / Math.max(1, keys)) * 100) : 100
  const per = chunk > 0 ? Math.min(keys, chunk) : keys
  const msgs = chunk > 0 ? Math.ceil(keys / chunk) : 1
  const perBytes = 400 + per * 14
  const loadSec = Math.round(keys / LOAD_ROWS_PER_SEC)
  const d = delta ?? Math.round(keys * 0.02)
  const loadTone: Tone = perBytes > 1048576 || per > 30000 ? 'bad' : per > 10000 ? 'warn' : 'ok'
  const cluster = clusterOf(code), part = partitionOf(code)
  const rows: { k: string; what: string; metric: string; tone: Tone; tx: string; note: string }[] = [
    total
      ? { k: 'cnt', what: 'Dòng đếm suất', metric: `${e.peakTps.toFixed(1).replace('.', ',')} lượt/giây lúc cao điểm`, tone: e.peakTps > 20 ? 'warn' : 'ok', tx: e.peakTps > 20 ? 'Dễ tranh chấp' : 'Ổn', note: 'Cả đợt dùng một dòng đếm chung, ghi bằng Cassandra LWT, thử lại tối đa 3 lần rồi từ chối. Ngưỡng 20 lượt/giây là giả định, cần đo.' }
      : { k: 'cnt', what: 'Dòng đếm suất', metric: `tối đa ${nf(Math.min(e.entities, Math.round(keys * (rate / 100))))} dòng mới`, tone: e.entities * (rate / 100) > 500000 ? 'warn' : 'ok', tx: e.entities * (rate / 100) > 500000 ? 'Ghi dồn đợt đầu' : 'Ổn', note: 'Mỗi đối tượng một dòng, chỉ tạo khi dùng suất lần đầu, nên không tạo sẵn cho cả segment.' },
    { k: 'first', what: 'Nạp segment vào PMC lần đầu', metric: `${nf(msgs)} tin × ${nf(per)} giá trị, ${bytes(perBytes)} mỗi tin, khoảng ${nf(loadSec)} giây`, tone: loadTone, tx: loadTone === 'bad' ? 'Có thể gây lỗi' : loadTone === 'warn' ? 'Nặng' : 'Ổn', note: 'Mỗi tin được PMC xử lý bằng một truy vấn IN trên toàn bộ giá trị trong tin và một lần lưu cả lô. Lỗi chỉ ghi log, không thử lại.' },
    { k: 'next', what: 'Các lần làm mới sau', metric: `+${nf(Math.round(d * 0.6))} / -${nf(Math.round(d * 0.4))} giá trị, ${nf(Math.ceil(d / Math.max(1, chunk || d)))} tin`, tone: 'ok', tx: 'Ổn', note: 'Chỉ gửi phần thêm và phần bỏ so với lần trước. Phần bỏ chỉ đánh dấu deleted, dòng vẫn nằm trong bảng.' },
    { k: 'part', what: 'Phân vùng bảng segment_value', metric: `segment_value_t_${part} (cluster ${cluster}), ${nf(keys)} dòng`, tone: keys > 500000 ? 'warn' : 'ok', tx: keys > 500000 ? 'Dồn một phân vùng' : 'Ổn', note: 'PMC chia phân vùng theo mã segment, nên mọi giá trị của một segment nằm trong cùng một phân vùng.' },
  ]
  return (
    <>
      <Card title={<span>Ước tính số suất<Prop /></span>} style={{ marginBottom: 16 }}>
        <div className="eq c3" style={{ marginBottom: 12 }}>
          <div><div className="muted small" style={{ marginBottom: 4 }}>Cách phân bổ (theo PMC)</div><Select style={{ width: '100%' }} value={mode} onChange={setMode} options={SLOT_MODES.map((x) => ({ value: x.v, label: x.label }))} /></div>
          <div><div className="muted small" style={{ marginBottom: 4 }}>Đơn vị</div><Segmented block value={unit} onChange={(v) => setUnit(v as 'COUNT' | 'AMOUNT')} options={[{ value: 'COUNT', label: 'Số suất' }, { value: 'AMOUNT', label: 'Số tiền (đ)' }]} /></div>
          <div><div className="muted small" style={{ marginBottom: 4 }}>{total ? 'Tổng hạn mức' : `Hạn mức mỗi ${m.entity === 'CUSTOMER' ? 'khách hàng' : m.entity === 'STORE' ? 'cửa hàng' : m.entity === 'REGION' ? 'vùng' : 'nhà phân phối'}`}{m.daily ? ' mỗi ngày' : ''}</div>
            <InputNumber style={{ width: '100%' }} min={0} value={quota} onChange={(v) => setQuota(Number(v ?? 0))} formatter={(v) => nf(Number(v ?? 0))} parser={(v) => Number((v ?? '').replace(/\./g, ''))} addonAfter={u} /></div>
        </div>
        <div className="eq c3" style={{ marginBottom: 0 }}>
          <div><div className="muted small" style={{ marginBottom: 4 }}>Tỷ lệ khách tham gia dự kiến: <b>{rate}%</b></div><Slider min={5} max={100} step={5} value={rate} onChange={setRate} /></div>
          <div><div className="muted small" style={{ marginBottom: 4 }}>Số ngày chạy chương trình</div><InputNumber min={1} max={365} value={days} onChange={(v) => setDays(Number(v ?? 1))} addonAfter="ngày" /></div>
          <div><div className="muted small" style={{ marginBottom: 4 }}>Số giá trị mỗi tin nạp vào PMC (0 là một tin)</div><InputNumber min={0} max={200000} step={1000} value={chunk} onChange={(v) => setChunk(Number(v ?? 0))} /></div>
        </div>
      </Card>
      <Stats items={[
        { label: 'Suất tối đa', value: e.max, hint: total ? 'Bằng hạn mức tổng' : `${nf(e.entities)} đối tượng × ${nf(quota)} ${u}${m.daily ? ` × ${days} ngày` : ''}` },
        { label: 'Dự kiến dùng', value: e.used, hint: total ? `Nhu cầu ${nf(e.demand)} ${u}` : `${rate}% khách tham gia` },
        { label: 'Suất bình quân mỗi key', value: e.perKey.toFixed(1).replace('.', ','), hint: `Trên ${nf(keys)} key` },
        { label: total ? 'Hạn mức đủ cho' : 'Đối tượng áp dụng', value: total ? `${cover.toFixed(0)}% key` : nf(e.entities), hint: total ? (e.demand > e.max ? 'Sẽ hết suất trước khi hết khách' : 'Còn dư suất') : e.m.entity === 'REGION' ? 'Theo số vùng' : e.m.entity === 'DISTRIBUTOR' ? 'Số nhà phân phối giả định' : 'Theo số key' },
      ]} />
      <Card title="An toàn cho hệ thống PMC">
        <Table size="small" rowKey="k" pagination={false} dataSource={rows} columns={[
          { title: 'Hạng mục', dataIndex: 'what', width: 230 }, { title: 'Dự kiến', dataIndex: 'metric', width: 330 },
          { title: 'Đánh giá', width: 150, render: (_, r) => <Status tone={r.tone}>{r.tx}</Status> }, { title: 'Ghi chú', dataIndex: 'note', render: (v) => <span className="muted small">{v}</span> }]} />
      </Card>
      <p className="faint small" style={{ marginTop: 12 }}>Cách phân bổ, bảng segment và cách nạp segment lấy từ mã nguồn promotion-center. Số khách tham gia, số nhà phân phối, tốc độ ghi ({nf(LOAD_ROWS_PER_SEC)} dòng/giây) và ngưỡng tải là giả định.</p>
    </>
  )
}
