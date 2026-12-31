/** 进城前把显卡的活先做完：身边用得着的画法先编译好、模型贴图先送上去，免得刚能走就卡住；远处的边走边在后台编。 */
import * as THREE from 'three';

const nap = (ms: number) => new Promise((done) => setTimeout(done, ms));
type Drawn = THREE.Object3D & { isMesh?: boolean; isPoints?: boolean; isLine?: boolean; isSprite?: boolean; isInstancedMesh?: boolean; isSkinnedMesh?: boolean; instanceColor?: unknown; geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
/** 同一种材质，用在单个物件、成排小件、带骨架的人身上，要各编一套；这里认出是不是同一套。 */
export const kindOf = (one: Drawn) => [one.isInstancedMesh ? 'i' : '', one.instanceColor ? 'c' : '', one.isSkinnedMesh ? 's' : '', one.type, Object.entries(one.geometry?.attributes ?? {}).map(([name, { itemSize }]) => (name === 'color' ? name + itemSize : name) /* 颜色占三位还是四位，要各编一份 */).sort().join('.'), ...[one.material ?? []].flat().map(({ uuid }) => uuid)].join('|');
const drawn = (one: Drawn) => Boolean(one.material && (one.isMesh || one.isPoints || one.isLine || one.isSprite));
/** 每一种只挑一件：first 是现在看得见的，later 是远处的、先收起来的。 */
export function sortKinds(scene: THREE.Object3D): { first: THREE.Object3D[]; later: THREE.Object3D[]; /** 都有哪几种。 */ kinds: Set<string> } {
  const seen = new Map<string, THREE.Object3D>(); const all = new Map<string, THREE.Object3D>();
  scene.traverseVisible((one) => { if (drawn(one)) { const key = kindOf(one); if (!seen.has(key)) seen.set(key, one); } });
  /* 标了 soon 的：这会儿没露面，但一进去就可能碰上，也算眼前的 */ scene.traverse((one) => { if (one.userData.soon && drawn(one)) { const key = kindOf(one); if (!seen.has(key)) seen.set(key, one); } });
  scene.traverse((one) => { if (drawn(one)) { const key = kindOf(one); if (!seen.has(key) && !all.has(key)) all.set(key, one); } });
  return { first: [...seen.values()], later: [...all.values()], kinds: new Set([...seen.keys(), ...all.keys()]) };
}
/** 只编译挑出来的这几件，灯光照整座城的算。three 只会逐个问「你底下有谁」，给它一个假的就行。 */
const compile = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, list: THREE.Object3D[]) => {
  renderer.compile({ traverse: (each: (one: THREE.Object3D) => void) => list.forEach(each), traverseVisible: () => {} } as unknown as THREE.Object3D, camera, scene);
};
/** 空演一遍：照常走完每一步，只是到了真要画的那一下不画，记下用的是哪种画法、画到哪里。影子、倒影、草、远树、脚下的影子各有各的画法，光看场景里有什么是数不全的。 */
type Shot = { object: THREE.Object3D; material: THREE.Material; side: THREE.Side; scene: THREE.Scene | null; camera: THREE.Camera; target: THREE.WebGLRenderTarget | null; tone: THREE.ToneMapping };
/** 正在空演：只画一次、存着用的东西（远树的贴片、水里的倒影）这时候画了不算数，正式画时要再来。done 是演完过几回。 */
export const REHEARSAL = { on: false, done: 0 };
export function rehearse(renderer: THREE.WebGLRenderer) {
  const real = renderer.renderBufferDirect; const seen = new Set<string>(); const fresh: Shot[] = []; const all: THREE.Object3D[] = []; /** 演的时候用过的画布；gone 是当场用完就还掉了的（远树拍贴片的那种）。 */ const known = new Set<THREE.WebGLRenderTarget>(); const gone = new Set<THREE.WebGLRenderTarget>(); REHEARSAL.on = true;
  renderer.renderBufferDirect = ((camera: THREE.Camera, scene: THREE.Scene | null, geometry: THREE.BufferGeometry, material: THREE.Material, object: Drawn) => {
    const target = renderer.getRenderTarget() as THREE.WebGLRenderTarget | null; const key = [material.uuid, material.side, object.isInstancedMesh, Boolean(object.instanceColor), object.isSkinnedMesh, geometry.attributes.color?.itemSize, Boolean(target), scene?.uuid].join();
    if (target && !known.has(target)) { known.add(target); target.addEventListener('dispose', () => gone.add(target)); }
    if (!seen.has(key)) { seen.add(key); fresh.push({ object: Object.create(object, { material: { value: material }, geometry: { value: geometry } }) as THREE.Object3D, material, side: material.side, scene: scene?.isScene ? scene : null, camera, target, tone: renderer.toneMapping }); }
  }) as unknown as typeof real;
  return {
    /** 把新记下的发去编译，返回还剩几样没发。发一样也要一百来毫秒，几十样一口气发完，页面会冻住十来秒，所以一回最多花 ms 毫秒。画影子没有自己的场景，灯光照 scene 的算。 */
    send: (scene: THREE.Scene, ms = Infinity) => {
      const until = performance.now() + ms; const back = renderer.getRenderTarget(); const tone = renderer.toneMapping;
      while (fresh.length) { const shot = fresh.shift()!; const { material } = shot; const { side } = material; material.side = shot.side; renderer.setRenderTarget(shot.target); renderer.toneMapping = shot.tone; compile(renderer, shot.scene ?? scene, shot.camera, [shot.object]); material.side = side; all.push(shot.object); if (performance.now() > until) break; }
      renderer.setRenderTarget(back); renderer.toneMapping = tone; gone.forEach((target) => target.dispose()); /* 还掉了的画布，上面一用又占上显存，再还一回；不然每换一次年代多留七张 */ return fresh.length;
    },
    /** 演完了，往后真画；返回用到的都有哪些。 */
    stop: () => { renderer.renderBufferDirect = real; REHEARSAL.on = false; REHEARSAL.done += 1; return all; /* 没发完的接着 send，会补进来 */ },
  };
}
async function settle(renderer: THREE.WebGLRenderer, alive: () => boolean, until: number, step: number, tell?: (done: number) => void) {
  while (alive() && performance.now() < until) { const list = (renderer.info.programs ?? []) as unknown as { isReady(): boolean }[]; const left = list.filter((one) => !one.isReady()).length; if (!left) return; tell?.(1 - left / list.length); await nap(step); }
}
/** 编译一发出去，这批料子要用哪些贴图就都知道了。趁着等编译，在后台线程解开图片、一张张送进显卡；留到头一帧再送，要当场解开几十张大图，画面卡住好几秒。
 *  图片还是原来那张（退出再进要用），只在送的时候借解好的用一下。 */
export async function sendPictures(renderer: THREE.WebGLRenderer, list: THREE.Object3D[], alive: () => boolean) {
  if (typeof createImageBitmap !== 'function') return; const { properties } = renderer as unknown as { properties: { get: (of: unknown) => { uniforms?: Record<string, { value: unknown }>; __version?: number } } }; const all = new Set<THREE.Texture>();
  const add = (one: unknown) => { const map = one as THREE.Texture | null; if (map?.isTexture && map.version > 0 && map.image instanceof HTMLImageElement && properties.get(map).__version !== map.version) all.add(map); };
  list.forEach((one) => [(one as Drawn).material ?? []].flat().forEach((material) => { Object.values(material).forEach(add); Object.values(properties.get(material).uniforms ?? {}).forEach((uniform) => [uniform?.value].flat().forEach(add)); }));
  const queue = [...all]; const lane = async () => {
    for (let map = queue.shift(); map; map = queue.shift()) {
      const image = map.image as HTMLImageElement; const { flipY } = map; let bitmap: ImageBitmap; try { bitmap = await createImageBitmap(await (await fetch(image.src, { cache: 'force-cache' })).blob(), { imageOrientation: flipY ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); } catch { continue; /* 解不开就留到画的时候再送 */ }
      if (alive() && map.image === image && properties.get(map).__version !== map.version && bitmap.width === image.naturalWidth) { map.image = bitmap; map.flipY = false; renderer.initTexture(map); map.image = image; map.flipY = flipY; } bitmap.close(); if (!alive()) return;
    }
  };
  await Promise.all(Array.from({ length: Math.max(2, Math.min(8, navigator.hardwareConcurrency - 2 || 4)) }, lane));
}
/** 一样一样发去编，每发几十毫秒就让一让。头一回来的电脑，发一样要一两百毫秒，八十样一口气发完，加载动画冻住二十多秒，点「离开」也没反应。 */
async function sendOff(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, list: THREE.Object3D[], alive: () => boolean, target: THREE.WebGLRenderTarget | null = null) {
  for (let at = 0; at < list.length;) { if (!alive()) return; const until = performance.now() + 30; const back = renderer.getRenderTarget(); renderer.setRenderTarget(target); do compile(renderer, scene, camera, [list[at++]]); while (at < list.length && performance.now() < until); renderer.setRenderTarget(back); renderer.getContext().flush(); await nap(0); }
}
/** 事先记下的那些，趁别的还在下载、在搭就发去编；贴图下好了（landed）也跟着送。 */
export async function compileAhead(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, list: THREE.Object3D[], landed: Promise<unknown>, alive: () => boolean) { await sendOff(renderer, scene, camera, list, alive); await landed; if (alive()) await sendPictures(renderer, list, alive); }
/** 人物的画法最费（一套能编两三秒），人一下好就先试穿一遍、发去编，不等城搭好。casters 是影子里的替身，画到纹理里，编的时候也得站在纹理上。 */
export async function compileCrew(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, group: THREE.Object3D, casters: THREE.Object3D, alive: () => boolean) {
  const all = (of: THREE.Object3D) => { const { first, later } = sortKinds(of); return [...first, ...later]; }; await sendOff(renderer, scene, camera, all(group), alive);
  const spare = new THREE.WebGLRenderTarget(1, 1); await sendOff(renderer, scene, camera, all(casters), alive, spare); spare.dispose();
}
/** 眼前看得见的先发去编译，不等；返回远处还没编的，和都有哪几种。 */
export function compileNear(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): { later: THREE.Object3D[]; kinds: Set<string> } { const { first, later, kinds } = sortKinds(scene); compile(renderer, scene, camera, first); return { later, kinds }; }
/** 等发出去的都编好，趁这工夫把贴图送进显卡（还没下好的先等 landed）。alive 变 false 或等太久就不等了，照常进城。 */
export const ready = (renderer: THREE.WebGLRenderer, list: THREE.Object3D[], alive: () => boolean, tell?: (done: number) => void, landed: Promise<unknown> = Promise.resolve(), most = 15_000) => Promise.all([settle(renderer, alive, performance.now() + most, 16, tell), landed.then(() => (alive() ? Promise.race([sendPictures(renderer, list, alive), nap(most)]) /* 有张图迟迟取不回来，也不能一直不放人进去 */ : undefined))]);
/** 分块搭城，刚搭出来的几块里有没见过的画法：编译好了再回来，这之前先别画。没有新画法就返回 null。 */
export function compileNew(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, groups: THREE.Object3D[], kinds: Set<string>, alive: () => boolean): Promise<void> | null {
  const list: THREE.Object3D[] = []; groups.forEach((group) => group.traverse((one) => { if (!drawn(one)) return; const key = kindOf(one); if (!kinds.has(key)) { kinds.add(key); list.push(one); } }));
  if (!list.length) return null; compile(renderer, scene, camera, list); return settle(renderer, alive, performance.now() + 5000, 30);
}
/** 远处的趁走路时一样一样编，编好一样再编下一样，不抢画面。 */
export async function compileLater(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, list: THREE.Object3D[], alive: () => boolean) {
  for (const one of list) { await nap(120); if (!alive()) return; compile(renderer, scene, camera, [one]); await settle(renderer, alive, performance.now() + 5000, 60); }
}
type Place = { houses: Array<{ room: string; skin?: string }>; gate?: unknown; fences: Array<{ draw: boolean }> };
type Rooms<T> = { sites: T[]; open: (site: T) => void; shut: (site: T) => void; /** 搭好的屋子都挂在它底下。 */ group?: THREE.Object3D };
/** 能进的屋子走近了才搭，墙面、门扇、家具有几种画法只有它用，头一回画要当场编译，卡住零点几秒。
 *  进城以后趁空把每一式的屋子各搭一间、发去编、当场收掉；搭和收在同一帧里做完，画面上看不见。 */
export async function compileRooms<T extends Place>(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, rooms: Rooms<T>, kinds: Set<string>, alive: () => boolean) {
  const { group } = rooms; if (!group) return; const spare = new THREE.WebGLRenderTarget(1, 1); /* 影子是画到纹理里的，编译时也得站在纹理上，编出来的才是同一份 */
  const darkSeen = new Set<string>(); const shades = new Map<string, THREE.MeshDepthMaterial>(); const darken = (one: THREE.Object3D, list: THREE.Object3D[]) => { const got = shadeOf(one, shades); if (!got || darkSeen.has(got[0])) return; darkSeen.add(got[0]); list.push(got[1]); };
  const send = (list: THREE.Object3D[]) => { if (!list.length) return; const back = renderer.getRenderTarget(); renderer.setRenderTarget(spare); compile(renderer, scene, camera, list); renderer.setRenderTarget(back); };
  /* 城里原有的，走近了才画影子，也先编好 */ { const list: THREE.Object3D[] = []; scene.traverse((one) => { if (drawn(one)) darken(one, list); }); send(list); }
  /* 每一式抽四间：同一式里摆什么是随机的，灯、帘子不一定间间都有 */ const met = new Map<string, number>(); const picks: T[] = [];
  rooms.sites.forEach((site) => { const parts = [...site.houses.map(({ room, skin }) => `${room}${skin ?? ''}`), site.gate ? '门' : '', site.fences.some(({ draw }) => draw) ? '墙' : ''].filter(Boolean); if (!parts.some((part) => (met.get(part) ?? 0) < 4)) return; parts.forEach((part) => met.set(part, (met.get(part) ?? 0) + 1)); picks.push(site); });
  for (const site of picks.slice(0, 40)) {
    await nap(160); if (!alive()) break; const was = new Set(group.children); rooms.open(site); const made = group.children.filter((one) => !was.has(one)); if (!made.length) continue; /* 人正在里头，本来就开着 */
    const fresh: THREE.Object3D[] = []; const dark: THREE.Object3D[] = []; made.forEach((one) => { one.updateMatrixWorld(true); one.traverse((item) => { if (!drawn(item)) return; const key = kindOf(item); if (kinds.has(key)) return; kinds.add(key); fresh.push(item); darken(item, dark); }); });
    if (fresh.length) compile(renderer, scene, camera, fresh); send(dark); rooms.shut(site); if (fresh.length) await settle(renderer, alive, performance.now() + 5000, 60);
  }
  spare.dispose(); if (alive()) performance.mark('进城:屋子编好');
}
/** 带贴图的料子画影子时，三维库要另编一份也带贴图的（镂空的更得带）；照它的规矩造一份一样的先编好。shades 是这一趟造过的：每次进城另起一份，不攥着上一座城的贴图。 */
function shadeOf(one: Drawn, shades: Map<string, THREE.MeshDepthMaterial>): [string, THREE.Object3D] | null {
  const paint = one.material as THREE.MeshStandardMaterial; if (!one.castShadow || !paint || Array.isArray(paint) || !(paint.map || paint.alphaMap) || (one as THREE.Mesh).customDepthMaterial) return null; const key = `${Boolean(paint.map)}${Boolean(paint.alphaMap)}${paint.alphaTest > 0}${paint.side}${paint.shadowSide}`;
  if (!shades.has(key)) shades.set(key, new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: paint.map, alphaMap: paint.alphaMap, alphaTest: paint.alphaTest, side: paint.shadowSide ?? (paint.side === THREE.FrontSide ? THREE.BackSide : paint.side === THREE.BackSide ? THREE.FrontSide : THREE.DoubleSide) })); return [`${key}${one.isInstancedMesh}${Boolean(one.instanceColor)}${one.isSkinnedMesh}`, Object.create(one, { material: { value: shades.get(key) } }) as THREE.Object3D];
}
/** 发出去还没编好的，等它们都编完。 */
export const compiled = (renderer: THREE.WebGLRenderer, most = 30_000) => settle(renderer, () => true, performance.now() + most, 120);
/** 离开时怎么收显卡里的东西。显卡说画法「编好了」以后，电脑的显卡驱动还在后台接着编十来秒；这时候丢画布、删画法，都得等它编完，
 *  页面跟着冻住（量过：头一回来，进城四秒就走，冻八秒多）。所以先记下要删什么、都不真删，等 quiet 说驱动该闲了，再把画布整块丢掉。返回的函数收场时叫。来回进出得快，最多只留一块没丢的，再多显存吃不消。 */
const waiting: Array<() => void> = [];
export function dropLater(renderer: THREE.WebGLRenderer, quiet: () => boolean, after = 20_000): () => void {
  const gl = renderer.getContext() as unknown as Record<string, unknown>; const bin: unknown[] = []; /* 攥着不放：没人用了，浏览器自己回收时一样要真删 */
  for (const name in gl) if (name.startsWith('delete')) gl[name] = (one: unknown) => { bin.push(one); };
  /** 丢掉以后就不再攥着，那一趟的内存才收得回来。 */ let held: THREE.WebGLRenderer | null = renderer; const drop = () => { if (!held) return; waiting.splice(waiting.indexOf(drop), 1); held.forceContextLoss(); held = null; bin.length = 0; };
  return () => { waiting[0]?.(); waiting.push(drop); void (async () => { await nap(after); while (held && !quiet()) await nap(1000); drop(); })(); };
}
/** 等显卡把已经交给它的画完。 */
export async function drained(renderer: THREE.WebGLRenderer, alive: () => boolean, most = 6000) {
  const gl = renderer.getContext() as WebGL2RenderingContext; const mark = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!mark) return; gl.flush(); const from = performance.now();
  while (alive() && performance.now() - from < most && gl.clientWaitSync(mark, 0, 0) === gl.TIMEOUT_EXPIRED) await nap(8);
  if (alive()) gl.deleteSync(mark);
}
