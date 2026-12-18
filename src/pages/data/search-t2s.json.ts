import type { APIRoute } from 'astro';
import * as OpenCC from 'opencc-js';
import type { T2SMap } from '../../lib/timeline/search-normalize';

/** 检索用：繁体字 → 简体字对照表。台湾、香港两种写法都转；只收和简体不同的字。 */
export const GET: APIRoute = () => {
  const converters = [OpenCC.Converter({ from: 'tw', to: 'cn' }), OpenCC.Converter({ from: 'hk', to: 'cn' }), OpenCC.Converter({ from: 't', to: 'cn' })];
  const map: T2SMap = {};
  const ranges: Array<[number, number]> = [[0x3400, 0x4dbf], [0x4e00, 0x9fff], [0xf900, 0xfaff]];
  for (const [start, end] of ranges) {
    for (let code = start; code <= end; code += 1) {
      const char = String.fromCodePoint(code);
      for (const convert of converters) {
        const simple = convert(char);
        if (simple !== char && [...simple].length === 1) { map[char] = simple; break; }
      }
    }
  }
  return new Response(JSON.stringify(map), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
