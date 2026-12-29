import { existsSync, statSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { edged, guessTier, scanned, scanPaints, type Scan } from '../../src/lib/timeline/walk-scan';
import { BAKE } from '../../src/lib/timeline/walk-bake';
import { stockClutter, strew } from '../../src/lib/timeline/walk-clutter';
import { makeLitter } from '../../src/lib/timeline/walk-litter';
import { rutShape } from '../../src/lib/timeline/walk-ruts';
import type { Props } from '../../src/lib/timeline/walk-props';

describe('扫描材质', () => {
  it('独立显卡用高画质，主板自带的和手机用普通', () => {
    for (const card of ['ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Direct3D11)', 'ANGLE (AMD, AMD Radeon RX 6700 XT Direct3D11)', 'ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics)', 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2)']) expect(guessTier(card, false), card).toBe('fine');
    for (const card of ['ANGLE (Intel, Intel(R) UHD Graphics 730 Direct3D11)', 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics)', 'ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11)', 'Adreno (TM) 740', '']) expect(guessTier(card, false), card).toBe('plain');
    expect(guessTier('NVIDIA GeForce RTX 4060', true)).toBe('plain');
  });
  it('虹桥和八座城都换了，长安、洛阳两处城址一起；圆明园不换', () => { ['虹桥', '汴京', '汉长安', '隋唐长安', '汉魏洛阳', '隋唐洛阳', '北京', '临安', '建康', '邺城'].forEach((name) => expect(scanned(name), name).toBe(true)); expect(scanned('圆明园')).toBe(false); });
  it('方料每个角记下离边多远，圆的留空', () => {
    const box = edged(new THREE.BoxGeometry(2, 1, 4)); const { edge, position } = box.attributes; expect(edge.count).toBe(position.count);
    for (let i = 0; i < edge.count; i += 1) { expect(Math.abs(edge.getX(i))).toBeCloseTo(edge.getZ(i)); expect(Math.abs(edge.getY(i))).toBeCloseTo(edge.getW(i)); expect([.5, 1, 2]).toContain(edge.getZ(i)); }
    const ball = edged(new THREE.IcosahedronGeometry(1, 2).toNonIndexed()); expect(ball.attributes.edge).toBeUndefined();
  });
  it('贴图齐全，普通档不到 4 兆，一共不到 10 兆', () => {
    const at = 'public/walk/scan'; const sum = (dir: string) => readdirSync(dir).filter((name) => /\.\w+$/.test(name)).reduce((all, name) => all + statSync(`${dir}/${name}`).size, 0); const plain = sum(at);
    expect(plain).toBeLessThan(4e6); expect(plain + sum(`${at}/fine`)).toBeLessThan(10e6); for (const name of ['earth', 'loose', 'brick', 'stone', 'rammed']) expect(existsSync(`${at}/fine/${name}_h.webp`)).toBe(true);
  });
  it('一种材质最多用十六张贴图，显卡再多就画不出来', () => {
    const blank = new THREE.Texture(); const pair = { d: blank, n: blank, h: blank }; const all = new Proxy({}, { get: () => pair }) as Scan['all']; const face = { map: blank, glow: blank, relief: blank, made: new THREE.MeshBasicMaterial() }; let checked = 0;
    for (const tier of ['plain', 'fine'] as const) for (const [baked, city] of [[true, false], [false, true]] as const) {
      BAKE.on = baked; const paints = scanPaints('song', { tier, noise: blank, all }, { red: face, shop: face } as never, pair, city);
      for (const [name, material] of Object.entries(paints)) {
        const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }; material.onBeforeCompile(shader as never, null as never); const text = shader.fragmentShader.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
        const names = [...text.matchAll(/uniform\s+(?:\w+\s+)?sampler\w+\s+([^;]+);/g)].flatMap(([, list]) => list.split(',').map((one) => one.trim())).filter((one) => /^u[A-Z]/.test(one)); const used = names.filter((one) => text.split(new RegExp(`\\b${one}\\b`)).length > 2).length;
        // 另算上太阳的影子图，有底图和发光图的再各加一张。环境光是自己算的，不占。
        const own = 1 + Number(Boolean((material as THREE.MeshStandardMaterial).map)) + Number(Boolean((material as THREE.MeshStandardMaterial).emissiveMap)); expect(used + own, `${name} ${tier} ${baked ? '虹桥' : '都城'}`).toBeLessThanOrEqual(16); checked += 1;
      }
    }
    BAKE.on = false; expect(checked).toBeGreaterThan(40);
  });
});

describe('过日子的零碎', () => {
  it('放进物件库只放一次，每件都有形状', () => {
    const props = { fine: new Map(), far: new Map(), kits: [], low: false } as unknown as Props; stockClutter(props); const first = props.fine.get('bit-stones'); stockClutter(props); expect(props.fine.get('bit-stones')).toBe(first);
    props.fine.forEach((list, name) => list.forEach(({ shape }) => { expect(shape.attributes.position.count, name).toBeGreaterThan(8); expect(Array.from(shape.attributes.position.array).every(Number.isFinite), name).toBe(true); }));
  });
  it('挡人的大件不摆在不许摆的地方', () => {
    const solids: number[][] = []; const blocks = { free: () => true, add: (x: number, z: number) => { solids.push([x, z]); } } as never; strew([{ x: 0, z: 10, turn: Math.PI, w: 10, d: 6 }], { chunk: () => ({}) as never, blocks, height: () => 0, keep: (_x, z) => z < 4 });
    expect(solids.length).toBeGreaterThan(0); solids.forEach(([, z]) => expect(z).toBeGreaterThanOrEqual(4));
  });
});

describe('车辙和脚边的碎屑', () => {
  it('沟边鼓起来，两头收平，朝上', () => {
    const shape = rutShape([{ line: [[0, 0], [10, 0], [20, 1]], kind: 0, deep: .05, strong: 1 }], () => 0); const { position, normal, uv } = shape.attributes; let high = 0;
    for (let i = 0; i < position.count; i += 1) { expect(Number.isFinite(position.getY(i))).toBe(true); high = Math.max(high, position.getY(i)); expect(normal.getY(i)).toBeGreaterThan(0); expect(uv.getY(i)).toBeLessThan(1); } expect(high).toBeGreaterThan(.02); expect(high).toBeLessThan(.12); expect(position.getY(0)).toBeCloseTo(.008);
  });
  it('只摆在许摆的地方，走开再回来还是原样', () => {
    const paint = new THREE.MeshBasicMaterial(); const litter = makeLitter({ stone: paint, dry: paint }, { height: () => 0, much: (x) => (x > 0 ? .5 : 0) }); const rows = () => (litter.group.children as THREE.InstancedMesh[]).map((mesh) => [mesh.count, ...Array.from(mesh.instanceMatrix.array.slice(0, 32))]);
    litter.follow(0, 0, false); const first = rows(); expect(first.some(([count]) => count > 5)).toBe(true); (litter.group.children as THREE.InstancedMesh[]).forEach((mesh) => { for (let i = 0; i < mesh.count; i += 1) expect(mesh.instanceMatrix.array[i * 16 + 12]).toBeGreaterThan(0); });
    litter.follow(60, 0, false); litter.follow(0, 0, false); expect(rows()).toEqual(first);
  });
});
