/** 太阳影子分远近两张，画在同一张贴图里，不多占贴图位子。
 *  远的罩住身边一大片，格子粗；近的只罩二三十米，格子细，树干上的叶影、栏杆影才看不出方格。
 *  贴图横着分三格：两格正在用，空着的一格用来画新的。走动时要重画，就在空格里画，画齐了再换上，不会看见画了一半的影子。
 *  远近两张不在同一帧画。换时辰、换地方才两张当帧画完。 */
import * as THREE from 'three';

/** uSunNear：近图中心在远图上的位置、放大倍数（0 是没分两张）、两张深浅差多少。uSunTile：远的、近的各在第几格，一共几格。 */
export const SUNMAP = { uSunNear: { value: new THREE.Vector4(0, 0, 0, 0) }, uSunTile: { value: new THREE.Vector3(0, 0, 1) } };
/** 投影子的东西变了（换了细模型、门开了、荷花换了一片），在这里打个招呼，过几帧就换上新影子，不会当帧顿一下。 */
export const SUN_ASK = { far: false, near: false };

/** 接在算影子那段代码里。每个点只查一张：近处查细的，远处查粗的，交接的一圈里两种点细细地掺着，看不出线，也不用两张都算。
 *  sunSoft 是柔边的，三乘三格按远近加权，柔边正好跟格子一样宽；sunFour 四格，给近处的叶子；sunQuick 只看两个点，给远一些的叶子。 */
export const SUN_PIXEL = `uniform vec4 uSunNear; uniform vec3 uSunTile;
  float sunCell(sampler2D map, ivec2 at, float z) { return step(z, unpackRGBAToDepth(texelFetch(map, at, 0))); }
  /* 换算到贴图上的第几格；z 顺带改成这张图用的深浅 */
  vec2 sunSpot(sampler2D map, vec2 p, inout float z) { vec2 size = vec2(textureSize(map, 0)); if (uSunNear.z <= 0.0) return clamp(p * size, vec2(1.5), size - 1.5); size.x /= uSunTile.z;
    vec2 q = (p - uSunNear.xy) * uSunNear.z; float grit = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))); float near = step(max(abs(q.x), abs(q.y)), .40 + .08 * grit);
    z += near * uSunNear.w; return clamp(mix(p, q + .5, near) * size, vec2(1.5), size - 1.5) + vec2(mix(uSunTile.x, uSunTile.y, near) * size.x, 0.0); }
  float sunSoft(sampler2D map, vec3 c) { float z = c.z; vec2 at = sunSpot(map, c.xy, z); ivec2 i = ivec2(at); vec2 f = fract(at), g = 1.0 - f;
    return .25 * (g.y * (g.x * sunCell(map, i + ivec2(-1, -1), z) + sunCell(map, i + ivec2(0, -1), z) + f.x * sunCell(map, i + ivec2(1, -1), z)) + g.x * sunCell(map, i + ivec2(-1, 0), z) + sunCell(map, i, z) + f.x * sunCell(map, i + ivec2(1, 0), z)
      + f.y * (g.x * sunCell(map, i + ivec2(-1, 1), z) + sunCell(map, i + ivec2(0, 1), z) + f.x * sunCell(map, i + ivec2(1, 1), z))); }
  float sunFour(sampler2D map, vec3 c) { float z = c.z; vec2 at = sunSpot(map, c.xy, z) - .5; ivec2 i = ivec2(at); vec2 f = fract(at); return mix(mix(sunCell(map, i, z), sunCell(map, i + ivec2(1, 0), z), f.x), mix(sunCell(map, i + ivec2(0, 1), z), sunCell(map, i + ivec2(1, 1), z), f.x), f.y); }
  float sunQuick(sampler2D map, vec3 c, vec2 jit) { float z = c.z; vec2 at = sunSpot(map, c.xy, z); return .5 * (sunCell(map, ivec2(at + jit), z) + sunCell(map, ivec2(at - jit), z)); }
`;

/** 一格多少像素；三格加起来和原来一整张差不多大。 */
const SIZE = { small: 1024, plain: 2048, fine: 2560 };
/** 还没换上新质感时，老料子不认分格，用一整张。 */
const WHOLE = { small: 1536, plain: 3072, fine: 4096 };
/** 走动时怎么重画。apart：远近错开，不在同一帧画。parts：远的、近的各分几帧画完；每画一次有五到九毫秒省不掉的开销，虹桥量过，再分份最慢一帧没降、平均反倒慢了，所以都是一帧画完。量速度时可以改。 */
export const SUN_PACE = { parts: [1, 1] as [number, number], apart: true };
/** 名字这样结尾的只投近处的影子（荷花的省面替身），远的那张不画。 */
const NEAR_ONLY = '影子';
const DEEP = 899; const LAMP_LAYER = 31;
export type SunWant = {
  tier: keyof typeof SIZE; /** 新质感换上了没有。 */ split: boolean; /** 太阳在哪边。 */ from: readonly [number, number, number];
  /** 远的罩多大、中心在哪。 */ far: readonly [reach: number, x: number, z: number]; /** 近的。 */ near: readonly [reach: number, x: number, y: number, z: number];
  /** 不进这张图的东西（主角的影子另画）。 */ hide: THREE.Object3D; /** 当帧画完，不分帧。 */ hurry: boolean;
};
/** 一张画好的影子：在第几格、罩多大、中心在光的眼里是哪、世界原点在光的眼里是哪。 */
type Sheet = { tile: number; reach: number; x: number; y: number; origin: THREE.Vector3; matrix: THREE.Matrix4 };
type Job = { half: 0 | 1; sheet: Sheet; all: THREE.Object3D[]; parts: Array<Set<THREE.Object3D>>; at: number };

export function makeSunMap(sun: THREE.DirectionalLight) {
  const shadow = sun.shadow as THREE.DirectionalLightShadow & { _frameExtents: THREE.Vector2; _viewportCount: number; _viewports: THREE.Vector4[]; _frustum: THREE.Frustum }; const { uSunNear, uSunTile } = SUNMAP;
  // 远近各用一个相机：three 看相机没换就不把新的取景范围传给显卡。
  const eyes = [0, 1].map(() => new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1 + DEEP)); const half = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); const see = new THREE.Matrix4(); const ball = new THREE.Sphere(); const target = new THREE.Vector3();
  /** 只看得见灯的相机：借它让 three 单画影子，不用把整个场景多画一遍。 */ const blind = new THREE.Camera(); const speck = new THREE.WebGLRenderTarget(1, 1); const rect = new THREE.Vector4();
  const used: [Sheet | null, Sheet | null] = [null, null]; const seats = [new THREE.Vector4(1e9), new THREE.Vector4(1e9)]; let job: Job | null = null; let [key, tiles] = ['', 1];
  shadow._viewportCount = 0; shadow.updateMatrices = (() => { if (!job) return; blind.layers.mask = -1; if (shadow.map?.scissorTest) painter!.state.scissor(rect); }) as typeof shadow.updateMatrices; let painter: THREE.WebGLRenderer | null = null;

  const begin = (which: 0 | 1, want: SunWant, scene: THREE.Scene, count: number): Job => {
    const eye = eyes[which]; const [reach, x, y, z] = which ? want.near : [want.far[0], want.far[1], 0, want.far[2]]; seats[which].set(x, y, z, reach);
    eye.position.set(x + want.from[0], y + want.from[1], z + want.from[2]); eye.lookAt(target.set(x, y, z)); eye.updateMatrixWorld(true);
    // 按格子对齐，格子钉在世界上，不跟人走，换上新的一张时影子边上不跳。
    const origin = new THREE.Vector3().applyMatrix4(eye.matrixWorldInverse); const grain = (reach * 2) / shadow.mapSize.x; const [mx, my] = [origin.x - Math.round(origin.x / grain) * grain, origin.y - Math.round(origin.y / grain) * grain];
    Object.assign(eye, { left: mx - reach, right: mx + reach, bottom: my - reach, top: my + reach }); eye.updateProjectionMatrix(); see.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); shadow._frustum.setFromProjectionMatrix(see);
    const tile = [0, 1, 2].find((one) => one < tiles && used[0]?.tile !== one && used[1]?.tile !== one) ?? 0;
    // 照得到的、投影子的东西按面数分成差不多重的几份。
    const all: THREE.Object3D[] = []; const heavy: Array<[THREE.Object3D, number]> = [];
    const walk = (one: THREE.Object3D) => { if ((one as THREE.Light).isLight) { one.layers.enable(LAMP_LAYER); return; }
      if (!one.visible || one === want.hide) { if (one === want.hide) one.traverse((part) => { if (part.castShadow) all.push(part); }); return; }
      if (one.castShadow) { all.push(one); const mesh = one as THREE.InstancedMesh; const shape = mesh.geometry as THREE.BufferGeometry | undefined;
        if (shape && (which || !one.name.endsWith(NEAR_ONLY))) { let inside = true; if (one.frustumCulled) { const own = mesh.isInstancedMesh ? (mesh.boundingSphere ?? (mesh.computeBoundingSphere(), mesh.boundingSphere)) : (shape.boundingSphere ?? (shape.computeBoundingSphere(), shape.boundingSphere)); inside = !own || shadow._frustum.intersectsSphere(ball.copy(own).applyMatrix4(one.matrixWorld)); }
          if (inside) heavy.push([one, 3000 + Math.min(shape.drawRange.count, shape.index?.count ?? shape.attributes.position?.count ?? 0) * (mesh.isInstancedMesh ? mesh.count : 1)]); } }
      one.children.forEach(walk);
    }; walk(scene);
    const parts = Array.from({ length: count }, () => new Set<THREE.Object3D>()); const load = parts.map(() => 0); heavy.sort((a, b) => b[1] - a[1]).forEach(([one, weight]) => { const lightest = load.indexOf(Math.min(...load)); parts[lightest].add(one); load[lightest] += weight; });
    return { half: which, sheet: { tile, reach, x: mx, y: my, origin, matrix: new THREE.Matrix4().multiplyMatrices(half, see) }, all, parts, at: 0 };
  };
  /** 画一份。 */
  const pass = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, settled: boolean) => {
    const { half: which, sheet, all, parts, at } = job!; painter = renderer; const size = shadow.mapSize.x; const eye = eyes[which]; see.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse); shadow._frustum.setFromProjectionMatrix(see);
    shadow.camera = eye; shadow._viewportCount = 1; shadow._viewports[0] = new THREE.Vector4(sheet.tile, 0, 1, 1); rect.set(sheet.tile * size, 0, size, size); if (shadow.map) { shadow.map.scissorTest = true; if (at) shadow.map.scissor.set(0, 0, 0, 0); else shadow.map.scissor.copy(rect); /* 头一份先把这一格擦干净，后几份接着画 */ }
    all.forEach((one) => { one.castShadow = parts[at].has(one); }); const [back, sky, moves] = [renderer.getRenderTarget(), scene.background, scene.matrixWorldAutoUpdate]; scene.background = null; if (settled) scene.matrixWorldAutoUpdate = false; blind.layers.set(LAMP_LAYER);
    renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(speck); renderer.render(scene, blind); renderer.setRenderTarget(back);
    scene.background = sky; scene.matrixWorldAutoUpdate = moves; all.forEach((one) => { one.castShadow = true; }); shadow._viewportCount = 0; if (shadow.map) { shadow.map.scissorTest = true; shadow.map.scissor.set(0, 0, 0, 0); /* 别处误叫一声重画也擦不掉 */ } job!.at += 1; if (job!.at < parts.length) return;
    used[which] = sheet; job = null; if (!which) shadow.matrix.copy(sheet.matrix); const [far, near] = used; uSunTile.value.set(far?.tile ?? 0, near?.tile ?? 0, tiles);
    if (!far || !near) { uSunNear.value.z = 0; return; } const [dx, dy, dz] = [near.origin.x - far.origin.x, near.origin.y - far.origin.y, near.origin.z - far.origin.z];
    uSunNear.value.set(.5 + (near.x - dx - far.x) / (far.reach * 2), .5 + (near.y - dy - far.y) / (far.reach * 2), far.reach / near.reach, .00011 - dz / DEEP);
  };
  /** 每帧叫一次：该重画就画一份，不该就什么也不做。画正图之前叫。 */
  const draw = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, want: SunWant) => {
    const now = `${want.tier}${want.split}`; const [reach, x, z] = want.far; const [close, nx, ny, nz] = want.near; let { hurry } = want;
    if (now !== key) { key = now; hurry = true; tiles = want.split ? 3 : 1; used[0] = used[1] = null; shadow.mapSize.setScalar((want.split ? SIZE : WHOLE)[want.tier]); shadow._frameExtents.set(tiles, 1); shadow.map?.dispose(); shadow.map = null; }
    const far = Math.hypot(x - seats[0].x, z - seats[0].z); const near = Math.hypot(nx - seats[1].x, ny - seats[1].y, nz - seats[1].z); if (far > reach * .75) hurry = true;
    if (hurry) { SUN_ASK.far = SUN_ASK.near = false; job = begin(0, want, scene, 1); pass(renderer, scene, false); if (want.split) { job = begin(1, want, scene, 1); pass(renderer, scene, true); } return; }
    if (!job) {
      const [askNear, askFar] = [near > close * .25 || Math.abs(seats[1].w - close) > close * .1 || SUN_ASK.near, far > reach * .25 || Math.abs(seats[0].w - reach) > 12 || SUN_ASK.far];
      if (want.split && !SUN_PACE.apart && (askNear || askFar)) { SUN_ASK.far = SUN_ASK.near = false; job = begin(1, want, scene, 1); pass(renderer, scene, true); job = begin(0, want, scene, 1); }
      else if (want.split && askNear) { SUN_ASK.near = false; job = begin(1, want, scene, SUN_PACE.parts[1]); } else if (askFar || askNear) { SUN_ASK.far = SUN_ASK.near = false; job = begin(0, want, scene, want.split ? SUN_PACE.parts[0] : 1); }
    }
    if (job) pass(renderer, scene, true);
  };
  return { draw, busy: () => Boolean(job), dispose: () => speck.dispose() };
}
