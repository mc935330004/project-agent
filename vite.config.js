import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  // 开发环境代理后端，前端代码可以直接请求 /agent-pm/...，避免浏览器跨域问题。
  server: {
    proxy: {
      '/agent-pm': {
        target: 'http://192.168.10.2:8999',
        changeOrigin: true,
      },
    },
  },
  // 构建配置保留原有分包策略，减少单包体积警告。
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      onwarn(warning, warn) {
        if (warning.message.includes('#__PURE__')) {
          return
        }
        warn(warning)
      },
      output: {
        // 将 Vue 和 Element Plus 拆到独立 chunk，便于浏览器缓存。
        manualChunks: {
          vue: ['vue', 'vue-router', 'pinia'],
          element: ['element-plus', '@element-plus/icons-vue'],
        },
      },
    },
  },
  resolve: {
    alias: {
      // @ 指向 src，和现有项目代码风格保持一致。
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
