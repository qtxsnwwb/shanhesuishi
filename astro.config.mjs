import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  // 网站的正式域名：构建时设环境变量 SITE_URL（如 https://example.com）才会生成 sitemap.xml 和 robots.txt。
  site: process.env.SITE_URL || undefined,
  devToolbar: {
    enabled: false,
  },
  // 立体模式按需加载 three.js；开发服务器启动时就预构建它，避免第一次切到立体时整页重载。
  vite: {
    optimizeDeps: { include: ['three'] },
  },
});
