/** 颐和园约 1896—1898 年：叫什么、头一眼看哪、谁在里头当差、说什么话。怎么搭在 walk-isles.ts，和长春园、绮春园共用；山在 walk-isles-relief.ts。
 *  坐标是真实的米，原点在佛香阁正中，x 往东、z 往南，按前山中轴转正；湖边的地算 0。以后再做的几批沿用这一套。
 *  房子摆在哪写在 src/cities/颐和园.json，山、小路、墙、长廊、花木写在 walk-yihe-plan.json，都由 docs/颐和园/layout_yihe.py 算好、查过不相撞。依据见 docs/颐和园/资料.md。 */
import plan from './walk-yihe-plan.json';
import { isles } from './walk-isles';
import type { IsleGarden, Post } from './walk-ymy';

export const YIHE = '颐和园';
/** 街景里各处叫什么：没有街，也不叫城外。 */
export const YIHE_CALLED: Record<string, string> = { 街上: '颐和园园路', 城外: '颐和园' };
/** 头一眼：站在湖边码头上，朝北望着云辉玉宇牌楼、排云门，一直望到佛香阁。 */
export const YIHE_FIRST = { x: 0, z: 181, y: 0, yaw: 180, pitch: 9, hour: 'day' } as const;
export const YIHE_POSTS: Array<Post & { from: number }> = [];
export const YIHE_WORDS: IsleGarden['words'] = [];

const make = isles(plan as unknown as Parameters<typeof isles>[0]);
export const YIHE_GARDEN: IsleGarden = { called: YIHE_CALLED, first: YIHE_FIRST, posts: YIHE_POSTS, words: YIHE_WORDS, make };
