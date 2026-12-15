import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  devToolbar: {
    enabled: false,
  },
  // 立体模式按需加载 three.js；开发服务器启动时就预构建它，避免第一次切到立体时整页重载。
  vite: {
    optimizeDeps: { include: ['three'] },
  },
});
