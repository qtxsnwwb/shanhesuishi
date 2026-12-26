/** 夜里登高，远处人家的窗火：零星几点，一次画完，不是真灯。挑哪些人家亮着是示意。
 *  明清两朝的律例都有夜禁，一更三点以后、五更三点以前不许上街；家里点灯不禁，所以只有窗里的光，街上是黑的。
 *  只在站得高的时候画；近处的房子自己有亮着的窗，七八十米外才由这里接上。 */
import * as THREE from 'three';
import { isLive, zoneRing, type City } from './city-model';
import { climbsOf } from './walk-hill';
import { luckAt } from './walk-props';
import { inRing, SHRINK, type Block, type Blocks } from './walk-space';

/** share：一百座房子里亮几成。shun：宫殿、坛庙这类夜里没人住的地方。eye：站在哪座山顶上看；没有山的城是 null，灯画在房子正面，走在街上也看得见坊墙里头的几点。 */
export function farWindows(blocks: Iterable<Block>, eye: readonly [x: number, z: number] | null, share: number, shun: (x: number, z: number) => boolean) {
  const spots: number[] = []; const look: number[] = [];
  for (const b of blocks) {
    if (!b.pitch || b.pitch.cap || b.pitch.round || b.low > 4.2 || b.hw < 2.4 || b.hw > 8 || b.hd < 1.8 || b.hd > 6 || b.pitch.eave > 4.6 || b.pitch.eave < 2) continue; // 民房那么大的屋顶
    if (eye && Math.hypot(b.x - eye[0], b.z - eye[1]) < 60) continue; const luck = luckAt(b.x, b.z, 3); /* 一片一片地有疏有密 */ const patch = .55 + .9 * luckAt(Math.floor(b.x / 90), Math.floor(b.z / 90), 7);
    if (luck > share * patch || shun(b.x, b.z)) continue;
    const [nx, nz] = [b.sin, b.cos]; const side = !eye || (eye[0] - b.x) * nx + (eye[1] - b.z) * nz > 0 ? 1 : -1; const along = (luckAt(b.z, b.x, 5) - .5) * b.hw * 1.1; const out = b.hd * .74 + .2; // 朝着人的那一面，檐下一点
    spots.push(b.x + nx * side * out + b.cos * along, b.pitch.eave - (eye ? .35 : .9), b.z + nz * side * out - b.sin * along); const glow = luckAt(b.x, b.z, 11); look.push(.7 + glow * .7, .35 + .65 * glow * glow);
  }
  const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); shape.setAttribute('look', new THREE.Float32BufferAttribute(look, 2));
  const paint = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { tall: { value: 720 }, near: { value: eye ? new THREE.Vector2(62, 100) : new THREE.Vector2(14, 30) } },
    // 小的不小于一个半像素，再远就靠变淡；往人这边挪几米、远的再抬高一点，免得埋在自家屋檐里、叫前排的屋脊全挡住。
    vertexShader: `attribute vec2 look; uniform float tall; uniform vec2 near; varying float vPower;
      void main() { vec4 at = modelViewMatrix * vec4(position, 1.0); float far = -at.z; at.xyz *= 1.0 - (near.x > 40.0 ? clamp(far * .03, 2.2, 7.0) : 2.2) / max(far, 4.0); at.y += clamp((far - 110.0) * .009, 0.0, 2.0); gl_Position = projectionMatrix * at; float size = look.x * 2.6 * projectionMatrix[1][1] * tall * .5 / max(far, 1.0); gl_PointSize = clamp(size, 3.4, 16.0); vPower = look.y * smoothstep(near.x, near.y, far) * min(1.0, .7 + size * .14) * exp(-far * .00055); }`,
    fragmentShader: `varying float vPower;
      void main() { vec2 p = gl_PointCoord - .5; float core = smoothstep(.26, .10, max(abs(p.x) * 1.15, abs(p.y))); float halo = exp(-dot(p, p) * 16.0) * .30 * smoothstep(.5, .3, length(p)); gl_FragColor = vec4(vec3(1.0, .60, .26) * (core + halo) * vPower, 1.0); }`,
  });
  const mesh = new THREE.Points(shape, paint); mesh.frustumCulled = false; const size = new THREE.Vector2(); mesh.onBeforeRender = (renderer) => { paint.uniforms.tall.value = renderer.getDrawingBufferSize(size).y; };
  return { mesh, count: spots.length / 3, dispose: () => { shape.dispose(); paint.dispose(); } };
}

/** 这座城这一步的窗火：能登山的站在山顶上看，坊市制的城从街上看。唐代的夜禁见《唐律疏议》卷二十六「犯夜」。 */
export function homesAt(city: City, step: number, { blocks }: { blocks: Blocks }) {
  const top = climbsOf(city, step)[0]?.top; const quiet = city.zones.filter((zone) => isLive(zone, step) && ['palace', 'temple', 'garden', 'hill'].includes(zone.kind)).map(zoneRing);
  return farWindows(blocks.all(), top ? [top.at[0] / SHRINK, top.at[1] / SHRINK] : null, top ? .9 : .4, (x, z) => quiet.some((ring) => inRing(ring, x * SHRINK, z * SHRINK)));
}
