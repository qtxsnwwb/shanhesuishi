import * as THREE from 'three';

type Cut = 'lady' | 'swords';
const ease = THREE.MathUtils.smoothstep;
const bell = (x: number) => Math.exp(-x * x);

/** 在绑定姿势下调整整套衣裙。各层用同一个连续形变，避免衣领、裙带和外衣错位。 */
function fit(p: THREE.Vector3, x: number, y: number, z: number, cut: Cut) {
  const soft = cut === 'lady';
  const side = Math.abs(x);
  const body = (1 - ease(side, .135, .218)) * ease(y, .56, .77) * (1 - ease(y, 1.34, 1.415));
  const waist = bell((y - 1.067) / .099);
  const hip = bell((y - .895) / .135);
  const bust = bell((y - 1.237) / .104) * (1 - ease(side, .079, .164));
  const front = ease(z, .009, .092);
  const back = ease(-z, .008, .105);
  // 前襟从左右高点之间顺势架起，后裙从臀线往下散开。
  const chest = (soft ? .057 : .05) * bust * (.88 + .12 * bell((side - .061) / .038));
  const seat = (soft ? .041 : .038) * bell((y - .873) / .151) * (1 - ease(side, .078, .18));
  const across = (soft ? .119 : .101) * hip - (soft ? .14 : .118) * waist + .041 * bust;
  return p.set(x * (1 + body * across), y, z + body * (front * chest - back * seat - z * waist * .12));
}

/** 只处理两位成年角色的衣服。保留共享网格、骨骼、UV 及各条接缝原有的平滑法线。 */
export function fitDress(source: THREE.BufferGeometry, cut: Cut) {
  const positions = source.getAttribute('position').clone();
  const normals = source.getAttribute('normal').clone();
  const p = new THREE.Vector3(), dx = p.clone(), dy = p.clone(), dz = p.clone(), n = p.clone();
  const axes = new THREE.Matrix4(), transform = new THREE.Matrix3();
  const h = .0001;
  // 小臂和手挂在骨头 4、6 上。宽袖的衣服两手垂在身前，跟着收腰会推歪，握桨就握不准，所以按分量让开。
  const bone = source.getAttribute('bone'), load = source.getAttribute('load');
  const fore = (i: number) => {
    if (!bone || !load) return 0;
    let mine = 0, all = 0;
    for (let k = 0; k < 4; k += 1) { const w = load.getComponent(i, k), id = Math.round(bone.getComponent(i, k)); all += w; if (id === 4 || id === 6) mine += w; }
    return all ? mine / all : 0;
  };
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    if (y <= .56 || y >= 1.415 || Math.abs(x) >= .218) continue;
    const keep = 1 - fore(i);
    if (keep <= 0) continue;
    fit(p, x, y, z, cut);
    positions.setXYZ(i, x + (p.x - x) * keep, y + (p.y - y) * keep, z + (p.z - z) * keep);
    // 局部坐标的雅可比矩阵给出曲面法线应当跟随的旋转和缩放。
    fit(dx, x + h, y, z, cut).sub(p);
    fit(dy, x, y + h, z, cut).sub(p);
    fit(dz, x, y, z + h, cut).sub(p);
    [dx, dy, dz].forEach((d, k) => { d.multiplyScalar(keep); d.setComponent(k, d.getComponent(k) + h * (1 - keep)); });
    transform.getNormalMatrix(axes.makeBasis(dx, dy, dz));
    n.fromBufferAttribute(normals, i).applyNormalMatrix(transform);
    normals.setXYZ(i, n.x, n.y, n.z);
  }
  const result = new THREE.BufferGeometry();
  result.setIndex(source.index);
  for (const [key, value] of Object.entries(source.attributes)) result.setAttribute(key, value);
  result.setAttribute('position', positions);
  result.setAttribute('normal', normals);
  return result;
}
