/** 都城布局：带着全部数据，只在构建时和测试里用。 */
import type { City } from './city-model';
import type { SystemIndex } from './systems';

export * from './city-model';

const files = import.meta.glob('../../cities/*.json', { eager: true, import: 'default' }) as Record<string, City>;
export const CITIES: City[] = Object.values(files).sort((a, b) => a.order - b.order);
/** 只要都城，不要圆明园这样按真实大小做的园子（它没有城墙、街坊，也不比大小）。 */
export const CAPITALS = CITIES.filter((city) => !city.walk?.real);
export const cityPath = (name: string) => `/c/${name}/`;
/** 这件事在哪座城的第几步（从 1 数起）。 */
export const citiesForEvent = (title: string): Array<{ city: City; step: number }> => CITIES.flatMap((city) => {
  const step = city.steps.findIndex((item) => item.event === title) + 1;
  return step > 0 ? [{ city, step }] : [];
});
export const citiesForPlace = (name: string) => CITIES.filter((city) => city.places.includes(name));
export const citiesForDynasty = (name: string) => CITIES.filter((city) => city.dynasties.includes(name));
/** 检索用：城里的宫殿、市场、城门名，对应到最早出现的那一步。 */
export const cityIndex = (): SystemIndex => CITIES.map((city) => {
  const words: Record<string, [number, string]> = {};
  [...city.zones, ...city.rivers, ...city.gates].forEach(({ name, from }) => { words[name] ??= [from + 1, city.steps[from].title]; });
  return { name: city.title, kind: city.walk?.real ? '皇家园林' : '都城', href: cityPath(city.name), words };
});
