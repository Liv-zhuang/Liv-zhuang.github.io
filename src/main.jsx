import React from 'react'
import ReactDOM from 'react-dom/client'
import { ChakraProvider, ColorModeScript } from '@chakra-ui/react'
import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
// 只加载实际用到的 CJK 字重（500 已移除：正文 400 / 强调 700 会由字体匹配规则自动就近取用）
import '@fontsource/noto-sans-sc/400.css'
import '@fontsource/noto-sans-sc/700.css'
import './index.css'
import App from './App'
import theme from './theme'
import './i18n'
import './analytics'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ColorModeScript initialColorMode={theme.config.initialColorMode} />
    <ChakraProvider theme={theme}>
      <App />
    </ChakraProvider>
  </React.StrictMode>,
)
