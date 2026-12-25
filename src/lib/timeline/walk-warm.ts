/** 进城前把显卡的活先做完：身边用得着的画法先编译好、模型贴图先送上去，免得刚能走就卡住；远处的边走边在后台编。 */
import type * as THREE from 'three';

const nap = (ms: number) => new Promise((done) => setTimeout(done, ms));
type Drawn = THREE.Object3D & { isMesh?: boolean; isPoints?: boolean; isLine?: boolean; isSprite?: boolean; isInstancedMesh?: boolean; isSkinnedMesh?: boolean; instanceColor?: unknown; geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
/** 同一种材质，用在单个物件、成排小件、带骨架的人身上，要各编一套；这里认出是不是同一套。 */
export const kindOf = (one: Drawn) => [one.isInstancedMesh ? 'i' : '', one.instanceColor ? 'c' : '', one.isSkinnedMesh ? 's' : '', one.type, Object.keys(one.geometry?.attributes ?? {}).sort().join('.'), ...[one.material ?? []].flat().map(({ uuid }) => uuid)].join('|');
const drawn = (one: Drawn) => Boolean(one.material && (one.isMesh || one.isPoints || one.isLine || one.isSprite));
/** 每一种只挑一件：first 是现在看得见的，later 是远处的、先收起来的。 */
export function sortKinds(scene: THREE.Object3D): { first: THREE.Object3D[]; later: THREE.Object3D[] } {
  const seen = new Map<string, THREE.Object3D>(); const all = new Map<string, THREE.Object3D>();
  scene.traverseVisible((one) => { if (drawn(one)) { const key = kindOf(one); if (!seen.has(key)) seen.set(key, one); } });
  scene.traverse((one) => { if (drawn(one)) { const key = kindOf(one); if (!seen.has(key) && !all.has(key)) all.set(key, one); } });
  return { first: [...seen.values()], later: [...all.values()] };
}
/** 只编译挑出来的这几件，灯光照整座城的算。three 只会逐个问「你底下有谁」，给它一个假的就行。 */
const compile = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, list: THREE.Object3D[]) => {
  renderer.compile({ traverse: (each: (one: THREE.Object3D) => void) => list.forEach(each), traverseVisible: () => {} } as unknown as THREE.Object3D, camera, scene);
};
async function settle(renderer: THREE.WebGLRenderer, alive: () => boolean, until: number, step: number) {
  while (alive() && performance.now() < until && (renderer.info.programs as unknown as { isReady(): boolean }[] | null)?.some((one) => !one.isReady())) await nap(step);
}
/** 眼前看得见的一起编译，等它们好了再回来；返回远处还没编的。alive 变 false 或等太久就不等了，照常进城。 */
export async function compileNear(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, alive: () => boolean, most = 15_000): Promise<THREE.Object3D[]> {
  const { first, later } = sortKinds(scene); compile(renderer, scene, camera, first); await settle(renderer, alive, performance.now() + most, 16); return later;
}
/** 远处的趁走路时一样一样编，编好一样再编下一样，不抢画面。 */
export async function compileLater(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, list: THREE.Object3D[], alive: () => boolean) {
  for (const one of list) { await nap(120); if (!alive()) return; compile(renderer, scene, camera, [one]); await settle(renderer, alive, performance.now() + 5000, 60); }
}
/** 等显卡把已经交给它的画完。 */
export async function drained(renderer: THREE.WebGLRenderer, alive: () => boolean, most = 6000) {
  const gl = renderer.getContext() as WebGL2RenderingContext; const mark = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!mark) return; gl.flush(); const from = performance.now();
  while (alive() && performance.now() - from < most && gl.clientWaitSync(mark, 0, 0) === gl.TIMEOUT_EXPIRED) await nap(8);
  if (alive()) gl.deleteSync(mark);
}
