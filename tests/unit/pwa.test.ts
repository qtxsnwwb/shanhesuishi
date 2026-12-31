import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const pub = join(__dirname, '../../public');

describe('离线阅读与安装', () => {
  it('网站清单写全了，图标文件都在', () => {
    const manifest = JSON.parse(readFileSync(join(pub, 'manifest.webmanifest'), 'utf8'));
    expect(manifest.short_name).toBe('山河岁时');
    expect(manifest.display).toBe('standalone');
    const sizes = manifest.icons.map((icon: { sizes: string }) => icon.sizes);
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
    manifest.icons.forEach((icon: { src: string }) => expect(existsSync(join(pub, icon.src)), icon.src).toBe(true));
  });

  it('离线缓存脚本只缓存本站的 GET 请求，并会清掉旧版本缓存', () => {
    const sw = readFileSync(join(pub, 'sw.js'), 'utf8');
    expect(sw).toContain("request.method !== 'GET'");
    expect(sw).toContain('url.origin !== self.location.origin');
    expect(sw).toContain('caches.delete');
  });

  it('走进城里的文件长期缓存，取地址只能走 walkFile（不然内容变了，来过的人还用旧的）', () => {
    expect(readFileSync(join(pub, '_headers'), 'utf8')).toMatch(/\/walk\/\*\r?\n\s+Cache-Control: public, max-age=31536000, immutable/);
    const lib = join(__dirname, '../../src/lib/timeline');
    const loose = readdirSync(lib).filter((file) => file !== 'walk-file.ts' && /BASE_URL[^`'"\n]*(''\))?\}\/walk\//.test(readFileSync(join(lib, file), 'utf8')));
    expect(loose).toEqual([]);
  });
});
