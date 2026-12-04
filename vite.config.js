import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true,
  },
  build: {
    rollupOptions: {
      output: {
        // 把体积大的第三方依赖拆开，避免单个 600KB 的大包
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('@chakra-ui') || id.includes('@emotion') || id.includes('framer-motion')) return 'ui'
          if (id.includes('react-icons')) return 'icons'
          // three.js 只有跑酷页用到，单独成包，按需加载
          if (id.includes('three')) return 'three'
          if (id.includes('i18next')) return 'i18n'
          if (id.includes('react-dom') || id.includes('scheduler')) return 'react'
          return 'vendor'
        },
      },
    },
  },
})
