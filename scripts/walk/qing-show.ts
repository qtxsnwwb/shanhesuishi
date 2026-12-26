/** 清朝人陈列：开发时看样子用，不进网站。开着开发服务器，在浏览器里 import('/scripts/walk/qing-show.ts') 再调 show()。 */
import * as THREE from 'three';
import type { City, Dress } from '../../src/lib/timeline/city-model';
import { loadCast, makeCrowd, makeHero, type Folk, type HeroId } from '../../src/lib/timeline/walk-people';
import { loadQing, makeQingCrowd, post, QING_NAMES, type QingRole } from '../../src/lib/timeline/walk-people-qing';
import { AIRS, LOOKS, makeSky, type Hour } from '../../src/lib/timeline/walk-sky';
import { AIR, useTone } from '../../src/lib/timeline/walk-skin';

type One = { role: QingRole; x: number; z?: number; /** 度，0 是朝着镜头。 */ way?: number; phase?: number; moving?: boolean; color?: number; look?: number };
type Shot = { list: One[]; from: [number, number, number]; to: [number, number, number]; fov?: number; hour?: Hour; far?: boolean; /** 名字写在脚下。 */ names?: boolean; /** 光放柔：拍头像用。 */ soft?: boolean; /** 只要这几种，别的还没做好时用。 */ roles?: QingRole[]; w?: number; h?: number };
let stage: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; crowd: ReturnType<typeof makeQingCrowd>; sky: ReturnType<typeof makeSky>; sun: THREE.DirectionalLight; ground: THREE.Mesh; tags: HTMLElement } | null = null;
const ALL: Folk[] = ['man', 'woman', 'porter', 'guard', 'monk', 'elder', 'farmer', 'warden', 'official', 'eunuch', 'maid', 'consort', 'student'];

async function open(roles?: QingRole[]) {
  if (stage) return stage; const [set, hair] = await Promise.all([roles ? loadQing([], roles) : loadQing(ALL, ['banner', 'player', 'playerlady', 'prince', 'fujin', 'fujinearly', 'houseguard', 'servant']), new THREE.TextureLoader().loadAsync('/walk/heads/hair.webp')]); if (!set) throw new Error('清朝的人没下载成'); hair.colorSpace = THREE.SRGBColorSpace; hair.anisotropy = 4;
  document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;background:#888;overflow:hidden;font:600 15px "Microsoft YaHei",sans-serif;color:#fff';
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); document.body.append(renderer.domElement); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; useTone(renderer);
  const scene = new THREE.Scene(); const camera = new THREE.PerspectiveCamera(30, 1, .1, 4000); const sky = makeSky({ name: '清', walk: {} } as unknown as City, false); scene.add(sky.group); sky.deepen(renderer, scene);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(3072); sun.shadow.normalBias = .02; Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 500 }); scene.add(sun, sun.target);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a8f80, roughness: .95 })); ground.receiveShadow = true; scene.add(ground);
  const crowd = makeQingCrowd(set, hair, 60); crowd.group.children.forEach((mesh) => { mesh.castShadow = false; }); scene.add(crowd.group); const tags = document.createElement('div'); document.body.append(tags);
  stage = { renderer, scene, camera, crowd, sky, sun, ground, tags }; return stage;
}
export async function show({ list, from, to, fov = 30, hour = 'day', far = false, names = false, soft = false, roles, w = 1600, h = 900 }: Shot) {
  const { renderer, scene, camera, crowd, sky, sun, tags } = await open(roles); if (list.length) { cast.forEach((one) => one.dispose()); cast = []; crowd.group.visible = true; if (street) street.group.visible = false; } renderer.setSize(w, h); camera.fov = fov; camera.aspect = w / h; camera.position.set(...from); camera.lookAt(...to); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  sky.set(hour); const air = AIRS[hour]; sun.color.setRGB(...air.sun); sun.intensity = air.power; sun.position.set(...LOOKS[hour].from); renderer.toneMappingExposure = air.bright; renderer.toneMapping = THREE.CustomToneMapping; scene.environmentIntensity = AIR.uAmple.value = air.env; if (soft) { sun.intensity *= .42; scene.environmentIntensity = AIR.uAmple.value = air.env * 1.55; }
  const folks = list.map((one, i) => ({ kind: 'man' as Folk, role: one.role, x: one.x, y: 0, z: one.z ?? 0, way: ((one.way ?? 0) * Math.PI) / 180, size: ['maid', 'consort', 'dame', 'bannerwoman', 'hanwoman', 'girl', 'playerlady', 'fujin', 'fujinearly', 'servant'].includes(one.role) ? .93 : 1, phase: one.phase ?? i * 1.7, moving: one.moving ?? false, go: one.moving ? 1 : 0, doing: 0, robe: 0, color: one.color ?? i * 7, look: one.look ?? .5 }));
  post.bannerAt = (x) => Math.abs(Math.round(x * 1.7 + 40)) % 8; crowd.draw(folks, far ? { x: 9999, z: 0 } : { x: camera.position.x * 0, z: 0 }); renderer.render(scene, camera); await new Promise((done) => { setTimeout(done, 200); }); renderer.render(scene, camera);
  tags.innerHTML = ''; if (names) for (const one of folks) { const at = new THREE.Vector3(one.x, -.02, one.z + .32).project(camera); const tag = document.createElement('span'); tag.textContent = QING_NAMES[one.role]; tag.style.cssText = `position:fixed;transform:translateX(-50%);left:${(at.x * .5 + .5) * w}px;top:${(.5 - at.y * .5) * h}px;text-shadow:0 1px 3px #000;white-space:nowrap`; tags.append(tag); }
  const { triangles, calls } = renderer.info.render; return `面 ${triangles} 批 ${calls} 贴图 ${renderer.info.memory.textures}`;
}
/** 别的朝代的路人，近看用：kind 是哪种人，color 挑脸，robe 是衣服颜色。 */
let street: { group: THREE.Group; draw: (folks: never[], me: { x: number; z: number }) => void; dress: string } | null = null;
export async function folk({ dress, list, ...shot }: { dress: Dress; list: Array<{ kind: Folk; x: number; z?: number; way?: number; robe?: number; color?: number; size?: number; go?: number }> } & Omit<Shot, 'list'>) {
  const { scene, crowd } = await open(); crowd.group.visible = false; if (street && street.dress !== dress) { street.group.removeFromParent(); street = null; }
  if (!street) { const cast = await loadCast(dress, 'scholar', ALL); street = { ...makeCrowd(cast!, 20), dress } as unknown as typeof street; scene.add(street!.group); }
  street!.group.visible = true; const me = shot.far ? { x: 9999, z: 0 } : { x: 0, z: 0 }; street!.draw(list.map((one, i) => ({ kind: one.kind, x: one.x, y: 0, z: one.z ?? 0, way: ((one.way ?? 0) * Math.PI) / 180, size: one.size ?? 1, phase: i * 1.7, go: one.go ?? 0, doing: 0, robe: one.robe ?? 0x7a6a4c, color: one.color ?? 0, look: .5 })) as never[], me); return show({ ...shot, list: [] });
}
/** 主角穿清朝衣服的样子。 */
export async function hero(id: HeroId, walked = 0) { const { scene } = await open(); const cast = await loadCast('qing', id, []); const one = makeHero(cast!); one.step(walked, walked ? 1 : 0); scene.add(one.group); return one; }
/** 主角排成一排，一人一个朝向：到清朝的正、侧、背。late 是嘉庆以后；pace 1 走、2 跑，walked 是走了几米。 */
let cast: ReturnType<typeof makeHero>[] = [];
/** 天空：换成素墙拍完头像，再换回来。 */ let plain: THREE.Scene['background'] = null;
function paper() { const canvas = Object.assign(document.createElement('canvas'), { width: 300, height: 400 }); const pen = canvas.getContext('2d')!; const glow = pen.createRadialGradient(150, 170, 20, 150, 200, 270); glow.addColorStop(0, '#dcc293'); glow.addColorStop(1, '#8d6c44'); pen.fillStyle = glow; pen.fillRect(0, 0, 300, 400); const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; return map; }
export async function heroes({ ids, late = false, walked = 0, pace = 0, wall = false, list, ...shot }: { ids: HeroId[]; late?: boolean; walked?: number; pace?: number; /** 选人界面的头像：背后换成一面素墙。 */ wall?: boolean; list: Array<{ x: number; way: number }> } & Omit<Shot, 'list'>) {
  const { scene, crowd, sky, ground } = await open(); crowd.group.visible = false; if (street) street.group.visible = false; sky.group.visible = ground.visible = !wall; plain ??= scene.background; scene.background = wall ? paper() : plain; cast.forEach((one) => one.dispose()); cast = [];
  for (const [i, { x, way }] of list.entries()) { const one = makeHero((await loadCast('qing', ids[i % ids.length], []))!, late); one.group.position.x = x; one.group.rotation.y = (way * Math.PI) / 180; one.step(walked, pace); scene.add(one.group); cast.push(one); }
  const said = await show({ ...shot, soft: wall, list: [] }); return said;
}
export { makeCrowd };
