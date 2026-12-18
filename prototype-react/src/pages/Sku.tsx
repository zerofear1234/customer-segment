import { useState } from 'react'
import { App, Button, Card, Form, Input, Steps, Table } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { useApp } from '../store'
import { SKU_CATALOG, parseCodes } from '../data'
import { PageHead, Prop, Stats, Status } from '../components/ui'

const SAMPLE = 'KDL-001\nKDL-002\nKDL-003\nKDL-004\nKDL-005\nKDL-006\nKDL-007\nKDL-008\nKDL-009\nKDL-010\nKDL-011\nKDL-099\nKDL-003'

export default function Sku() {
  const { message } = App.useApp()
  const { skus, segs, addSku } = useApp()
  const [step, setStep] = useState(-1)
  const [name, setName] = useState('Bộ Delight 12 SKU'); const [text, setText] = useState(SAMPLE)
  const p = parseCodes(text, SKU_CATALOG); const lines = { length: p.lines }; const ok = p.known; const dup = { length: p.dup }; const bad = p.unknown
  const used = (n: string) => segs.filter((g) => JSON.stringify(g.groups).includes(n)).length
  const save = () => { const cur = skus.find((s) => s.n === name); addSku({ n: name, v: cur ? 'v' + (Number(cur.v.slice(1)) + 1) : 'v1', codes: ok, members: p.codes.filter((c) => SKU_CATALOG.has(c)) }); setStep(2); message.success('Đã lưu bộ SKU') }
  return (
    <>
      <PageHead title="Bộ SKU" meta={<span>Bộ sản phẩm dùng lại trong nhiều segment<Prop /></span>} actions={<Button type="primary" icon={<PlusOutlined />} onClick={() => setStep(0)}>Tạo bộ SKU</Button>} />
      <Table rowKey="n" dataSource={skus} pagination={false} rowClassName="clickable" onRow={() => ({ onClick: () => setStep(0) })}
        columns={[{ title: 'Tên', dataIndex: 'n', render: (v) => <b style={{ fontWeight: 500 }}>{v}</b> }, { title: 'Phiên bản', dataIndex: 'v' }, { title: 'Số mã', dataIndex: 'codes', align: 'right' }, { title: 'Đang dùng trong', render: (_, r) => `${used(r.n)} segment` }]} />
      {step >= 0 && <div style={{ marginTop: 24 }}>
        <Steps size="small" current={step} style={{ maxWidth: 560, marginBottom: 18 }} items={[{ title: 'Nhập danh sách' }, { title: 'Kiểm tra' }, { title: 'Lưu' }]} />
        <Card>
          {step === 0 && <Form layout="vertical">
            <Form.Item label="Tên bộ SKU"><Input style={{ maxWidth: 320 }} value={name} onChange={(e) => setName(e.target.value)} /></Form.Item>
            <Form.Item label="Mã SKU" extra="Mỗi dòng một mã. Có thể dán từ Excel."><Input.TextArea rows={10} className="mono" value={text} onChange={(e) => setText(e.target.value)} /></Form.Item>
            <Button type="primary" onClick={() => setStep(1)}>Kiểm tra</Button>
          </Form>}
          {step === 1 && <>
            <Stats items={[{ label: 'Dòng đã nhập', value: lines.length }, { label: <Status tone="ok">Hợp lệ</Status>, value: ok }, { label: <Status tone="warn">Trùng</Status>, value: dup.length, hint: p.dup ? 'Đã tự bỏ' : undefined }, { label: <Status tone="bad">Không tồn tại</Status>, value: bad.length, hint: bad.join(', ') }]} />
            {name.includes('12') && ok !== 12 && <p>Tên bộ là "12 SKU" nhưng chỉ có {ok} mã hợp lệ. Bổ sung hoặc xác nhận lại trước khi lưu.</p>}
            <Flex2><Button onClick={() => setStep(0)}>Sửa danh sách</Button><Button type="primary" onClick={save}>Bỏ mã lỗi và lưu</Button></Flex2>
          </>}
          {step === 2 && <><h3 style={{ marginTop: 0 }}><Status tone="ok">Đã lưu {name}</Status></h3><p className="muted">Bản cũ giữ nguyên cho các segment đã tạo. Segment mới có thể chọn bản mới.</p><Button onClick={() => setStep(-1)}>Xong</Button></>}
        </Card>
      </div>}
    </>
  )
}
const Flex2 = ({ children }: { children: React.ReactNode }) => <div style={{ display: 'flex', gap: 8 }}>{children}</div>
