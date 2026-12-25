/** 都城立体模型：和平面图吃同一份数据，城墙、宫殿、坊市按类别盖成房子。
 *  房屋的高度和大小都放大过，只表示那里是什么地方，不是逐座复原（页面上写明）。
 *  平时不重画，转动镜头或换步时才画，省电。按需载入。 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { gridCells, isLive, ringArea, ringCenter, zoneRing, type City, type CityBuild, type CityKind, type CityWall, type CityZone, type Point } from './city-model';

const M = 100; // 100 米 = 场景里 1 个单位
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const COLOR = {
  ground: 0xc3c595, street: 0xe9e0c8, ward: 0xd6c9a2, court: 0xdccb9f, palace: 0xdcc4ae, market: 0xc3d0c4, temple: 0xd3d2aa, garden: 0xaebf86, water: 0x86b3c1, hill: 0xa3ad72,
  earthWall: 0xb8a37c, brickWall: 0x8f8d84, ruin: 0xb7a67d, plaster: 0xe9dcc0, mud: 0xcdb487, red: 0xa9493a, wood: 0x7d4a33, stone: 0xefe8d6,
  greyRoof: 0x6d7a80, houseRoof: 0x97978d, thatch: 0xb39c6c, yellowRoof: 0xdba63a, blueRoof: 0x44719c, ridge: 0xd9d3c0, tree: 0x6f8a4b, darkTree: 0x536f41, gate: 0x3a2f26, new: 0xa8322a,
};
const KIND_GROUND: Record<CityKind, number> = { palace: COLOR.palace, court: COLOR.court, market: COLOR.market, temple: COLOR.temple, garden: COLOR.garden, ward: COLOR.ward, water: COLOR.water, hill: COLOR.hill, bridge: COLOR.wood };
const KIND_BUILD: Record<CityKind, CityBuild> = { palace: 'halls', court: 'offices', market: 'shops', temple: 'altar', garden: 'trees', ward: 'houses', water: 'none', hill: 'none', bridge: 'none' };

/** 固定的伪随机：同一座城每次打开都一样。 */
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

/** 三角形顶点表做成几何体（按面取法线，棱角分明）。 */
function solid(faces: number[][][]) {
  const position = faces.flatMap((face) => face.slice(2).flatMap((_, i) => [face[0], face[i + 1], face[i + 2]])).flat();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  return geometry;
}
/** 庑殿顶：四面坡，檐口往外撇、四角微翘。长宽高都是 1，屋脊沿东西向。 */
function hipRoof() {
  const ring = (x: number, z: number, y: number) => [[-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z]];
  const eave = ring(.5, .5, .16); const mid = ring(.37, .26, .36); const left = [-.26, 1, 0]; const right = [.26, 1, 0];
  const side = (i: number) => { const j = (i + 1) % 4; const m = [(eave[i][0] + eave[j][0]) / 2, 0, (eave[i][2] + eave[j][2]) / 2]; return [[eave[j], m, mid[j]], [m, mid[i], mid[j]], [m, eave[i], mid[i]]]; };
  return solid([...[0, 1, 2, 3].flatMap(side), [mid[1], mid[0], left, right], [mid[3], mid[2], right, left], [mid[2], mid[1], right], [mid[0], mid[3], left], [eave[0], eave[1], eave[2], eave[3]]]);
}
/** 悬山顶：两面坡，民房和店铺用。 */
const gableRoof = () => solid([
  [[-.5, 0, .5], [.5, 0, .5], [.5, 1, 0], [-.5, 1, 0]], [[.5, 0, -.5], [-.5, 0, -.5], [-.5, 1, 0], [.5, 1, 0]],
  [[.5, 0, .5], [.5, 0, -.5], [.5, 1, 0]], [[-.5, 0, -.5], [-.5, 0, .5], [-.5, 1, 0]],
]);
const SHAPES = {
  box: () => new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0),
  hip: hipRoof,
  gable: gableRoof,
  spire: () => new THREE.ConeGeometry(.7071, 1, 4).rotateY(Math.PI / 4).translate(0, .5, 0),
  drum: () => new THREE.CylinderGeometry(.5, .5, 1, 28).translate(0, .5, 0),
  cone: () => new THREE.ConeGeometry(.5, 1, 28).translate(0, .5, 0),
  tree: () => new THREE.IcosahedronGeometry(.5, 0).translate(0, .5, 0),
};
type Shape = keyof typeof SHAPES;

/** 同一种形状的零件攒在一起一次画完。 */
class Kit {
  private parts = new Map<Shape, Array<{ matrix: THREE.Matrix4; color: number }>>();
  constructor(private shapes: Map<Shape, THREE.BufferGeometry>, private material: THREE.Material, readonly lift: (x: number, z: number) => number = () => 0) {}
  add(shape: Shape, x: number, y: number, z: number, w: number, h: number, d: number, color: number, turn = 0) {
    const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y + this.lift(x, z), z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(w, h, d));
    this.parts.set(shape, [...(this.parts.get(shape) ?? []), { matrix, color }]);
  }
  build(group: THREE.Group) {
    const color = new THREE.Color();
    this.parts.forEach((items, shape) => {
      if (!this.shapes.has(shape)) this.shapes.set(shape, SHAPES[shape]());
      const mesh = new THREE.InstancedMesh(this.shapes.get(shape)!, this.material, items.length);
      items.forEach((item, i) => { mesh.setMatrixAt(i, item.matrix); mesh.setColorAt(i, color.setHex(item.color)); });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    });
  }
}

const inRing = (ring: Point[], x: number, y: number) => {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]; const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};
const toSegment = (x: number, y: number, [ax, ay]: Point, [bx, by]: Point) => {
  const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
  return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
};

type Hall = { roof: number; body?: number; tiers?: number; base?: number };
/** 一座殿：台基、屋身、屋顶；tiers 是重檐层数。 */
function hall(kit: Kit, x: number, z: number, w: number, d: number, h: number, { roof, body = COLOR.red, tiers = 1, base = .16 }: Hall, y = 0) {
  if (base) kit.add('box', x, y, z, w * 1.22, h * base, d * 1.32, COLOR.stone);
  let at = y + h * base;
  for (let i = 0; i < tiers; i += 1) {
    const k = 1 - i * .2;
    const wall = h * (i ? .16 : .34);
    kit.add('box', x, at, z, w * k, wall, d * k, body);
    at += wall;
    const top = i === tiers - 1;
    const rise = h * (top ? .56 : .32);
    kit.add('hip', x, at - h * .03, z, w * k * 1.24, rise, d * k * 1.42, roof);
    // 正脊和两头的鸱吻。
    if (top && w > .8) {
      kit.add('box', x, at + rise - h * .05, z, w * k * .68, h * .05, d * k * .08, COLOR.ridge);
      if (w > 1.6) [-1, 1].forEach((side) => kit.add('box', x + side * w * k * .33, at + rise - h * .03, z, w * k * .035, h * .12, d * k * .09, COLOR.ridge));
    }
    at += top ? 0 : h * .12;
  }
}
/** 沿折线立墙：每段一块长条，转角补一块。 */
function wallAlong(kit: Kit, points: Point[], closed: boolean, height: number, thick: number, color: number) {
  const ring = closed ? [...points, points[0]] : points;
  ring.slice(1).forEach(([bx, by], i) => {
    const [ax, ay] = ring[i];
    const whole = Math.hypot(bx - ax, by - ay) / M;
    const turn = -Math.atan2(by - ay, bx - ax);
    // 有山坡的地方切成短段，跟着地势走；平地一整段。
    const probes = Array.from({ length: 9 }, (_, k) => kit.lift((ax + ((bx - ax) * k) / 8) / M, (ay + ((by - ay) * k) / 8) / M));
    const pieces = probes.some((value) => value > .05) ? Math.max(1, Math.ceil(whole / .9)) : 1;
    for (let k = 0; k < pieces; k += 1) {
      const t = (k + .5) / pieces; const length = whole / pieces;
      const [mx, mz] = [(ax + (bx - ax) * t) / M, (ay + (by - ay) * t) / M];
      kit.add('box', mx, 0, mz, length + thick, height, thick, color, turn);
      // 墙顶女墙：略窄的一道，颜色浅些，远看有层次。
      if (height > .8) kit.add('box', mx, height, mz, length + thick, height * .12, thick * .55, COLOR.plaster, turn);
    }
  });
}

export type City3D = { setStep: (step: number) => void; select: (id: string, fly: boolean) => void; setToday: (on: boolean) => void; home: () => void; dispose: () => void };

export function createCity3D(host: HTMLElement, city: City, { onPick }: { onPick: (id: string) => void }): City3D {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const small = window.innerWidth < 760;
  renderer.setPixelRatio(Math.min(small ? 1.75 : 2, window.devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', `${city.title}立体模型`);
  const tags = document.createElement('div');
  tags.className = 'cp-tags';
  const compass = document.createElement('div');
  compass.className = 'cp-compass';
  compass.innerHTML = '<i>北</i>';
  host.replaceChildren(renderer.domElement, tags, compass);

  const [bx, by, bw, bh] = city.box.map((value) => value / M) as [number, number, number, number];
  const center = new THREE.Vector3(bx + bw / 2, 0, by + bh / 2);
  const size = Math.max(bw, bh);
  /** 城墙和城门的放大倍数随城的大小走：小城里照样放大会显得城门比坊还大。 */
  const bulk = Math.min(1, Math.max(.5, size / 115));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 1, size * 8);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = !reduceMotion();
  controls.maxPolarAngle = Math.PI * .46;
  controls.minDistance = 8;
  controls.maxDistance = size * 3;
  controls.zoomToCursor = true;

  scene.add(new THREE.HemisphereLight(0xfff6e2, 0xb9a77c, 1.7));
  const sun = new THREE.DirectionalLight(0xffefcf, 2.5);
  sun.position.set(center.x - size * .55, size * .7, center.z + size * .35);
  sun.target.position.copy(center);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 2048 : 4096);
  const reach = size * .75;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: size * 2.2 });
  sun.shadow.normalBias = .12;
  scene.add(sun, sun.target);

  const shapes = new Map<Shape, THREE.BufferGeometry>();
  const material = new THREE.MeshStandardMaterial({ roughness: .92, flatShading: true });
  const flat = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 1, ...extra });
  // 底座：一整块台面，边上看得见厚度。
  const slab = new THREE.Mesh(new THREE.BoxGeometry(bw, 1.6, bh), [flat(0x8a6b43), flat(0x8a6b43), flat(COLOR.ground), flat(0x8a6b43), flat(0x8a6b43), flat(0x8a6b43)]);
  slab.position.set(center.x, -.8, center.z);
  slab.receiveShadow = true;
  scene.add(slab);

  /** 贴地的一块色面。 */
  const plate = (ring: Point[], y: number, color: number, extra?: THREE.MeshStandardMaterialParameters) => {
    const shape = new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x / M, -z / M)));
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), flat(color, extra));
    mesh.position.y = y;
    mesh.receiveShadow = true;
    return mesh;
  };

  const zones = city.zones.map((zone, i) => ({ zone, id: `z${i}`, ring: zoneRing(zone) }));
  /** 这块地是不是让别的地方占了（河、水面、宫殿等），占了就不盖房。 */
  const taken = (x: number, y: number, self: { from: number; to?: number }, except?: CityZone) => {
    const overlaps = (item: { from: number; to?: number }) => item.from <= self.from && self.from <= (item.to ?? 99);
    return zones.some(({ zone, ring }) => zone !== except && !zone.back && !(except && zone.kind === 'hill') && overlaps(zone) && inRing(ring, x, y))
      || city.rivers.some((river) => overlaps(river) && river.points.slice(1).some((point, i) => toSegment(x, y, river.points[i], point) < river.width / 2 + 40));
  };
  /** 这块地后来（第几步）才盖上别的：在那之前是民房，到时候拆掉。没有就返回 undefined。 */
  const clearedAt = (x: number, y: number, self: { from: number; to?: number }) => zones
    .filter(({ zone, ring }) => !zone.back && zone.from > self.from && zone.from <= (self.to ?? 99) && inRing(ring, x, y))
    .reduce<number | undefined>((soonest, { zone }) => Math.min(soonest ?? 99, zone.from), undefined);
  /** 山有多高：从山脚到山心慢慢抬起。山形按「从中心往外看得见每一段山脚」算。 */
  const hills = zones.filter(({ zone }) => zone.kind === 'hill').map(({ zone, ring }) => {
    const points = ring.map(([x, z]) => [x / M, z / M] as Point);
    const [cx, cz] = ringCenter(points);
    const peak = zone.height ?? Math.min(6, 1.2 + Math.sqrt(ringArea(points)) * .22);
    const rise = (t: number) => peak * Math.sin((Math.min(1, Math.max(0, t)) * Math.PI) / 2) ** 1.3;
    const lift = (x: number, z: number) => {
      const [dx, dz] = [x - cx, z - cz];
      for (let i = 0; i < points.length; i += 1) {
        const [ax, az] = [points[i][0] - cx, points[i][1] - cz]; const next = points[(i + 1) % points.length]; const [ex, ez] = [next[0] - cx - ax, next[1] - cz - az];
        const cross = dx * ez - dz * ex;
        if (Math.abs(cross) < 1e-9) continue;
        const far = (ax * ez - az * ex) / cross; const along = (ax * dz - az * dx) / cross;
        if (far > 0 && along >= -.001 && along <= 1.001) return rise(1 - 1 / far);
      }
      return Math.hypot(dx, dz) < .01 ? peak : 0;
    };
    return { zone, points, center: [cx, cz] as Point, rise, lift };
  });
  const lift = (x: number, z: number) => hills.reduce((high, hill) => Math.max(high, hill.lift(x, z)), 0);
  const palaceRoof = city.roof === 'yellow' ? COLOR.yellowRoof : COLOR.greyRoof;

  /** 一片民房。kitFor 按「拆掉的那一步」给零件箱，一直在的给 undefined。 */
  function houses(kitFor: (cleared: number | undefined) => Kit, cell: { x: number; y: number; w: number; h: number }, random: () => number, self: { from: number; to?: number }) {
    const stepX = 1.08; const stepZ = .92;
    const nx = Math.max(1, Math.floor((cell.w / M - .3) / stepX)); const nz = Math.max(1, Math.floor((cell.h / M - .3) / stepZ));
    const corners = [[-50, -35], [50, -35], [50, 35], [-50, 35]];
    for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) {
      const lane = nz > 3 && k === Math.floor(nz / 2) && nx > 3; // 坊里留一条横街，隔几步一棵树
      const x = cell.x / M + (i + .5) * (cell.w / M / nx) + (lane ? 0 : (random() - .5) * .16); const z = cell.y / M + (k + .5) * (cell.h / M / nz) + (lane ? 0 : (random() - .5) * .12);
      if ((lane && i % 3 !== 0) || corners.some(([dx, dz]) => taken(x * M + dx, z * M + dz, self))) continue;
      const steps = corners.map(([dx, dz]) => clearedAt(x * M + dx, z * M + dz, self)).filter((step) => step !== undefined);
      const kit = kitFor(steps.length ? Math.min(...steps) : undefined);
      if (lane || random() < .1) { const tall = lane ? .5 : .58; kit.add('tree', x, .02, z, tall * .85, tall, tall * .85, random() > .5 ? COLOR.tree : COLOR.darkTree); continue; }
      const w = .62 + random() * .26; const d = .34 + random() * .1; const h = .2 + random() * .1;
      kit.add('box', x, 0, z, w, h, d, random() > .4 ? COLOR.mud : COLOR.plaster);
      kit.add('gable', x, h, z, w * 1.12, .19, d * 1.45, random() < .22 ? COLOR.thatch : COLOR.houseRoof);
    }
  }

  function buildZone(kit: Kit, zone: CityZone, ring: Point[], random: () => number) {
    const xs = ring.map(([x]) => x / M); const zs = ring.map(([, z]) => z / M);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const [w, d, cx, cz] = [x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2];
    const inside = (x: number, z: number, pad = 0) => [[-pad, -pad], [pad, -pad], [pad, pad], [-pad, pad]].every(([dx, dz]) => inRing(ring, (x + dx) * M, (z + dz) * M));
    const build = zone.build ?? KIND_BUILD[zone.kind];
    const fence = (height: number, color: number, thick = .22) => wallAlong(kit, ring, true, height, thick, color);
    if (zone.back) {
      // 套着别处的大院（皇城）：围墙，空处散着小院和树。
      fence(.7, COLOR.red, .2);
      for (let x = x0 + 1; x < x1 - .8; x += 1.5) for (let z = z0 + 1; z < z1 - .8; z += 1.35) {
        if (!inside(x, z, .5) || [[-.6, -.5], [.6, -.5], [.6, .5], [-.6, .5]].some(([dx, dz]) => taken((x + dx) * M, (z + dz) * M, zone, zone))) continue;
        if (random() < .3) kit.add('tree', x, 0, z, .6, .7, .6, random() > .5 ? COLOR.tree : COLOR.darkTree);
        else hall(kit, x, z, .85, .42, .72, { roof: COLOR.greyRoof, body: COLOR.wood, base: .1 });
      }
      return;
    }
    if (build === 'halls') {
      const unit = Math.min(w, d);
      fence(Math.min(1.05, .35 + unit * .06), city.roof === 'yellow' ? COLOR.red : COLOR.earthWall, .3);
      ring.length === 4 && ring.forEach(([x, z]) => hall(kit, x / M, z / M, .7, .7, 1.5, { roof: palaceRoof, base: .5 }));
      // 正南门：城台上一座门楼。
      if (inRing(ring, cx * M, (z1 - .1) * M)) {
        const gate = Math.min(2.4, Math.max(1, w * .16));
        kit.add('box', cx, 0, z1, gate, 1.1, .8, city.roof === 'yellow' ? COLOR.red : COLOR.earthWall);
        kit.add('box', cx, 0, z1, gate * .26, .66, .86, COLOR.gate);
        hall(kit, cx, z1, gate * .8, .6, 1.2, { roof: palaceRoof, base: .04 }, 1.1);
      }
      // 中轴上从南到北几座大殿，前面的最大。
      const count = Math.max(1, Math.min(5, Math.round(d / 3.6)));
      const main = Math.min(w * .26, d * .5, 4.4);
      for (let i = 0; i < count; i += 1) {
        const z = z1 - d * ((i + .75) / (count + .5));
        const k = i === 0 && count > 2 ? .72 : i === 1 || count < 3 ? 1 : .8 - i * .05;
        if (inside(cx, z, main * k * .4)) hall(kit, cx, z, main * k, Math.min(main * k * .46, (d / (count + .5)) * .5), Math.min(2.9, .9 + main * k * .46), { roof: palaceRoof, tiers: k === 1 ? 2 : 1 });
      }
      // 两边是成排的小殿院。
      const cell = Math.max(1.05, Math.min(2.5, unit / 5));
      for (let x = x0 + cell * .7; x <= x1 - cell * .5; x += cell) for (let z = z0 + cell * .7; z <= z1 - cell * .5; z += cell) {
        if (Math.abs(x - cx) < main * .5 + cell * .55 || !inside(x, z, cell * .42)) continue;
        if (random() < .16) { kit.add('tree', x, 0, z, cell * .4, cell * .45, cell * .4, COLOR.darkTree); continue; }
        hall(kit, x, z, cell * .58, cell * .3, .5 + cell * .24, { roof: palaceRoof, base: .1 });
      }
    } else if (build === 'offices') {
      fence(.62, COLOR.earthWall, .24);
      const cell = Math.max(1.3, Math.min(2.6, Math.min(w, d) / 6));
      const [nx, nz] = [Math.max(1, Math.floor((w - .8) / cell)), Math.max(1, Math.floor((d - .8) / (cell * .95)))];
      for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) {
        const x = x0 + w * ((i + .5) / nx); const z = z0 + d * ((k + .5) / nz);
        // 正中留一条大街。
        if ((nx > 4 && Math.abs(x - cx) < cell * .5) || !inside(x, z, cell * .4) || taken(x * M, z * M, zone, zone)) continue;
        // 一处院落：北面正房，东西两厢。
        hall(kit, x, z - cell * .22, cell * .62, cell * .26, .78, { roof: COLOR.greyRoof, body: COLOR.wood, base: .1 });
        [-1, 1].forEach((side) => { kit.add('box', x + side * cell * .3, 0, z + cell * .12, cell * .15, .24, cell * .36, COLOR.plaster); kit.add('gable', x + side * cell * .3, .24, z + cell * .12, cell * .4, .18, cell * .22, COLOR.greyRoof, Math.PI / 2); });
      }
    } else if (build === 'shops') {
      fence(.4, COLOR.earthWall, .16);
      const [nx, nz] = [Math.max(2, Math.floor(w / 1.15)), Math.max(2, Math.floor(d / 1.05))];
      for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) {
        // 市里两横两竖的街，像「井」字。
        const lane = (index: number, count: number) => count > 5 && (index === Math.floor(count / 3) || index === Math.floor((count * 2) / 3));
        const x = x0 + w * ((i + .5) / nx); const z = z0 + d * ((k + .5) / nz);
        if (lane(i, nx) || lane(k, nz) || !inside(x, z, .4) || taken(x * M, z * M, zone, zone)) continue;
        kit.add('box', x, 0, z, .86, .36, .46, COLOR.wood);
        kit.add('gable', x, .36, z, .98, .24, .7, random() < .35 ? 0x4f777a : COLOR.greyRoof);
      }
    } else if (build === 'pagoda') {
      const side = Math.min(w, d) * .42;
      fence(.35, COLOR.earthWall, .14);
      let y = 0;
      kit.add('box', cx, 0, cz, side * 1.6, .3, side * 1.6, COLOR.stone); y += .3;
      for (let i = 0; i < 7; i += 1) { const k = 1 - i * .1; const h = .62 - i * .045; kit.add('box', cx, y, cz, side * k, h, side * k, 0xc49a63); y += h; kit.add('box', cx, y, cz, side * k * 1.16, .09, side * k * 1.16, 0x9a7446); y += .09; }
      kit.add('spire', cx, y, cz, side * .46, .6, side * .46, COLOR.greyRoof);
      hall(kit, x0 + w * .16, cz, Math.min(1.1, w * .2), Math.min(.8, d * .22), .8, { roof: COLOR.greyRoof });
    } else if (build === 'tower') {
      const width = Math.max(1.1, Math.min(w, 3)); const deep = Math.max(.9, Math.min(d * .45, 2.2));
      kit.add('box', cx, 0, cz, width * 1.15, 1.1, deep * 1.15, COLOR.brickWall);
      hall(kit, cx, cz, width * .86, deep * .78, 1.9, { roof: COLOR.greyRoof, tiers: 2, base: .04 }, 1.1);
    } else if (build === 'round-altar' || build === 'altar') {
      const side = Math.min(w, d);
      fence(.4, COLOR.red, .16);
      const shape: Shape = build === 'round-altar' ? 'drum' : 'box';
      const put = (z: number, wide: number, levels: number) => { for (let i = 0; i < levels; i += 1) kit.add(shape, cx, i * .22, z, wide * (1 - i * .2), .24, wide * (1 - i * .2), COLOR.stone); };
      if (build === 'round-altar') {
        put(z1 - d * .22, side * .3, 3);
        put(z0 + d * .26, side * .26, 3);
        [[.17, .5, 0], [.14, .36, .62], [.1, .3, 1.1]].forEach(([k, h, y]) => { kit.add('drum', cx, .66 + y, z0 + d * .26, side * k, h, side * k, COLOR.red); kit.add('cone', cx, .66 + y + h * .8, z0 + d * .26, side * k * 1.35, .42, side * k * 1.35, COLOR.blueRoof); });
      } else {
        put(cz + d * .12, side * .36, 2);
        hall(kit, cx, z0 + d * .24, side * .36, side * .16, 1.3, { roof: city.roof === 'yellow' ? COLOR.yellowRoof : COLOR.greyRoof });
      }
      for (let i = 0; i < 46; i += 1) { const x = x0 + random() * w; const z = z0 + random() * d; if (Math.abs(x - cx) > side * .22 && inside(x, z, .3)) kit.add('tree', x, 0, z, .55, .75, .55, COLOR.darkTree); }
    } else if (build === 'trees') {
      const count = Math.min(260, Math.round((w * d) / 1.6));
      for (let i = 0; i < count; i += 1) { const x = x0 + random() * w; const z = z0 + random() * d; if (inside(x, z, .2) && !taken(x * M, z * M, zone, zone)) kit.add('tree', x, 0, z, .5 + random() * .4, .6 + random() * .5, .5 + random() * .4, random() > .5 ? COLOR.tree : COLOR.darkTree); }
      if (inside(cx, cz, .8)) hall(kit, cx, cz, 1.4, .8, 1.2, { roof: COLOR.greyRoof });
    } else if (build === 'houses') houses(() => kit, { x: x0 * M, y: z0 * M, w: w * M, h: d * M }, random, zone);
  }

  // 每一样东西一个组，换步时整组从地里升起来或收下去。
  type Item = { group: THREE.Group; from: number; to: number; id?: string; fresh: boolean; label?: { at: THREE.Vector3; node: HTMLElement; rank: number } };
  const items: Item[] = [];
  const last = city.steps.length - 1;
  const addItem = (span: { from: number; to?: number }, id: string | undefined, fill: (group: THREE.Group, kit: Kit) => void, fresh = true): Item => {
    const group = new THREE.Group();
    const kit = new Kit(shapes, material, lift);
    fill(group, kit);
    kit.build(group);
    group.visible = false;
    if (id) group.userData.id = id;
    scene.add(group);
    const item: Item = { group, from: span.from, to: span.to ?? last, id, fresh };
    items.push(item);
    return item;
  };
  const tag = (item: Item, name: string, [x, z]: Point, height: number, rank: number, id?: string) => {
    const node = document.createElement(id ? 'button' : 'span');
    node.textContent = name;
    if (id) { (node as HTMLButtonElement).type = 'button'; node.addEventListener('click', () => { onPick(id); select(id, true); }); }
    node.hidden = true;
    tags.append(node);
    item.label = { at: new THREE.Vector3(x / M, height + lift(x / M, z / M), z / M), node, rank };
  };

  city.walls.forEach((wall: CityWall) => {
    // 城里的地面和街道：闭合的外墙里铺一层浅色。
    addItem(wall, undefined, (group, kit) => {
      if (wall.old) {
        // 废墙：断断续续的土垄。
        const random = seeded(77);
        const ring = wall.closed ? [...wall.points, wall.points[0]] : wall.points;
        ring.slice(1).forEach(([x, y], i) => {
          const [ax, ay] = ring[i]; const length = Math.hypot(x - ax, y - ay) / M; const turn = -Math.atan2(y - ay, x - ax);
          for (let at = 0; at < length; at += 2.2) { const k = (at + 1.1) / length; if (random() < .3 || k > 1) continue; kit.add('box', (ax + (x - ax) * k) / M, 0, (ay + (y - ay) * k) / M, 1 + random() * 1.2, .16 + random() * .26, .5, COLOR.ruin, turn); }
        });
        return;
      }
      wallAlong(kit, wall.points, wall.closed ?? false, (wall.inner ? 1.15 : 1.75) * bulk, (wall.inner ? .42 : .7) * bulk, city.roof === 'yellow' && wall.from > 0 ? COLOR.brickWall : COLOR.earthWall);
      if (wall.closed && !wall.inner) group.add(plate(wall.points, .02, COLOR.street));
    }, !wall.keep);
  });
  city.grounds?.forEach((ground) => addItem(ground, undefined, (group) => group.add(plate(ground.points, .02, COLOR.street)), false));
  city.grids.forEach((grid, i) => {
    const random = seeded(1000 + i);
    const doomed = new Map<number, Kit>(); // 以后要拆的民房，按拆的那一步分开放
    addItem(grid, `g${i}`, (group, kit) => {
    gridCells(grid).forEach((cell) => {
      group.add(plate([[cell.x, cell.y], [cell.x + cell.w, cell.y], [cell.x + cell.w, cell.y + cell.h], [cell.x, cell.y + cell.h]], .05, COLOR.ward));
      if (!grid.rough || grid.name.includes('坊')) wallAlong(kit, [[cell.x, cell.y], [cell.x + cell.w, cell.y], [cell.x + cell.w, cell.y + cell.h], [cell.x, cell.y + cell.h]], true, .24, .1, COLOR.mud);
      houses((step) => {
        if (step === undefined) return kit;
        if (!doomed.has(step)) doomed.set(step, new Kit(shapes, material, lift));
        return doomed.get(step)!;
      }, cell, random, grid);
    });
    });
    doomed.forEach((kit, step) => addItem({ from: grid.from, to: step - 1 }, `g${i}`, (group) => kit.build(group)));
  });
  /** 堆山：一圈圈往里收、往上抬；坡上长树，盖了房子的地方不长。 */
  const mound = ({ zone, points, center: [cx, cz], rise }: (typeof hills)[number], random: () => number, kit: Kit) => {
    const layers = 8;
    const at = (layer: number, i: number) => {
      const t = layer / layers; const [x, z] = points[i % points.length];
      return [cx + (x - cx) * (1 - t), rise(t), cz + (z - cz) * (1 - t)];
    };
    const faces: number[][][] = [];
    for (let layer = 0; layer < layers; layer += 1) for (let i = 0; i < points.length; i += 1) faces.push(layer === layers - 1 ? [at(layer, i), at(layers, 0), at(layer, i + 1)] : [at(layer, i), at(layer + 1, i), at(layer + 1, i + 1), at(layer, i + 1)]);
    const clockwise = points.reduce((sum, [x, z], i) => { const [nx, nz] = points[(i + 1) % points.length]; return sum + x * nz - nx * z; }, 0) > 0;
    const mesh = new THREE.Mesh(solid(clockwise ? faces : faces.map((face) => [...face].reverse())), flat(COLOR.hill, { flatShading: true }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    for (let i = 0; i < Math.min(220, ringArea(points) * .8); i += 1) {
      const [ex, ez] = points[Math.floor(random() * points.length)]; const k = Math.sqrt(random()) * .95;
      const [x, z] = [cx + (ex - cx) * k, cz + (ez - cz) * k];
      if (zones.some((other) => other.zone !== zone && other.zone.kind !== 'hill' && inRing(other.ring, x * M, z * M))) continue;
      const tall = .5 + random() * .5;
      kit.add('tree', x, -.08, z, tall, tall * 1.2, tall, random() > .5 ? COLOR.tree : COLOR.darkTree);
    }
    return mesh;
  };
  const water = { roughness: .25, metalness: .1 };
  city.rivers.forEach((river, i) => {
    const item = addItem(river, `r${i}`, (group) => {
      // 河面：沿中线往两边各推半个河宽。
      const side = (sign: number) => river.points.map(([x, y], k): Point => {
        const [px, py] = river.points[Math.max(0, k - 1)]; const [nx, ny] = river.points[Math.min(river.points.length - 1, k + 1)];
        const length = Math.hypot(nx - px, ny - py) || 1;
        return [x - (sign * river.width * (ny - py)) / length / 2, y + (sign * river.width * (nx - px)) / length / 2];
      });
      group.add(plate([...side(1), ...side(-1).reverse()], .09, COLOR.water, water));
    });
    if (river.label) tag(item, river.name, river.label, .6, 5, `r${i}`);
  });
  zones.forEach(({ zone, id, ring }, i) => {
    const item = addItem(zone, id, (group, kit) => {
      if (zone.kind === 'hill') { group.add(mound(hills.find((hill) => hill.zone === zone)!, seeded(5000 + i), kit)); return; }
      group.add(plate(ring, zone.kind === 'bridge' ? .3 : zone.kind === 'water' ? .1 : zone.back ? .06 : .08, KIND_GROUND[zone.kind], zone.kind === 'water' ? water : {}));
      buildZone(kit, zone, ring, seeded(5000 + i));
    }, !zone.keep);
    const rank = zone.kind === 'palace' ? 0 : zone.back ? 4 : zone.kind === 'temple' || zone.kind === 'court' ? 1 : 2;
    tag(item, zone.name, zone.kind === 'water' || zone.back ? zone.label ?? ringCenter(ring) : ringCenter(ring), zone.kind === 'water' || zone.back ? .6 : 3.4, rank, id);
  });
  city.gates.forEach((gate) => {
    const item = addItem(gate, undefined, (_, kit) => {
      const [x, z] = [gate.at[0] / M, gate.at[1] / M]; const turn = gate.side === 'e' || gate.side === 'w' ? Math.PI / 2 : 0;
      const put = (shape: Shape, y: number, w: number, h: number, d: number, color: number, angle = 0) => kit.add(shape, x, y * bulk, z, w * bulk, h * bulk, d * bulk, color, angle);
      const [w, d] = turn ? [1.5, 3] : [3, 1.5];
      put('box', 0, w, 2.2, d, city.roof === 'yellow' ? COLOR.brickWall : COLOR.earthWall);
      put('box', 0, turn ? 1.56 : .8, 1.25, turn ? .8 : 1.56, COLOR.gate);
      put('box', 2.2, 2.3, .5, 1, COLOR.red, turn);
      put('hip', 2.62, 3, .5, 1.75, COLOR.greyRoof, turn);
      put('box', 2.9, 1.8, .4, .75, COLOR.red, turn);
      put('hip', 3.24, 2.5, .85, 1.5, COLOR.greyRoof, turn);
      put('box', 4.04, 1.35, .08, .1, COLOR.ridge, turn);
    });
    tag(item, gate.name, gate.at, 4.6 * bulk, 6);
  });
  if (city.axis) {
    const [[ax, ay], [cx, cy]] = city.axis.points;
    const wide = 75;
    const across = Math.abs(cx - ax) > Math.abs(cy - ay);
    addItem(city.axis, undefined, (group) => group.add(plate(across ? [[ax, ay - wide], [cx, cy - wide], [cx, cy + wide], [ax, ay + wide]] : [[ax - wide, ay], [ax + wide, ay], [cx + wide, cy], [cx - wide, cy]], .04, 0xf5eccf)));
  }

  // 城外：疏疏落落的树，成丛长，别显得光秃。
  {
    const everything = city.walls.filter((wall) => wall.points.length > 2).map((wall) => wall.points);
    const grove = new THREE.Group();
    const kit = new Kit(shapes, material, lift);
    const random = seeded(42);
    for (let i = 0; i < size * 1.5; i += 1) {
      const [gx, gz] = [bx + random() * bw, by + random() * bh];
      for (let k = 0; k < 2 + random() * 6; k += 1) {
        const x = gx + (random() - .5) * 4; const z = gz + (random() - .5) * 3;
        const edge = x < bx + .8 || x > bx + bw - .8 || z < by + .8 || z > by + bh - .8;
        if (edge || everything.some((ring) => inRing(ring, x * M, z * M) || ring.some((point, n) => toSegment(x * M, z * M, point, ring[(n + 1) % ring.length]) < 160))) continue;
        if (zones.some(({ ring }) => inRing(ring, x * M, z * M)) || city.rivers.some((river) => river.points.slice(1).some((point, n) => toSegment(x * M, z * M, river.points[n], point) < river.width / 2 + 60))) continue;
        const tall = .55 + random() * .55;
        kit.add('tree', x, 0, z, tall, tall * 1.15, tall, random() > .5 ? COLOR.tree : COLOR.darkTree);
      }
    }
    kit.build(grove);
    scene.add(grove);
  }

  /** 一圈红线：标出点中的地方；今天的城墙也用它，颜色不同。 */
  const outline = (ring: Point[], y: number, color: number, width: number) => {
    const group = new THREE.Group();
    const kit = new Kit(shapes, new THREE.MeshBasicMaterial({ color: 0xffffff }), lift);
    [...ring, ring[0]].slice(1).forEach(([x, z], i) => {
      const [ax, az] = ring[i];
      const pieces = hills.length ? Math.ceil(Math.hypot(x - ax, z - az) / M / .9) : 1;
      for (let k = 0; k < pieces; k += 1) { const t = (k + .5) / pieces; kit.add('box', (ax + (x - ax) * t) / M, y, (az + (z - az) * t) / M, Math.hypot(x - ax, z - az) / M / pieces + width, width * .5, width, color, -Math.atan2(z - az, x - ax)); }
    });
    kit.build(group);
    group.children.forEach((child) => { child.castShadow = false; });
    return group;
  };
  const today = city.today ? outline(city.today.points, 1.9, 0x2f6b72, .38) : null;
  if (today) { today.visible = false; scene.add(today); }
  let ringMark: THREE.Group | null = null;

  let step = -1;
  let chosen = '';
  let rising: { items: Item[]; start: number } | null = null;
  let flight: { from: THREE.Vector3; to: THREE.Vector3; eyeFrom: THREE.Vector3; eyeTo: THREE.Vector3; start: number } | null = null;
  let frame = 0;
  const wake = () => { if (!frame) frame = requestAnimationFrame(draw); };

  const point = new THREE.Vector3();
  /** 地名贴在模型上：离得太近的，让要紧的先占位置。 */
  function placeTags() {
    const { clientWidth: width, clientHeight: height } = host;
    const used: Array<[number, number, number, number]> = [];
    items.filter((item) => item.label).sort((a, b) => Number(b.id === chosen && chosen !== '') - Number(a.id === chosen && chosen !== '') || a.label!.rank - b.label!.rank).forEach((item) => {
      const { at, node } = item.label!;
      point.copy(at).project(camera);
      if (!item.group.visible || point.z > 1) { node.hidden = true; return; }
      node.hidden = false;
      const [w, h] = [node.offsetWidth, node.offsetHeight];
      const [x, y] = [(point.x * .5 + .5) * width - w / 2, (-point.y * .5 + .5) * height - h];
      if (x < -w || y < -h || x > width || y > height || used.some(([ux, uy, uw, uh]) => x < ux + uw + 3 && ux < x + w + 3 && y < uy + uh + 2 && uy < y + h + 2)) { node.hidden = true; return; }
      used.push([x, y, w, h]);
      node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      node.classList.toggle('is-on', Boolean(item.id) && item.id === chosen);
    });
    (compass.firstElementChild as HTMLElement).style.transform = `rotate(${controls.getAzimuthalAngle()}rad)`;
  }
  function draw(now: number) {
    frame = 0;
    let busy = false;
    if (rising) {
      const t = Math.min(1, (now - rising.start) / 1100);
      rising.items.forEach(({ group }) => { group.scale.y = Math.max(.001, 1 - (1 - t) ** 3); });
      renderer.shadowMap.needsUpdate = true;
      if (t >= 1) rising = null; else busy = true;
    }
    if (flight) {
      const t = Math.min(1, Math.max(0, now - flight.start) / 900);
      const ease = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      controls.target.lerpVectors(flight.from, flight.to, ease);
      camera.position.lerpVectors(flight.eyeFrom, flight.eyeTo, ease);
      if (t >= 1) flight = null; else busy = true;
    }
    if (controls.update()) busy = true;
    renderer.render(scene, camera);
    placeTags();
    if (busy) wake();
  }
  const fly = (to: THREE.Vector3, eyeTo: THREE.Vector3) => {
    if (reduceMotion()) { controls.target.copy(to); camera.position.copy(eyeTo); }
    else flight = { from: controls.target.clone(), to, eyeFrom: camera.position.clone(), eyeTo, start: performance.now() };
    wake();
  };
  /** 全景：从南面斜着看，算出整块台面刚好放得下的远近。 */
  const homeView = () => {
    const toEye = new THREE.Vector3(-.17, .88, .95).normalize();
    const probe = camera.clone();
    const target = center.clone();
    let away = size * 2;
    for (let round = 0; round < 8; round += 1) {
      probe.position.copy(target).addScaledVector(toEye, away);
      probe.lookAt(target);
      probe.updateMatrixWorld();
      const corners = [[bx, by], [bx + bw, by], [bx, by + bh], [bx + bw, by + bh]].map(([x, z]) => new THREE.Vector3(x, 0, z).project(probe));
      const [xs, ys] = [corners.map((corner) => corner.x), corners.map((corner) => corner.y)];
      const [left, right, low, high] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const half = Math.tan((camera.fov / 2) * Math.PI / 180) * away;
      target.add(new THREE.Vector3().setFromMatrixColumn(probe.matrixWorld, 0).setY(0).normalize().multiplyScalar(((left + right) / 2) * half * camera.aspect));
      const forward = new THREE.Vector3(-toEye.x, 0, -toEye.z).normalize();
      target.addScaledVector(forward, (((low + high) / 2) * half) / toEye.y);
      away *= Math.max((right - left) / 1.9, (high - low) / 1.8);
    }
    return { target, eye: target.clone().addScaledVector(toEye, away) };
  };
  const home = () => { const { target, eye } = homeView(); fly(target, eye); };

  function select(id: string, near: boolean) {
    chosen = id;
    if (ringMark) { scene.remove(ringMark); ringMark = null; }
    const zone = id.startsWith('z') ? zones[Number(id.slice(1))] : undefined;
    if (zone) {
      const reachOf = Math.sqrt(ringArea(zone.ring)) / M;
      ringMark = outline(zone.ring, .3, COLOR.new, Math.min(Math.max(.14, reachOf * .03), .4));
      scene.add(ringMark);
      if (near) {
        const [x, z] = ringCenter(zone.ring);
        const wide = Math.max(...zone.ring.map(([px, pz]) => Math.hypot(px - x, pz - z))) / M;
        const away = Math.max(zone.zone.build === 'pagoda' || zone.zone.build === 'tower' ? 22 : 14, wide * 4.2);
        const target = new THREE.Vector3(x / M, .5, z / M);
        const turn = controls.getAzimuthalAngle();
        fly(target, target.clone().add(new THREE.Vector3(Math.sin(turn) * away * .8, away * .58, Math.cos(turn) * away * .8)));
      }
    }
    wake();
  }

  function setStep(next: number) {
    const first = step < 0;
    step = next;
    const fresh = items.filter((item) => {
      const show = isLive(item, step);
      const appear = show && !item.group.visible;
      item.group.visible = show;
      item.group.scale.y = 1;
      return appear && item.fresh;
    });
    rising = !first && fresh.length && !reduceMotion() ? { items: fresh, start: performance.now() } : null;
    renderer.shadowMap.needsUpdate = true;
    wake();
  }

  // 点模型上的地方：拖动不算点。
  const ray = new THREE.Raycaster();
  let down: [number, number] = [0, 0];
  renderer.domElement.addEventListener('pointerdown', (event) => { down = [event.clientX, event.clientY]; flight = null; });
  renderer.domElement.addEventListener('click', (event) => {
    if (Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 6) return;
    const rect = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2), camera);
    const hit = ray.intersectObjects(items.filter((item) => item.group.visible && item.id).map((item) => item.group), true)[0];
    onPick((hit?.object.parent?.userData.id as string | undefined) ?? '');
  });
  controls.addEventListener('change', wake);
  controls.addEventListener('start', () => { flight = null; wake(); });

  let placed = false;
  const observer = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = host;
    if (!clientWidth || !clientHeight) return;
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    if (!placed) { const { target, eye } = homeView(); controls.target.copy(target); camera.position.copy(eye); placed = true; }
    wake();
  });
  observer.observe(host);

  return {
    setStep,
    select,
    setToday(on) { if (today) { today.visible = on; wake(); } },
    home,
    dispose() {
      cancelAnimationFrame(frame);
      frame = -1;
      observer.disconnect();
      controls.dispose();
      scene.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        [mesh.material].flat().forEach((item) => item.dispose());
      });
      sun.shadow.map?.dispose();
      renderer.dispose();
      host.replaceChildren();
    },
  };
}
