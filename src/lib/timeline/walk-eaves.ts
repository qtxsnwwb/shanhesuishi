/** 檐下有多暗：每座屋顶的檐口多高、这一点往里缩了多深，画成一张从上往下看的图，全城通用，不用提前算光。
 *  像素里拿「离檐口多高」比「往里多深」，就知道还看得见多少天：斗拱、额枋、门窗上半截最暗，往下慢慢亮起来。
 *  重檐、城楼有两层檐，所以每一点记两份（低的在前）。框和 walk-land.ts 那张俯视图一样大，共用一套坐标。 */
import * as THREE from 'three';
import type { Block } from './walk-space';

/** 檐口最高记到多少米，往里最深记到多少米。 */
const [HIGH, DEEP] = [60, 8];
/** 读图都写明第 0 层：这样写在 if 里才真能跳过，不然显卡两边都算。open 是还看得见几成天。朝上的面（瓦）只有低于檐口才算在檐下；别的面往上多算一点，斗拱和椽子比檐口高。 */
export const EAVE_PIXEL = `uniform sampler2D uEaves;
  float eaveSky(vec2 e, vec3 p, float up) { float lean = up > .35 ? -.35 : .2 + .35 * min(e.y, 3.0); if (e.x < .5 || p.y > e.x + lean) return -1.0; float h = max(e.x - p.y, 0.0) + .12; return h / sqrt(h * h + e.y * e.y); }
  float eaveOpen(vec3 p, vec3 n) { vec4 e = textureLod(uEaves, (p.xz - uLandBox.xy) * uLandBox.zw, 0.0) * vec4(${HIGH}.0, ${DEEP}.0, ${HIGH}.0, ${DEEP}.0); float open = eaveSky(e.xy, p, n.y); if (open < 0.0) open = eaveSky(e.zw, p, n.y); return open < 0.0 ? 1.0 : mix(.14, 1.0, open); }
  /* 实时的影子只罩住身边一圈，再远的檐子就靠这个：从这一点朝太阳走到檐口那么高，头顶还是同一片檐，就晒不着。 */
  float eaveSun(vec3 p, float up) { vec4 e = textureLod(uEaves, (p.xz - uLandBox.xy) * uLandBox.zw, 0.0) * vec4(${HIGH}.0, ${DEEP}.0, ${HIGH}.0, ${DEEP}.0); vec2 mine = eaveSky(e.xy, p, up) < 0.0 ? e.zw : e.xy; if (eaveSky(mine, p, up) < 0.0) return 1.0;
    vec4 q = textureLod(uEaves, (p.xz + uSun.xz / max(uSun.y, .12) * max(mine.x - p.y, 0.0) - uLandBox.xy) * uLandBox.zw, 0.0) * vec4(${HIGH}.0, ${DEEP}.0, ${HIGH}.0, ${DEEP}.0); float roof = abs(q.x - mine.x) < 1.3 ? q.y : abs(q.z - mine.x) < 1.3 ? q.w : 0.0; return 1.0 - smoothstep(.1, .7, roof); }
`;
/** 一座屋顶要不要记：只管大殿、城楼、楼阁。平台、墙头瓦、太低的棚子不算；民房、铺面（空心屋面，带 thin）的檐下暗已经画在墙面贴图里（walk-facade.ts）。 */
const counts = ({ pitch, top }: Block) => Boolean(pitch && !pitch.cap && !pitch.thin && pitch.eave > 1.8 && pitch.eave < HIGH && top - pitch.eave > .3);
export function eaveMap(all: Iterable<Block>, [x0, z0]: readonly [number, number], k: number, wide: number, deep: number) {
  const data = new Uint8Array(wide * deep * 4);
  for (const block of all) {
    if (!counts(block)) continue; const { x, z, cos, sin, hw, hd, pitch } = block; const { eave, round, hole = 0 } = pitch!; const e = Math.round((eave / HIGH) * 255); const near = Math.round((1.2 / HIGH) * 255); const rim = 1.2 / k;
    const [rx, rz] = [Math.abs(cos) * hw + Math.abs(sin) * hd + rim, Math.abs(sin) * hw + Math.abs(cos) * hd + rim]; const span = (v: number, r: number, from: number, most: number) => [Math.max(0, Math.floor((v - r - from) * k)), Math.min(most - 1, Math.ceil((v + r - from) * k))] as const; const [i0, i1] = span(x, rx, x0, wide); const [j0, j1] = span(z, rz, z0, deep);
    for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) {
      const [px, pz] = [(i + .5) / k + x0 - x, (j + .5) / k + z0 - z]; const [lx, lz] = [Math.abs(px * cos - pz * sin), Math.abs(px * sin + pz * cos)]; const far = Math.hypot(lx, lz); const inward = round ? hw - far : Math.min(hw - lx, hd - lz); if (inward < -rim || (hole && (round ? far : Math.max(lx, lz)) < hole)) continue;
      // 檐口外面多描一圈、深度是 0：两边一混，檐口高度不会掉下去。
      const d = Math.round((Math.max(0, Math.min(DEEP, inward)) / DEEP) * 255); const at = (j * wide + i) * 4;
      if (!data[at]) { data[at] = e; data[at + 1] = d; } else if (Math.abs(data[at] - e) <= near) { if (d > data[at + 1]) { data[at] = e; data[at + 1] = d; } }
      else if (e < data[at]) { data[at + 2] = data[at]; data[at + 3] = data[at + 1]; data[at] = e; data[at + 1] = d; }
      else if (!data[at + 2] || e < data[at + 2] - near) { data[at + 2] = e; data[at + 3] = d; } else if (Math.abs(data[at + 2] - e) <= near && d > data[at + 3]) data[at + 3] = d;
    }
  }
  const texture = new THREE.DataTexture(data, wide, deep); texture.minFilter = texture.magFilter = THREE.LinearFilter; texture.needsUpdate = true; return texture;
}
