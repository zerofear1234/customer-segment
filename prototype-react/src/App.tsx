import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { Layout, Menu, Select, Flex, Avatar, Grid, Drawer, Button } from 'antd'
import {
  UnorderedListOutlined, PlusOutlined, HistoryOutlined, InboxOutlined, SettingOutlined, TagOutlined, ApiOutlined, DatabaseOutlined,
  SendOutlined, LayoutOutlined, TeamOutlined, ClockCircleOutlined, GiftOutlined, BellOutlined, BulbOutlined, BarChartOutlined, ClusterOutlined, AppstoreOutlined, MenuOutlined, ApartmentOutlined,
} from '@ant-design/icons'
import { useApp } from './store'
import Catalog from './pages/Catalog'
import SegmentDetail from './pages/SegmentDetail'
import Wizard from './pages/Wizard'
import History from './pages/History'
import Sku from './pages/Sku'
import Stories from './pages/Stories'
import Schedule from './pages/Schedule'
import { Setup, Namespaces, Connections, Sources, Outputs, PagesList, PageDetail, Users } from './pages/Admin'
import { V3Overview, Promotion, Notification, Recommendation, Analytics, MultiChannel } from './pages/V3'

const { Sider, Content } = Layout

export default function App() {
  const nav = useNavigate()
  const { pathname } = useLocation()
  const role = useApp((s) => s.role)
  const setRole = useApp((s) => s.setRole)

  const items: any[] = [
    {
      type: 'group', label: 'Segment', children: [
        { key: '/', icon: <UnorderedListOutlined />, label: 'Danh sách segment' },
        { key: '/new', icon: <PlusOutlined />, label: 'Tạo segment' },
        { key: '/history', icon: <HistoryOutlined />, label: 'Lịch sử chạy' },
        { key: '/schedule', icon: <ClockCircleOutlined />, label: 'Lịch chạy và tải' },
        { key: '/sku', icon: <InboxOutlined />, label: 'Bộ SKU' },
        { key: '/stories', icon: <ApartmentOutlined />, label: 'Luồng nghiệp vụ' },
      ],
    },
    {
      type: 'group', label: 'Mở rộng V3', children: [
        { key: '/v3', icon: <AppstoreOutlined />, label: 'Tổng quan' },
        { key: '/v3/promotion', icon: <GiftOutlined />, label: 'Promotion' },
        { key: '/v3/notification', icon: <BellOutlined />, label: 'Notification' },
        { key: '/v3/recommendation', icon: <BulbOutlined />, label: 'Recommendation' },
        { key: '/v3/analytics', icon: <BarChartOutlined />, label: 'Customer Analytics' },
        { key: '/v3/multichannel', icon: <ClusterOutlined />, label: 'Multi-channel' },
      ],
    },
    ...(role === 'admin' ? [{
      type: 'group', label: 'Quản trị', children: [
        { key: '/admin', icon: <SettingOutlined />, label: 'Thiết lập nền tảng' },
        { key: '/admin/namespaces', icon: <TagOutlined />, label: 'Namespace' },
        { key: '/admin/connections', icon: <ApiOutlined />, label: 'Kết nối' },
        { key: '/admin/sources', icon: <DatabaseOutlined />, label: 'Nguồn dữ liệu' },
        { key: '/admin/outputs', icon: <SendOutlined />, label: 'Output' },
        { key: '/admin/pages', icon: <LayoutOutlined />, label: 'Page' },
        { key: '/admin/users', icon: <TeamOutlined />, label: 'Người dùng' },
      ],
    }] : []),
  ]
  const bp = Grid.useBreakpoint()
  const [drawer, setDrawer] = useState(false)
  const wide = !!bp.xl, mid = !wide && !!bp.md, small = !bp.md
  const selected = pathname.startsWith('/segment') ? '/' : pathname.startsWith('/admin/pages') ? '/admin/pages' : pathname

  const go = (k: string) => { nav(k); setDrawer(false) }
  const profile = (mini: boolean) => (
    <div style={{ padding: mini ? '12px 8px' : 14, borderTop: '1px solid #DDE3F3', flex: 'none' }}>
      <Flex gap={10} align="center" justify={mini ? 'center' : undefined} style={{ marginBottom: mini ? 0 : 8 }}>
        <Avatar style={{ background: '#0213B0' }}>NA</Avatar>
        {!mini && <div style={{ lineHeight: 1.25 }}><div style={{ fontWeight: 500 }}>Nguyễn An</div><div className="faint small">Marketing GT · Toàn quốc</div></div>}
      </Flex>
      {!mini && <Select value={role} onChange={(v) => { setRole(v); if (v === 'user' && pathname.startsWith('/admin')) nav('/') }} style={{ width: '100%' }}
        options={[{ value: 'admin', label: 'Vai trò: Quản trị viên' }, { value: 'user', label: 'Vai trò: Người dùng' }]} />}
    </div>
  )
  const nav2 = (mini: boolean) => (
    <Flex vertical style={{ height: '100%' }} className={mini ? 'side-mini' : undefined}>
      <div style={{ padding: mini ? '18px 0 12px' : '20px 20px 14px', textAlign: mini ? 'center' : undefined }}>
        {mini ? <img src="./logo.svg" alt="Vinamilk" style={{ height: 22, maxWidth: 56, objectFit: 'contain', objectPosition: 'left center' }} /> : <><img src="./logo.svg" alt="Vinamilk" style={{ height: 28, display: 'block' }} /><div style={{ marginTop: 10, fontWeight: 500 }}>Customer Segmentation</div></>}
      </div>
      <Menu mode="inline" inlineCollapsed={mini} selectedKeys={[selected]} items={items} onClick={(e) => go(e.key)} style={{ border: 0, padding: '0 8px', flex: 1, overflowY: 'auto', minHeight: 0 }} />
      {profile(mini)}
    </Flex>
  )

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {!small && (
        <Sider width={252} collapsedWidth={72} collapsed={mid} trigger={null} theme="light" style={{ borderRight: '1px solid #DDE3F3', position: 'sticky', top: 0, height: '100vh', overflow: 'hidden' }}>
          {nav2(mid)}
        </Sider>
      )}
      {small && (
        <>
          <div style={{ position: 'sticky', top: 0, zIndex: 20, background: '#fff', borderBottom: '1px solid #DDE3F3', padding: '8px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <Button type="text" icon={<MenuOutlined />} aria-label="Mở menu" onClick={() => setDrawer(true)} />
            <img src="./logo.svg" alt="Vinamilk" style={{ height: 22 }} /><span style={{ fontWeight: 500 }}>Customer Segmentation</span>
          </div>
          <Drawer open={drawer} placement="left" size={280} onClose={() => setDrawer(false)} styles={{ body: { padding: 0 } }}>{nav2(false)}</Drawer>
        </>
      )}
      <Content style={{ padding: small ? '16px 14px 40px' : mid ? '22px 24px 48px' : '26px 36px 56px', minWidth: 0 }}>
        <div className="page">
          <Routes>
            <Route path="/" element={<Catalog />} />
            <Route path="/segment/:code" element={<SegmentDetail />} />
            <Route path="/new" element={<Wizard />} />
            <Route path="/history" element={<History />} />
            <Route path="/schedule" element={<Schedule />} />
            <Route path="/sku" element={<Sku />} />
            <Route path="/stories" element={<Stories />} />
            <Route path="/v3" element={<V3Overview />} />
            <Route path="/v3/promotion" element={<Promotion />} />
            <Route path="/v3/notification" element={<Notification />} />
            <Route path="/v3/recommendation" element={<Recommendation />} />
            <Route path="/v3/analytics" element={<Analytics />} />
            <Route path="/v3/multichannel" element={<MultiChannel />} />
            {role === 'admin' && <>
              <Route path="/admin" element={<Setup />} />
              <Route path="/admin/namespaces" element={<Namespaces />} />
              <Route path="/admin/connections" element={<Connections />} />
              <Route path="/admin/sources" element={<Sources />} />
              <Route path="/admin/outputs" element={<Outputs />} />
              <Route path="/admin/pages" element={<PagesList />} />
              <Route path="/admin/pages/:name" element={<PageDetail />} />
              <Route path="/admin/users" element={<Users />} />
            </>}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </Content>
    </Layout>
  )
}
