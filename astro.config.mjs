import { defineConfig } from 'astro/config';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** 走进城里要用的模型和贴图，构建时按内容各算一个指纹，拼在地址后头（src/lib/timeline/walk-file.ts）。 */
const walkPrints = () => {
  const root = fileURLToPath(new URL('./public/walk/', import.meta.url));
  return Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true }).filter((one) => one.isFile()).map((one) => {
    const file = `${one.parentPath ?? one.path}/${one.name}`.replaceAll('\\', '/'); return [file.slice(root.replaceAll('\\', '/').length).replace(/^\//, ''), createHash('sha1').update(readFileSync(file)).digest('hex').slice(0, 8)];
  }));
};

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
    plugins: [{ name: 'walk-prints', config: (_, { command }) => (command === 'build' ? { define: { __WALK_FILES__: JSON.stringify(walkPrints()) } } : undefined) }],
  },
});
