/** 把每座城每一步进城时要用哪些画法记到 public/walk/kinds.json，进城时抢先编（src/lib/timeline/walk-ahead.ts）。
 *  加了新料子、新地标、改了城以后，刚重开开发服务器时跑一遍：node scripts/walk/kinds.mjs 4327 ["北京|walk-6;虹桥:汴京|hongqiao-1"]
 *  不写第二项就全部重记；写了只补那几样。 */
import { chromium } from '@playwright/test'; import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const [,, port, only] = process.argv; const FILE = 'public/walk/kinds.json'; const old = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : { names: [], sets: {} }; const sets = Object.fromEntries(only ? Object.entries(old.sets).map(([key, list]) => [key, list.map((at) => old.names[at])]) : []);
// 合成一座的都城，几处城址的年代接着数（src/lib/timeline/capitals.ts 的 JOINED）。
const PAGES = [...['北京', '圆明园', '颐和园', '汴京', '临安', '建康', '邺城'].map((name) => [name, [name]]), ['长安', ['汉长安', '隋唐长安']], ['洛阳', ['汉魏洛阳', '隋唐洛阳']]];
/** 后来在头里补的年代，地址从 0 数起，老链接不变。 */ const early = (name) => JSON.parse(readFileSync(`src/cities/${name}.json`, 'utf8')).early ?? 0;
const all = PAGES.flatMap(([page, parts]) => Array.from({ length: parts.reduce((n, name) => n + JSON.parse(readFileSync(`src/cities/${name}.json`, 'utf8')).steps.length, 0) }, (_, i) => `${page}|walk-${i + 1 - early(parts[0])}`)); const jobs = only ? only.split(';') : [...all, '汴京|hongqiao-1', '北京|gongwangfu-1', '圆明园|walk-4', '圆明园|walk-5', '圆明园|walk-6'];
/** 有的画法只在园子深处才用到，进园那一眼看不见：再走到这几处各记一遍，不然头一次走到会顿几秒。 */
const STOPS = { '圆明园|walk-4': [[-206, -608], [-250, -228]] };
/** 记一处存一处，中途停了也不白跑。 */
const save = () => { const names = [...new Set(Object.values(sets).flat())].sort(); writeFileSync(FILE, `${JSON.stringify({ names, sets: Object.fromEntries(Object.keys(sets).sort().map((key) => [key, sets[key].map((name) => names.indexOf(name))])) })}\n`); };
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }); const ctx = await b.newContext({ viewport: { width: 1440, height: 800 } });
for (const job of jobs) {
  const [page, hash] = job.split('|'); const p = await ctx.newPage(); p.on('pageerror', (e) => console.log(job, '报错', String(e).slice(0, 200))); await p.goto(`http://localhost:${port}/c/${encodeURIComponent(page)}/`, { waitUntil: 'load', timeout: 60000 }); await p.waitForTimeout(600);
  const got = await p.evaluate(async ([hash, stops]) => {
    location.hash = hash; const from = Date.now(); while (!window.cityWalk?.state().ready) { if (Date.now() - from > 100000) return null; await new Promise((ok) => setTimeout(ok, 60)); }
    const { GUISES, guiseOf } = await import('/src/lib/timeline/walk-ahead.ts'); const own = await import('/src/lib/timeline/walk-marks-skin.ts'); const { scene } = window.cityWalk.guts(); const names = new Map(); const list = { ...window.cityWalk.world().paints }; for (const name of own.OWN) list[name] = own.ownPaint(name, true);
    for (const [name, paint] of Object.entries(list)) for (const kind of GUISES) { const one = guiseOf(paint, kind); if (!names.has(one)) names.set(one, `${name}:${kind}`); }
    const seen = new Set(); let miss = new Set(); /* 远处并成片以后，近处一座座的房子（分远近两档的）先藏着，走近才露面：也要记，不然走近了现编会顿 */ const each = (o, act) => { if (!o.visible && !o.isLOD) return; act(o); o.children.forEach((child) => each(child, act)); }; const note = () => each(scene, (o) => { if (!o.isMesh || Array.isArray(o.material)) return; const name = names.get(o.material); const { color } = o.geometry.attributes; if (name) seen.add(`${name}|${o.isInstancedMesh ? 'i' : ''}${o.instanceColor ? 'c' : ''}${o.material.vertexColors && color ? color.itemSize : ''}`); else miss.add(o.material.customProgramCacheKey().slice(0, 24)); }); note(); for (const [x, z] of stops) { window.cityWalk.goTo(x, z); await new Promise((ok) => setTimeout(ok, 9000)); for (const name of own.OWN) list[name] = own.ownPaint(name, true); note(); } const { city, step } = window.cityWalk.state(); return { key: `${city}|${step}`, seen: [...seen].sort(), miss: [...miss] };
  }, [hash, STOPS[job] ?? []]);
  if (got) { sets[got.key] = got.seen; save(); console.log(got.key, got.seen.length, '种，不在单子上的', got.miss.join(' ')); } else console.log(job, '没进去'); await p.close();
}
await b.close();
