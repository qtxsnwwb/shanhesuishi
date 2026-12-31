/** 圆明园里的人：都有差事，站哪、走哪条路写在 walk-ymy.ts 的 POSTS，没有老百姓，也没有闲逛的人。
 *  船、灯照旧由 walk-life.ts 管，这里只换掉街上的行人；衣服用清代北京那一套（walk-people-qing.ts）。都是虚构的人。 */
import type { Point } from './city-model';
import type { Life } from './walk-life';
import { pictured } from './walk-queue';
import { figure, makeCrowd, type Cast, type Folk } from './walk-people';
import type { QingRole } from './walk-people-qing';
import { luckAt } from './walk-props';
import type { WalkWorld } from './walk-world';
import { SIJING, SIJING_POSTS, SIJING_WORDS } from './walk-sijing';
import { isleOf, POSTS, WORDS, type Post } from './walk-ymy';

/** 归哪类人、穿哪套衣服。 */
const WEARS: Record<Post['who'], [Folk, QingRole]> = { 侍卫: ['warden', 'guard'], 太监: ['eunuch', 'eunuch'], 宫女: ['maid', 'maid'], 管水匠役: ['man', 'worker'], 船工: ['man', 'worker'], 挑水人: ['porter', 'porter'], 花匠: ['man', 'worker'], 西洋画师: ['official', 'missionary'], 管园官员: ['official', 'civil'], 大臣: ['official', 'civil'], 武官: ['official', 'military'], 皇子: ['man', 'bannerman'], 先生: ['man', 'scholar'], 农夫: ['farmer', 'farmer'], 扮店家的太监: ['man', 'vendor'], 戏班: ['man', 'player'], 僧人: ['monk', 'monk'], 喇嘛: ['monk', 'lama'] };
/** 要提前下载哪几种人。 */
export const YMY_KINDS = ['warden', 'eunuch', 'maid', 'official'] as const;
type One = { post: Post; kind: Folk; role: QingRole; called: string; x: number; z: number; y: number; way: number; speed: number; phase: number; pause: number; look: number; color: number; size: number; fixed: boolean; go: number; moving: boolean; real?: boolean; route: Point[]; next: number; step: 1 | -1; why?: 'talk' };

export function ymyLife(base: Life, world: WalkWorld, step: number, cast: Cast | null, still: boolean, /** 哪一片园子。 */ where = ''): Life {
  const crowd = cast?.qing ? makeCrowd(cast, 40) : null; if (!crowd) return base; crowd.group.name = 'folk'; base.group.add(crowd.group);
  const all: One[] = ((isleOf(where)?.posts ?? (where === SIJING ? SIJING_POSTS : POSTS)) as Array<Post & { from: number; to?: number }>).filter(({ from, to = 99 }) => from <= step && step <= to).map((post, i) => {
    const [x, z] = post.walk?.[0] ?? post.at; const [kind, role] = WEARS[post.who]; const luck = luckAt(x, z, 1.3 + i);
    return { post, kind, role, called: post.who, x, z, y: post.up ?? world.height(x, z), way: post.face ?? 0, speed: post.who === '挑水人' ? .9 : 1.05, phase: luck * 6, pause: luck * 6, look: luckAt(x, z, 4.2), color: Math.floor(luck * 99), size: (kind === 'maid' ? .93 : post.who === '皇子' ? .86 : 1) * (.96 + luck * .07), fixed: !post.walk, go: 0, moving: false, route: post.walk ?? [], next: 1, step: 1 };
  });
  let near = 0;
  /** 僧人的衣服、脸另要下载，只有寺里用得着：走近了才去拿，到手以后另起一小批画。 */
  const robed = all.filter(({ role }) => role === 'monk'); let robes: ReturnType<typeof makeCrowd> | null = null; let asked = false; let gone = false;
  const robe = (me: { x: number; z: number }) => { if (asked || !robed.some((one) => Math.hypot(one.x - me.x, one.z - me.z) < 200)) return; asked = true; void Promise.all([figure('people/monk'), figure('heads/monk')]).then(async (got) => { await pictured(); return got; }).then(([body, head]) => { if (!body || !head || gone) return; robes = makeCrowd({ ...cast!, qing: { ...cast!.qing!, bodies: { 'people/monk': body }, heads: { monk: head } } }, 8); robes.group.name = 'monks'; base.group.add(robes.group); crowd.casters.add(robes.casters); drawn = false; }); };
  const walk = (one: One, dt: number, me: { x: number; z: number }) => {
    if (one.pause > 0) { one.pause -= dt; one.moving = false; return; }
    const [gx, gz] = one.route[one.next]; const [dx, dz] = [gx - one.x, gz - one.z]; const left = Math.hypot(dx, dz);
    if (left < .15) { if (!one.route[one.next + one.step]) { one.step = one.step === 1 ? -1 : 1; one.pause = 5 + one.look * 6; } one.next += one.step; return; }
    if (Math.hypot(me.x - one.x, me.z - one.z) < 1 && (me.x - one.x) * dx + (me.z - one.z) * dz > 0) { one.moving = false; return; } // 有人挡在前头就等一等
    const want = Math.atan2(dx, dz); one.way += Math.atan2(Math.sin(want - one.way), Math.cos(want - one.way)) * Math.min(1, dt * 6); const far = Math.min(left, one.speed * dt); one.x += (dx / left) * far; one.z += (dz / left) * far; one.phase += far * 2.5; one.moving = true; one.y = world.height(one.x, one.z);
  };
  const doing = (one: One) => (one.moving ? null : one.fixed ? 'post' as const : one.why);
  let drawn = false;
  /** 把看得见的人排出来。 */
  const lay = (me: { x: number; z: number }) => {
    const close = all.filter((one) => Math.hypot(one.x - me.x, one.z - me.z) < 120); close.forEach((one) => { one.real = false; }); const set = (list: One[]) => list as unknown as Parameters<typeof crowd.draw>[0]; crowd.draw(set(close.filter(({ role }) => role !== 'monk')), me); robes?.draw(set(close.filter(({ role }) => role === 'monk')), me);
  };
  return {
    ...base, feet: () => [...base.feet(), ...all] as ReturnType<Life['feet']>, casters: crowd.casters, crowd: () => near,
    folks: () => all.map((one) => ({ kind: one.kind, x: one.x, z: one.z, way: one.way, as: one.called, led: false, why: doing(one) })) as ReturnType<Life['folks']>,
    meet: (x, z, face, foot) => {
      const seen = all.map((one) => ({ one, dx: one.x - x, dz: one.z - z, d: Math.hypot(one.x - x, one.z - z) })).filter(({ one, dx, dz, d }) => d < 3.2 && Math.abs(one.y - foot) < 1.2 && (d < .7 || (dx * Math.sin(face) + dz * Math.cos(face)) / d > .35)).sort((a, b) => a.d - b.d)[0]; if (!seen) return null; const { one } = seen;
      return { kind: one.kind, who: one, as: one.kind, x: one.x, z: one.z, y: one.y, stay: (me) => { one.way = Math.atan2(me.x - one.x, me.z - one.z); one.moving = false; one.pause = Math.max(one.pause, 9); one.why = 'talk'; } };
    },
    update: (dt, now, me, busy) => {
      base.update(dt, now, me, busy); robe(me); if (still && drawn) return; drawn = true; near = 0;
      for (const one of all) { if (one.route.length) walk(one, still ? 0 : dt, me); else one.phase += dt * (.8 + one.look * .5); one.go += (Number(one.moving) - one.go) * Math.min(1, dt * 5); if (Math.hypot(one.x - me.x, one.z - me.z) < 22) near += 1; }
      lay(me);
    },
    turned: (me) => { base.turned(me); if (drawn) lay(me); },
    dispose: () => { gone = true; robes?.dispose(); crowd.dispose(); base.dispose(); },
  };
}

/** 园里人说的话：句句有出处；没有史料可讲的，就说一声正在当什么差。接口和 walk-talk.ts 的 makeTalk 一样。 */
export function ymyTalk(step: number, where = '') {
  const told = new WeakMap<object, number>(); const post = (one: object) => (one as Partial<One>).post;
  const words = (who: Post['who']) => (isleOf(where)?.words ?? (where === SIJING ? SIJING_WORDS : WORDS)).filter((item) => item.who === who && item.from <= step && (item.from > 0 || step === 0)).flatMap(({ says }) => says);
  const roleOf = (one: object, look: string) => ({ look, called: post(one)?.who ?? '当差的', says: [] });
  const pick = (one: object, look: string) => {
    const at = post(one); if (!at) return null; const list = words(at.who); const n = told.get(one) ?? 0; told.set(one, n + 1); const called = roleOf(one, look).called; const said = list[n % (list.length + 1)];
    const says = said ? said[0] : `我在这儿${at.doing}，不能多说。`; return { called, says, text: says, from: said ? said[1] : '' };
  };
  return { roleOf, pick, has: () => true, any: true };
}
