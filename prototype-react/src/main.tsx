import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import { App as AntApp, ConfigProvider } from 'antd'
import viVN from 'antd/locale/vi_VN'
import '@xyflow/react/dist/style.css'
import './index.css'
import App from './App'

const font = 'Inter, "VNM Std", system-ui, -apple-system, "Segoe UI", sans-serif'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConfigProvider
      locale={viVN}
      theme={{
        token: {
          colorPrimary: '#0213B0', colorInfo: '#0213B0', colorSuccess: '#458C4A', colorWarning: '#F17641', colorError: '#B73B1D',
          colorBgLayout: '#FFFFF1', colorBgContainer: '#FFFFFF', colorText: '#14183A', colorTextSecondary: '#4A5073', colorTextTertiary: '#6B7192',
          colorBorder: '#C3CDE8', colorBorderSecondary: '#DDE3F3', borderRadius: 8, fontFamily: font, fontSize: 14, controlHeight: 36,
        },
        components: {
          Table: { headerBg: '#F5F7FD', headerColor: '#4A5073', rowHoverBg: '#F5F7FD' },
          Menu: { itemSelectedBg: '#E2EEFB', itemSelectedColor: '#0213B0', itemBg: 'transparent', itemHeight: 34 },
          Card: { headerFontSize: 15 },
          Layout: { siderBg: '#FFFFFF', headerBg: '#FFFFFF' },
        },
      }}
    >
      <AntApp>
        <HashRouter>
          <App />
        </HashRouter>
      </AntApp>
    </ConfigProvider>
  </React.StrictMode>,
)
