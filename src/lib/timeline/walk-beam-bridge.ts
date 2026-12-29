/** 低平的石梁石柱桥：汴京的州桥（天汉桥）和相国寺桥。
 *  《东京梦华录》卷一「河道」记这两座桥低平，不通大船；青石做柱，石梁石栏，州桥底下密排石柱。
 *  今天挖出来的那座单孔砖拱桥是明代改建的，不照它画。宋桥多长、柱子几排几根、栏杆什么纹样都没有实测，是示意。
 *  桥面：两头是缓坡，跨水那一段是平的。x 顺着桥，z 横着桥，y=0 是街面。 */
import * as THREE from 'three';
import { bare, boxOf, place, type Chunk } from './walk-parts';
import { stoneCourses } from './walk-masonry';

/** 桥两头各多长的缓坡（街景里的米），正好是桥面伸到岸上的那一段。 */
export const RAMP = 4.6;
/** 街面到桥面多高。水面和街差不多平，再低就看不见桥底下的石柱了。 */
export const HIGH = 1.12;
type Beam = { length: number; wide: number; rise: number };
export const beamDeck = ({ length, rise }: Beam, l: number) => { const t = Math.max(0, Math.min(1, (length / 2 - Math.abs(l)) / RAMP)); return rise * t * t * (3 - 2 * t); };

/** 望柱：方柱，柱头削成竹笋尖。书里叫石笋。 */
function shoot() {
  const at: Array<[r: number, y: number]> = [[.155, 0], [.155, .90], [.115, .93], [.165, 1.00], [.155, 1.10], [.105, 1.24], [.045, 1.35], [0, 1.39]];
  return bare(new THREE.LatheGeometry(at.map(([r, y]) => new THREE.Vector2(r, y)), 8, Math.PI / 8));
}

/** 整座桥直接焊进地块：桥不大，全城只有两座，不分远近两套。rail、slab、edge 是零件库里的石栏板、石板、桥边石；没有零件库时用方块顶上。 */
export function beamBridge(chunk: Chunk, at: THREE.Matrix4, bridge: Beam, part: (name: string) => Array<{ paint: Parameters<Chunk['weld']>[0]; shape: THREE.BufferGeometry }>) {
  const { length, wide } = bridge; const flat = length / 2 - RAMP; const put = (shape: THREE.BufferGeometry, m: THREE.Matrix4) => chunk.weld('stone', shape, new THREE.Matrix4().multiplyMatrices(at, m));
  // 分段：两头坡上各三段，当中平的一段按两米上下分。
  const mid = Math.max(2, Math.round((flat * 2) / 1.9)); const cuts = [...[0, 1, 2].map((i) => -length / 2 + (RAMP * i) / 3), ...Array.from({ length: mid + 1 }, (_, i) => -flat + (flat * 2 * i) / mid), ...[1, 2, 3].map((i) => flat + (RAMP * i) / 3)];
  const post = shoot(); const deck = (l: number) => beamDeck(bridge, l);
  cuts.slice(1).forEach((q, i) => {
    const p = cuts[i]; const long = q - p; const [hp, hq] = [deck(p), deck(q)]; const l = (p + q) / 2;
    /** 顺着坡错切：竖的还是竖的。 */
    const lean = (z: number, w = 1, stretch = long, way = 1) => new THREE.Matrix4().set(way * stretch, 0, 0, l, ((hq - hp) / long) * way * stretch, 1, 0, (hp + hq) / 2 + .03, 0, 0, way * w, z, 0, 0, 0, 1);
    const kit = (name: string, m: THREE.Matrix4) => { const list = part(name); list.forEach(({ paint, shape }) => chunk.weld(paint, shape, new THREE.Matrix4().multiplyMatrices(at, m))); return list.length > 0; };
    // 石梁：跨水的一段底下露空，岸上的一段是实的桥台。
    const shore = Math.abs(l) > flat; const bed = shore ? .5 : .34; put(boxOf(1, bed, wide - (shore ? .06 : 0), 4).translate(0, -.012 - bed, 0), lean(0)); if (shore) stoneCourses(long, 1.2, wide, i).forEach((shape) => put(shape, lean(0, 1, 1)));
    // 桥面石板：横着一块一米多，隔一排错半块。
    const rows = Math.max(1, Math.round(long / .95)); const across = Math.round(wide / 1.2); const w = wide / across;
    for (let r = 0; r < rows; r += 1) for (let k = 0; k <= across; k += 1) { const shift = ((i + r) % 2) * .5; const from = Math.max(0, (k - shift) * w); const to = Math.min(wide, (k + 1 - shift) * w); if (to - from < .1) continue; const each = long / rows; const x = p + (r + .5) * each; const m = lean((from + to) / 2 - wide / 2, to - from - .016, each - .014); m.elements[12] = x; m.elements[13] = hp + ((hq - hp) * (x - p)) / long + .03; kit('deck-stone', m); }
    for (const s of [1, -1]) {
      const z = (s * wide) / 2; kit('edge-stone', lean(z, 1, long * 1.004, s)); const rail = lean(z - s * .13, 1, long - .24); if (!kit('balustrade', rail)) put(boxOf(1, .86, .13, 4), rail);
      put(post.clone(), place(p, hp, z - s * .13)); if (i === cuts.length - 2) put(post.clone(), place(q, hq, z - s * .13));
    }
  });
  // 桥底下密排的石柱：一排排横着桥立，上头压一根石横梁。柱子立到河底。
  const bents = Math.max(2, Math.round((flat * 2) / 2.1)); const gap = .86; const many = Math.floor((wide - .7) / gap); const top = bridge.rise - .36;
  const column = new THREE.CylinderGeometry(.17, .19, top + 1.6, 8, 1, true).translate(0, (top + 1.6) / 2 - 1.86, 0); const cap = boxOf(.46, .27, wide + .12, 4).translate(0, top - .27, 0);
  for (let b = 0; b < bents; b += 1) { const l = -flat + ((b + .5) * flat * 2) / bents; put(cap.clone(), place(l, 0, 0)); for (let k = 0; k <= many; k += 1) put(column.clone(), place(l, 0, (k - many / 2) * gap)); }
}
