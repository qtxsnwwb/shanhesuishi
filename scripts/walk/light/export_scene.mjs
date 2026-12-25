// 把网页里摆好的一整段场景导出来给 Blender 算光：node export_scene.mjs 城 第几步 "x0,z0,x1,z1" 出文件.json [地面每格几米]
// 先起开发服务器，BASE 指过去（window.cityWalk 只在开发时有）。
// 粗的（省面版）全收；只在身边才画的小件，把人挪到各处轮流看一遍，补齐。
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs'; const { chromium } = createRequire(new URL('../../../package.json', import.meta.url))('@playwright/test');
const [, , city, step, box, out, fine] = process.argv; const base = process.env.BASE ?? 'http://127.0.0.1:4331';
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }); const p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(); await p.addInitScript(() => localStorage.setItem('shsh-hero', 'scholar')); p.on('pageerror', (e) => console.log('错', e.message));
await p.goto(`${base}/c/${encodeURIComponent(city === '虹桥' ? '汴京' : city)}/?light=old#${+step + 1}`); await p.locator(city === '虹桥' ? '[data-hongqiao]' : '[data-walk]').click(); await p.waitForFunction('window.cityWalk?.state().ready', null, { timeout: 90000 }); await p.waitForTimeout(1500);
const got = await p.evaluate(async ([x0, z0, x1, z1, step]) => {
  window.requestAnimationFrame = () => 0; await new Promise((f) => setTimeout(f, 200)); const world = window.cityWalk.world(); const root = world.group; const { grass } = window.cityWalk.guts();
  const b64 = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
  const geoms = [], at = new Map(), items = [], seen = new Set(), spots = new Set(); const spot = (e) => [e[12], e[13], e[14]].map((v) => v.toFixed(2)).join();
  const keyOf = (m) => [m].flat()[0].customProgramCacheKey?.() ?? '';
  const geom = (g, m) => { const k = `${g.uuid}|${keyOf(m)}`; if (at.has(k)) return at.get(k); const p = g.attributes.position; const xyz = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i += 1) { xyz[i * 3] = p.getX(i); xyz[i * 3 + 1] = p.getY(i); xyz[i * 3 + 2] = p.getZ(i); } const idx = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: p.count }, (_, i) => i); if (!g.boundingSphere) g.computeBoundingSphere(); geoms.push({ kind: keyOf(m), pos: b64(xyz), idx: b64(idx), r: g.boundingSphere.radius, c: g.boundingSphere.center.toArray(), tris: idx.length / 3 }); at.set(k, geoms.length - 1); return geoms.length - 1; };
  const add = (mesh, e) => { const s = Math.hypot(e[0], e[1], e[2]); if (s < 1e-4) return; const g = mesh.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const c = g.boundingSphere.center.clone().applyMatrix4({ elements: e }); const r = g.boundingSphere.radius * Math.max(s, Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])); if (c.x + r < x0 - 25 || c.x - r > x1 + 25 || c.z + r < z0 - 25 || c.z - r > z1 + 25) return; const id = geom(g, mesh.material); const key = `${id}|${Array.from(e, (v) => v.toFixed(2)).join()}`; if (seen.has(key)) return; seen.add(key); items.push([id, Array.from(e)]); };
  const Mat = root.matrixWorld.constructor; const each = (mesh, f) => { if (mesh.isInstancedMesh) { const m = new Mat(), w = new Mat(); for (let i = 0; i < mesh.count; i += 1) { mesh.getMatrixAt(i, m); w.multiplyMatrices(mesh.matrixWorld, m); f(w.elements); } } else f(mesh.matrixWorld.elements); };
  const skip = (o) => !o.isMesh || !o.geometry?.attributes.position || o === grass?.mesh;
  world.refine(1e5, 1e5, true); for (let i = 0; i < 30; i += 1) world.refine(1e5, 1e5, true); root.updateMatrixWorld(true);
  root.traverse((o) => { if (skip(o)) return; each(o, (e) => { spots.add(spot(e)); add(o, e); }); }); const rough = items.length;
  for (let x = x0; x <= x1 + 8; x += 16) for (let z = z0; z <= z1 + 8; z += 16) { for (let i = 0; i < 30; i += 1) world.refine(x, z, false); await new Promise((f) => setTimeout(f)); root.updateMatrixWorld(true); root.traverse((o) => { if (skip(o) || o.userData.own || !o.isInstancedMesh) return; each(o, (e) => { if (o.parent !== root && spots.has(spot(e))) return; add(o, e); }); }); }
  // 走路的那一层有多高：地面、桥面、台基。光在这一层上另算一张细的。
  const w = Math.round((x1 - x0) / step) + 1, h = Math.round((z1 - z0) / step) + 1; const y = new Float32Array(w * h); for (let k = 0; k < h; k += 1) for (let i = 0; i < w; i += 1) { const [x, z] = [x0 + i * step, z0 + k * step]; const g = world.height(x, z); y[k * w + i] = Math.max(g, world.blocks.floor(x, z, g + .4)); }
  return { geoms, items, rough, lamps: world.lamps.map((one) => one.slice(0, 3)), floor: { x: x0, z: z0, w, h, step, y: b64(y) } };
}, [...box.split(',').map(Number), +(fine ?? .15)]);
writeFileSync(out, JSON.stringify(got)); const kinds = {}; got.items.forEach(([g]) => { const k = got.geoms[g].kind; kinds[k] ??= [0, 0]; kinds[k][0] += 1; kinds[k][1] += got.geoms[g].tris; }); console.log('件', got.items.length, '粗的', got.rough, '形状', got.geoms.length, kinds);
await b.close();
