import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadEraEvents } from '../../src/lib/timeline/eras';
import { toEventPayloads } from '../../src/lib/timeline/payload';
import { absoluteUrl, sitePaths } from '../../src/lib/timeline/sitemap';

const erasDir = join(__dirname, '../../src/eras');
const records = toEventPayloads(loadEraEvents(Object.fromEntries(readdirSync(erasDir).map((file) => [`../eras/${file}`, readFileSync(join(erasDir, file), 'utf8')]))));

describe('网站地图', () => {
  it('列出首页、目录与每个事件、人物、朝代、专题页，不重复', () => {
    const paths = sitePaths(records);
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toEqual(expect.arrayContaining(['/', '/catalog/', '/gallery/', '/d/唐/', '/t/科举与选官/', '/p/唐玄宗/', '/e/755-安史之乱爆发/']));
    expect(paths.filter((path) => path.startsWith('/e/')).length).toBe(records.length);
    expect(paths.length).toBeLessThan(50_000); // 单个 sitemap 的上限
  });

  it('写成带域名、中文已编码的完整地址', () => {
    expect(absoluteUrl('/e/755-安史之乱爆发/', 'https://example.com')).toBe('https://example.com/e/755-%E5%AE%89%E5%8F%B2%E4%B9%8B%E4%B9%B1%E7%88%86%E5%8F%91/');
  });
});
