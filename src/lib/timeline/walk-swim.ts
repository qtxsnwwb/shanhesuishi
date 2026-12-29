/** 游泳时水面上的动静：一圈圈散开的波纹，下水时溅起的水花。 */
import * as THREE from 'three';

const RINGS = 9; const DROPS = 26; const LEVEL = .1;

/** isWater：这里是不是水面，波纹碰到岸就不再往外散。 */
export function makeWake(scene: THREE.Scene, isWater: (x: number, z: number) => boolean) {
  const group = new THREE.Group(); scene.add(group);
  /** 一圈波纹：当中最亮，里外两边慢慢淡掉，不是一条硬边的环。 */
  const shape = new THREE.RingGeometry(.72, 1.04, 48, 4).rotateX(-Math.PI / 2); shape.setAttribute('color', new THREE.Float32BufferAttribute([0, .35, 1, .45, 0].flatMap((a) => Array.from({ length: 49 }, () => [1, 1, 1, a]).flat()), 4));
  const rings = Array.from({ length: RINGS }, () => { const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: 0xe4f1f0, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 })); mesh.visible = false; mesh.renderOrder = 2; group.add(mesh); return { mesh, age: 9, life: 1, from: .3, to: 2 }; });
  const spots = new Float32Array(DROPS * 3); const speeds = Array.from({ length: DROPS }, () => [0, 0, 0]);
  const spray = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(spots, 3)), new THREE.PointsMaterial({ color: 0xf2fafa, size: .09, transparent: true, opacity: .9, depthWrite: false })); spray.visible = false; spray.frustumCulled = false; group.add(spray);
  let level = LEVEL; let [next, wait, flying] = [0, 0, false];
  const room = (x: number, z: number) => { for (let r = .5; r < 4; r += .3) for (let a = 0; a < 8; a += 1) if (!isWater(x + Math.cos(a * .785) * r, z + Math.sin(a * .785) * r)) return r - .15; return 4; };
  const ring = (x: number, z: number, from: number, far: number, life: number) => { const to = Math.min(far, room(x, z)); if (to <= from) return; const one = rings[next]; next = (next + 1) % RINGS; Object.assign(one, { age: 0, life, from, to }); one.mesh.position.set(x, level, z); one.mesh.visible = true; };
  return {
    /** 水面多高。 */ tide: (y: number) => { level = LEVEL + y; },
    /** 下水：两圈大波纹，一把水花。hard 是砸下来多重，0 到 1。 */
    splash: (x: number, z: number, hard: number) => {
      ring(x, z, .3, 2 + hard * 1.6, 1.5); ring(x, z, .15, 1.2 + hard, 1.1); flying = true; spray.visible = true;
      speeds.forEach((speed, i) => { const a = i * 2.4; const out = (.5 + (i % 5) * .28) * (.6 + hard); speed[0] = Math.cos(a) * out; speed[1] = (1.3 + (i % 7) * .3) * (.6 + hard); speed[2] = Math.sin(a) * out; spots.set([x + Math.cos(a) * .25, level, z + Math.sin(a) * .25], i * 3); });
    },
    /** 返回还有没有在动的，好知道要不要接着画。 */
    update: (dt: number, x: number, z: number, afloat: boolean, moving: boolean) => {
      wait -= dt; if (afloat && wait <= 0) { ring(x, z, moving ? .45 : .35, moving ? 2.3 : 1.5, moving ? 1.7 : 2.2); wait = moving ? .42 : 1.1; }
      let busy = false;
      rings.forEach((one) => { if (!one.mesh.visible) return; one.age += dt; const t = one.age / one.life; if (t >= 1) { one.mesh.visible = false; return; } busy = true; one.mesh.scale.setScalar(one.from + (one.to - one.from) * Math.sqrt(t)); one.mesh.material.opacity = .42 * (1 - t) ** 1.4; });
      if (flying) { flying = false; speeds.forEach((speed, i) => { speed[1] -= 9 * dt; for (let k = 0; k < 3; k += 1) spots[i * 3 + k] += speed[k] * dt; if (spots[i * 3 + 1] > 0) flying = true; }); spray.geometry.attributes.position.needsUpdate = true; spray.visible = flying; busy ||= flying; }
      return busy;
    },
    clear: () => { rings.forEach((one) => { one.mesh.visible = false; }); flying = false; spray.visible = false; },
    dispose: () => { shape.dispose(); rings.forEach((one) => one.mesh.material.dispose()); spray.geometry.dispose(); spray.material.dispose(); group.removeFromParent(); },
  };
}
