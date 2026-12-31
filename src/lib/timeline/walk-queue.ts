/** 走进城里的下载排队：一座城两三百个文件，一起要就一起慢，最后一个模型拖到最后才到，城迟迟搭不起来。
 *  分四档：0 是房屋、花木的模型（搭城要等的），1 是人物的模型，2 是眼前地面、墙面的贴图，3 是人物、地标的贴图。前一档都到齐了后一档才开始：剩的那几个往往最大，后头的一插队，它们就更慢。 */
import * as THREE from 'three';
import { walkFile } from './walk-file';

export type Rank = 0 | 1 | 2 | 3;
const left = [0, 0, 0, 0]; const line: Array<{ rank: Rank; go: () => void }> = [];
/** 已经下好了几个：还在一个个来，就接着等。 */
export const LANDED = { n: 0 };
/** 贴图最多同时下这么多张：一两百张一起要，每张都只分到一丝，半天没有一张下好，等的那头会当成断了网（walk-skin.ts 的 patience）。 */
const MOST = 24; const busy = [0, 0, 0, 0];
const pump = () => { for (let i = 0; i < line.length;) { const { rank, go } = line[i]; if (left.slice(0, rank).every((n) => n === 0) && (rank < 2 || busy[2] + busy[3] < MOST)) { line.splice(i, 1); go(); } else i += 1; } };
const nap = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** 正在下、还没下好的，各自怎么再下一遍。 */
const going = new Set<() => void>();
/** 还有东西正在下。 */
export const pending = () => going.size > 0;
/** 贴图正在下：还没轮到贴图，或者都下好了，就不是。 */
export const picturing = () => busy[2] + busy[3] > 0;
/** 正在下的都另下一遍，哪一遍先到用哪一遍：网断过一下，原来那几个可能一直挂着，等不回来。 */
export const again = () => { [...going].forEach((one) => one()); };
/** 服务器明说没有这个文件（报错里只有状态码）：再试也没用。 */
const absent = (error: unknown) => error instanceof Error && /^4\d\d$/.test(error.message);
/** 轮到了才动手下载。网断了就隔一阵再试：模型缺了城就不全，多试几回；贴图有别的顶着，试两回。 */
export function inTurn<T>(rank: Rank, load: () => Promise<T>): Promise<T> {
  left[rank] += 1; const waits = rank < 2 ? [1, 3, 8, 15] : [1, 3];
  return new Promise<T>((done, fail) => {
    const go = () => {
      busy[rank] += 1;
      let over = false; let failed = 0; const end = (tell: () => void) => { if (over) return; over = true; going.delete(anew); left[rank] -= 1; busy[rank] -= 1; LANDED.n += 1; tell(); pump(); };
      const anew = () => { load().then((got) => end(() => done(got)), async (error) => { if (over) return; const wait = waits[failed]; failed += 1; if (wait === undefined || absent(error)) { end(() => fail(error)); return; } await nap(wait * 1000); if (!over) anew(); }); };
      going.add(anew); anew();
    };
    line.push({ rank, go }); pump();
  });
}
/** 一张贴图：当场就给（还是空的，可以先拿去造料子、编画法），图下好了自己填进去。
 *  没下载成就先用一个平均色 spare 顶着，隔一阵再试几回。 */
export function picture(path: string, look: (map: THREE.Texture) => void, spare: [number, number, number], rank: Rank = 3): THREE.Texture {
  const map = new THREE.Texture(); look(map);
  const load = () => inTurn(rank, () => new THREE.TextureLoader().loadAsync(walkFile(path))).then((got) => { map.dispose(); /* 换了大小，显卡里那份要重开 */ map.image = got.image; map.needsUpdate = true; });
  void load().catch(async () => {
    const dot = typeof document === 'undefined' ? null : document.createElement('canvas'); if (dot) { dot.width = dot.height = 1; const pen = dot.getContext('2d'); if (pen) { pen.fillStyle = `rgb(${spare.join()})`; pen.fillRect(0, 0, 1, 1); map.image = dot; map.needsUpdate = true; } }
    for (const wait of [4, 15, 60]) { await nap(wait * 1000); if (await load().then(() => true, () => false)) return; }
  });
  return map;
}
/** 排着的贴图都下好了没有（连同下不成、先用平均色顶着的）。连着 patience 毫秒一个都没来就不等了，下好了自己会填上。 */
export async function pictured(patience = 25_000) {
  let [idle, seen] = [0, LANDED.n];
  while (left[2] + left[3] > 0 && idle < patience) { await nap(100); idle = LANDED.n === seen ? idle + 100 : 0; seen = LANDED.n; }
}
