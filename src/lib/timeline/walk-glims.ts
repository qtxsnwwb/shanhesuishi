/** 虹桥提前算好的光里没有的几盏灯：桥上摊棚、泊着的船、码头竹竿上挂的灯笼。
 *  不用真的点光源（那要多编一套着色程序，也慢），只在算过光的料子里按远近加一点暖光；挡不挡得住不管，所以照得近。
 *  《东京梦华录》卷二写州桥夜市、卷三写马行街夜市点灯做买卖到三更；挂在哪里是示意。 */
import * as THREE from 'three';

/** 最多几盏。每个像素都要算一遍，别再加。 */
export const GLIMS = 8;
const spots = Array.from({ length: GLIMS }, () => new THREE.Vector4());
export const GLIM = { /** 前三个数是位置，第四个是多亮；0 是没有这盏。 */ uGlim: { value: spots } };
export function setGlims(list: ReadonlyArray<readonly [x: number, y: number, z: number, /** 多亮，平常是 1。 */ power?: number]>) { spots.forEach((spot, i) => { const one = list[i]; if (one) spot.set(one[0], one[1], one[2], one[3] ?? 1); else spot.set(0, -999, 0, 0); }); }
/** n 是这一点朝哪边。回来的数和算好的灯笼光是同一把尺子。 */
export const GLIM_PIXEL = `uniform vec4 uGlim[${GLIMS}]; float glimAt(vec3 p, vec3 n) { float sum = 0.0; for (int i = 0; i < ${GLIMS}; i++) { vec3 d = uGlim[i].xyz - p; float r2 = dot(d, d); float near = max(0.0, 1.0 - r2 / 81.0); sum += uGlim[i].w * near * near * max(0.0, dot(n, d) * inversesqrt(r2 + .02) * .75 + .25) / (r2 * .55 + .25); } return min(sum, 1.6); }`;
