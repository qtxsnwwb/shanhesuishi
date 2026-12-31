/** 游泳时水面上的动静：一圈圈散开的波纹，下水时溅起的水花。 */
import * as THREE from 'three';

const RINGS = 9; const DROPS = 120; const MIST = 18; const LEVEL = .1;
/** 水珠：一颗颗竖着略长的小水滴，半透明、边上化开，左上角一点反光；带起来的水沫是一团团软的，散开就没了。大小按米算，走近了才看得大。 */
const DROP = { vertexShader: 'attribute float big; attribute float seen; uniform float uTall; varying float vSeen; varying float vMist; void main() { vec4 at = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * at; float wide = big * projectionMatrix[1][1] * uTall * .5 / max(-at.z, .05); gl_PointSize = clamp(wide, 1.6, 160.0); vMist = step(.12, big); vSeen = seen * min(1.0, wide / 1.6); }',
  fragmentShader: 'uniform vec3 uTint; varying float vSeen; varying float vMist; void main() { vec2 at = gl_PointCoord * 2.0 - 1.0; float r = length(at); if (r > 1.0) discard; vec2 thin = at * vec2(1.45, 1.0); float d = length(thin); float bead = smoothstep(1.0, .30, d) * .62 + .55 * smoothstep(.50, .0, length(thin + vec2(.22, .30))); float puff = pow(1.0 - r, 1.5) * .50; gl_FragColor = vec4(uTint, min(1.0, mix(bead, puff, vMist)) * vSeen);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' };

/** isWater：这里是不是水面，波纹碰到岸就不再往外散。 */
export function makeWake(scene: THREE.Scene, isWater: (x: number, z: number) => boolean) {
  const group = new THREE.Group(); scene.add(group);
  /** 一圈波纹：当中最亮，里外两边慢慢淡掉，不是一条硬边的环。 */
  const shape = new THREE.RingGeometry(.72, 1.04, 48, 4).rotateX(-Math.PI / 2); shape.setAttribute('color', new THREE.Float32BufferAttribute([0, .35, 1, .45, 0].flatMap((a) => Array.from({ length: 49 }, () => [1, 1, 1, a]).flat()), 4));
  const rings = Array.from({ length: RINGS }, () => { const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: 0xe4f1f0, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 })); mesh.visible = false; mesh.renderOrder = 2; group.add(mesh); return { mesh, age: 9, life: 1, from: .3, to: 2 }; });
  const ALL = DROPS + MIST; const spots = new Float32Array(ALL * 3); const sizes = new Float32Array(ALL); const seen = new Float32Array(ALL); const speeds = Array.from({ length: ALL }, () => [0, 0, 0]); const full = new Float32Array(ALL); let since = 0;
  const luck = (i: number, k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  const beads = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(spots, 3)).setAttribute('big', new THREE.BufferAttribute(sizes, 1)).setAttribute('seen', new THREE.BufferAttribute(seen, 1));
  const spray = new THREE.Points(beads, new THREE.ShaderMaterial({ ...DROP, uniforms: { uTint: { value: new THREE.Color(0xeaf6f6) }, uTall: { value: 800 } }, transparent: true, depthWrite: false })); spray.visible = false; spray.frustumCulled = false; spray.renderOrder = 3; group.add(spray);
  const buffer = new THREE.Vector2(); spray.onBeforeRender = (renderer) => { spray.material.uniforms.uTall.value = renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(buffer).y; };
  let level = LEVEL; let [next, wait, flying] = [0, 0, false];
  const room = (x: number, z: number) => { for (let r = .5; r < 4; r += .3) for (let a = 0; a < 8; a += 1) if (!isWater(x + Math.cos(a * .785) * r, z + Math.sin(a * .785) * r)) return r - .15; return 4; };
  const ring = (x: number, z: number, from: number, far: number, life: number) => { const to = Math.min(far, room(x, z)); if (to <= from) return; const one = rings[next]; next = (next + 1) % RINGS; Object.assign(one, { age: 0, life, from, to }); one.mesh.position.set(x, level, z); one.mesh.visible = true; };
  return {
    /** 水面多高。 */ tide: (y: number) => { level = LEVEL + y; },
    /** 下水：两圈大波纹，一把水花。hard 是砸下来多重，0 到 1。 */
    splash: (x: number, z: number, hard: number) => {
      ring(x, z, .3, 2 + hard * 1.6, 1.5); ring(x, z, .15, 1.2 + hard, 1.1); flying = true; spray.visible = true;
      since = 0; const force = .6 + hard;
      speeds.forEach((speed, i) => {
        const a = i * 2.4 + luck(i, 1) * .7; const [cos, sin] = [Math.cos(a), Math.sin(a)]; const mist = i >= DROPS; const tiny = luck(i, 2) ** 2.6; // 大的少、小的多；小的飞得高、散得开
        full[i] = sizes[i] = mist ? .22 + luck(i, 3) * .22 : .014 + tiny * .050; seen[i] = mist ? .8 : .95; const out = mist ? .3 + luck(i, 4) * .5 : (.35 + luck(i, 4) * 1.25) * (1.15 - tiny * .5);
        speed[0] = cos * out * force; speed[1] = (mist ? .5 + luck(i, 5) * .6 : (1.1 + luck(i, 5) * 2.1) * (1.1 - tiny * .4)) * force; speed[2] = sin * out * force; const from = .12 + luck(i, 6) * .22; spots.set([x + cos * from, level, z + sin * from], i * 3);
      });
      ['position', 'big', 'seen'].forEach((name) => { beads.attributes[name].needsUpdate = true; });
    },
    /** 返回还有没有在动的，好知道要不要接着画。 */
    update: (dt: number, x: number, z: number, afloat: boolean, moving: boolean) => {
      wait -= dt; if (afloat && wait <= 0) { ring(x, z, moving ? .45 : .35, moving ? 2.3 : 1.5, moving ? 1.7 : 2.2); wait = moving ? .42 : 1.1; }
      let busy = false;
      rings.forEach((one) => { if (!one.mesh.visible) return; one.age += dt; const t = one.age / one.life; if (t >= 1) { one.mesh.visible = false; return; } busy = true; one.mesh.scale.setScalar(one.from + (one.to - one.from) * Math.sqrt(t)); one.mesh.material.opacity = .42 * (1 - t) ** 1.4; });
      if (flying) {
        flying = false; since += dt;
        speeds.forEach((speed, i) => {
          if (seen[i] <= 0) return; const mist = i >= DROPS; speed[1] -= (mist ? 2.4 : 9) * dt; for (let k = 0; k < 3; k += 1) spots[i * 3 + k] += speed[k] * dt;
          if (mist) { const t = since / .75; seen[i] = Math.max(0, .8 * (1 - t)); sizes[i] = full[i] * (1 + t * 1.1); } else if (speed[1] < 0 && spots[i * 3 + 1] < level) seen[i] = 0; // 落回水里就没了
          if (seen[i] > 0) flying = true;
        });
        ['position', 'big', 'seen'].forEach((name) => { beads.attributes[name].needsUpdate = true; }); spray.visible = flying; busy ||= flying;
      }
      return busy;
    },
    clear: () => { rings.forEach((one) => { one.mesh.visible = false; }); flying = false; spray.visible = false; },
    dispose: () => { shape.dispose(); rings.forEach((one) => one.mesh.material.dispose()); spray.geometry.dispose(); spray.material.dispose(); group.removeFromParent(); },
  };
}
