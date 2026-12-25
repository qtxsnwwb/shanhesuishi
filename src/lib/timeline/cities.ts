/** 都城布局：带着全部数据，只在构建时和测试里用。城市数据一处城址一份，七座都城怎么接起来见 capitals.ts。 */
import { CITIES, homeOf, capitalPath } from './capitals';
import type { SystemIndex } from './systems';

export * from './capital-model';
export * from './capitals';
export * from './city-model';

/** 检索用：城里的宫殿、市场、城门名，对应到最早出现的那一步。长安、洛阳两处城址各算一条，同名的东市、西市都找得到。 */
export const cityIndex = (): SystemIndex => CITIES.map((city) => {
  const { capital, before, called } = homeOf(city); const words: Record<string, [number, string]> = { [city.name]: [before + 1, city.steps[0].title], [city.title]: [before + 1, city.steps[0].title] };
  [...city.zones, ...city.rivers, ...city.gates].forEach(({ name, from }) => { words[name] ??= [before + from + 1, city.steps[from].title]; });
  return { name: capital.parts.length > 1 ? called : city.title, kind: city.walk?.real ? '皇家园林' : '都城', href: capitalPath(capital.name), start: before + 1, words };
});
