/** 路人的身份随出生时的两个随机数走，走远、转身、进出阴影时都不重抽。 */
import type { Stroller } from './walk-people';

type Person = Pick<Stroller, 'color' | 'look' | 'kind' | 'as'>;
export const MEN = ['npc-m1', 'npc-m2', 'npc-m3', 'npc-m4', 'npc-m5', 'npc-m6'];
export const WOMEN = ['npc-f1', 'npc-f2', 'npc-f3', 'npc-f4', 'npc-f5', 'npc-f6'];
export const isFair = (id: string) => id.startsWith('npc-f') || id === 'npc-girl';

// 不消耗城里行人走动用的随机序列。脸、体格、衣料、神态互不绑定。
export function variation(one: Person, channel: number) {
  let x = (one.look * 0x1000000) ^ Math.imul(one.color + 1, 0x9e3779b1) ^ Math.imul(channel, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 0x100000000;
}

export function faceIndex(one: Person, count: number) {
  if (count < 2) return 0;
  const n = variation(one, 1);
  // 街坊中老人占一小部分，店家以中年为主。
  if (count === 6 && one.as === 'shop' && (one.kind === 'man' || one.kind === 'woman')) {
    if (n < .28) return 1;
    if (n < .55) return 5;
    return [0, 2, 3, 4][Math.floor((n-.55) * 4/.45)];
  }
  return Math.floor(n * count);
}

// 便服与脸分开选。优先本朝原有衣冠，身边有人穿过时再试其他款。
export function outfitIndex(one: Person, count: number) {
  const roll = variation(one, 6);
  if (count < 2 || roll < .54) return 0;
  return 1 + Math.floor((roll-.54) * (count-1)/.46);
}

const workers = new Set(['porter', 'worker', 'farmer']);
const sentries = new Set(['guard', 'warden', 'yellow', 'sentry', 'banner', 'houseguard']);
const fine = new Set(['consort', 'dame', 'fujin', 'fujinearly', 'prince', 'official', 'civil', 'military', 'maid', 'eunuch', 'player', 'playerlady']);
/** town 四格依次是体格、年龄、服装类别加款式、神态。所有部件和投影共用。 */
export function dressPerson(out: Float32Array, one: Person, id: string, role: string = one.kind) {
  const child = role === 'boy' || role === 'girl';
  const old = id === 'elder' || id === 'npc-f3';
  const guard = sentries.has(role);
  const work = workers.has(role);
  const shop = one.as === 'shop' || role === 'vendor';
  const age = child ? -1 : old ? 1 : id === 'npc-m3' ? .65 : ['npc-f2','npc-f6','npc-m2','npc-m5','npc-m6'].includes(id) ? .35 : 0;
  const cut = child ? 9 : guard ? 8 : role === 'elder' ? 7 : role === 'monk' || role === 'lama' ? 6 : fine.has(role) ? 5 :
    role === 'vendor' ? 4 : shop ? 3 : work ? 2 : isFair(id) ? 1 : 0;
  out[0] = (variation(one, 2) - .46) * (guard ? .94 : 1.72) + (guard || work ? .34 : shop ? .2 : 0);
  out[1] = age;
  out[2] = cut + .001 + .998 * variation(one, 3);
  out[3] = .001 + .998 * variation(one, 4);
}

export const streetPose = (one: Stroller) => (one.as === 'shop' ? 4 : one.doing) + .002 + .995 * variation(one, 5);

/** 在绑定姿势里裁衣，走路后再调整身形。全身、法器、帽子和影子用同一变换。
 *  脚底保持零高度。童装缩短四肢、放宽上身，头与颈的比例由清代骨架负责。 */
export const TOWN = `
  attribute vec4 town;
  float cutOf() { return floor(town.z); }
  float motion(float n) { return (1.0-step(.5, abs(n-floor(gait.w)))) * (1.0-min(gait.y,1.0)); }
  float wave() {
    float t = fract(gait.x*.16 + town.w);
    return smoothstep(.08,.22,t)*(1.-smoothstep(.39,.62,t));
  }
  vec3 tailor(vec3 p) {
    float cut = cutOf(), style = fract(town.z);
    if (cut <= 3. || cut == 9.) {
      // 帽顶有高低、收口之分，帽檐仍贴合头围。
      if (cut == 0. && p.y>1.647) {
        float crown = smoothstep(1.647,1.736,p.y);
        p.x *= 1.+crown*(style-.5)*.24;
        p.y += crown*(style-.5)*.054;
      }
      float skirt = (1.-smoothstep(.12,.94,p.y))*smoothstep(.105,.176,abs(p.x)+abs(p.z)*.78);
      float spread = (style-.42)*.50;
      p.x *= 1.+skirt*spread;
      p.z *= 1.+skirt*spread*.66;
      float cuff = smoothstep(.15,.225,abs(p.x)) * smoothstep(.55,.84,p.y)*(1.-smoothstep(1.08,1.32,p.y));
      p.y += cuff*(style-.45)*.11;
      if (town.y < 0.) p.y += cuff*.029;
    }
    return p;
  }
  vec3 townShape(vec3 p) {
    float child = max(0.,-town.y), senior = smoothstep(.45,1.,town.y);
    float trunk = smoothstep(.45,.98,p.y)*(1.-smoothstep(1.26,1.47,p.y));
    float top = smoothstep(1.39,1.49,p.y);
    float stock = town.x, shoulder = smoothstep(1.14,1.34,p.y)*(1.-top);
    if (child>.5) {
      float head = smoothstep(1.403,1.49,p.y);
      p.xz *= 1.+head*.187;
      p.y += head*(p.y-1.464)*.15;
      p.x *= 1. - .07*smoothstep(.58,.96,p.y)*(1.-top);
    }
    p.x *= 1. + stock*(.068*(1.-top)+.10*trunk+.04*shoulder)+child*(.11*trunk-.04*shoulder);
    p.z *= 1. + stock*(.068*(1.-top)+.126*trunk)+.09*child*trunk;
    p.z += .021*trunk*max(stock,0.) + senior*.063*smoothstep(.91,1.58,p.y);
    p.y -= senior*.027*smoothstep(1.1,1.56,p.y)+child*.104*smoothstep(.01,.87,p.y);
    return p;
  }
  float watch() {
    return sin(gait.x*.56 + town.w*6.28) * (.12 + .19*wave());
  }
`;

// 角膜贴图在右上角；先在眼睑和睫毛的静止坐标中做表情，然后才转头。
// 远景继续使用同一批材质，靠实例的距离跳过小到看不到的细节。
export const GAZE_NPC: [string, string] = ['#include <uv_vertex>', `#include <uv_vertex>
  if (min(uv.x,uv.y)>.905 && distance(instanceMatrix[3].xyz,cameraPosition)<13.) {
    float t = mod(uTime*(.87+.23*town.w) + town.w*13., 9.);
    float pick = smoothstep(.8,.91,t)-smoothstep(2.,2.14,t);
    float next = smoothstep(4.2,4.31,t)-smoothstep(5.1,5.23,t);
    vec2 delta = vec2((pick-next)*1.13, -.54*motion(1.) + .23*next);
    vMapUv = clamp(vMapUv - delta*(.09/26.), vec2(.906),vec2(.994));
  }`];

export function expression(lashes: boolean) {
  return `vec3 expression(vec3 p) {
    if (p.y<1.487 || p.y>1.624 || p.z<.032) return p;
    float x=abs(p.x), y=p.y-1.592, front=smoothstep(.032,.056,p.z);
    float seed=town.w;
    if (distance(instanceMatrix[3].xyz,cameraPosition)>13.) {
      p.x *= 1. + (seed-.5)*.15*(1.-smoothstep(-.062,-.017,y))*front;
      return p;
    }
    float interval=3.05+seed*2.33;
    float dt=abs(mod(uTime+seed*7.67,interval)-interval*.5);
    float shut=1.-smoothstep(.020,.137,dt);
    float lid=-.006*sin(3.14159*clamp((x-.013)/.032,0.,1.));
    ${lashes ? `if (min(uv.x,uv.y)>.75 && abs(y)<.020) {
      p.y += (lid-y-.001)*shut;
      p.z += .001*shut;
    }` : `bool eye = min(uv.x,uv.y)>.905;
    float area = smoothstep(.007,.014,x)*(1.-smoothstep(.043,.051,x))*(1.-smoothstep(.010,.022,abs(y-lid)))*front;
    float sleepy = .07*max(town.y,0.)+.055*step(.75,seed);
    float weight = (eye?1.:area)*max(shut,sleepy);
    p.y += (lid-y)*weight;
    p.z += (eye?-.004:.0008)*weight;
    float cheek = smoothstep(.006,.019,x)*(1.-smoothstep(.022,.04,x))*(1.-smoothstep(.006,.021,abs(y+.065)))*front;
    float smile = .0008+.0016*(1.-seed) + .0017*max(motion(2.),motion(4.))*wave() - .0014*max(town.y,0.);
    p.y += smile*cheek;
    p.y -= .0016*smoothstep(.010,.041,x)*front*(1.-smoothstep(.010,.026,abs(y-.013)))*(1.-max(town.y,0.));
    p.x *= 1. + (seed-.5)*.15*(1.-smoothstep(-.062,-.017,y))*front;`}
    return p;
  }`;
}


/** 只在人物第一次入场时避开相邻的同脸。缓存用原始行人作键，渲染副本每帧都会重建。 */
export function streetFaces(range = 4) {
  const limit = range * range;
  const known = new WeakMap<object, number>();
  const seen: Stroller[] = [];
  const ids: string[] = [];
  return {
    begin() { seen.length = ids.length = 0; },
    choose(one: Stroller, pool: readonly string[], preferred: number) {
      const actor = one.identity ?? one;
      let choice = known.get(actor);
      if (choice === undefined || choice >= pool.length) {
        choice = preferred;
        let best = -1;
        // 先试原来的选择。只有附近撞脸时才找第二个候选。
        for (let i=0; i<pool.length; i++) {
          const k = (preferred + i) % pool.length;
          let gap = limit;
          for (let j=0; j<seen.length; j++) {
            if (ids[j] !== pool[k]) continue;
            const dx = seen[j].x-one.x, dz = seen[j].z-one.z;
            gap = Math.min(gap, dx*dx + dz*dz);
          }
          if (gap > best) { best = gap; choice = k; }
          if (gap === limit) break;
        }
        known.set(actor, choice);
      }
      seen.push(one); ids.push(pool[choice]);
      return choice;
    },
  };
}
