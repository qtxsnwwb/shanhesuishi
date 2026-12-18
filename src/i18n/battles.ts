/* 战役沙盘的译文：src/i18n/<语言>/battles/<战役名>.json 是整份战役数据的译本（结构与 src/battles/ 一致），
   这里只取其中给读者看的文字（标题、叙述、标注、说明），地名键、坐标、阵营编号等一律以原文为准，译本改不动。
   placeNames 是地名的译名（战场小地名 + 全站地名表里用到的），沙盘上标地名时用。 */
import type { Battle } from '../lib/timeline/battles';
import { nameOf } from './server';
import type { Locale } from './core';

type Overlay = Partial<Battle> & { placeNames?: Record<string, string> };
const overlays = import.meta.glob('./*/battles/*.json', { eager: true, import: 'default' }) as Record<string, Overlay>;
const overlayOf = (lang: Locale, name: string) => overlays[`./${lang}/battles/${name}.json`];

export type LocalizedBattle = Battle & { placeNames: Record<string, string>; translated: boolean };

const text = (original: string, translated: unknown) => (typeof translated === 'string' && translated.trim() ? translated : original);

/** 战役里引用到的所有地名（战场小地名、行军路线、统帅所在、标记）。 */
export function battlePlaceKeys(battle: Battle): string[] {
  const keys = new Set(Object.keys(battle.places));
  battle.phases.forEach((phase) => {
    phase.moves.forEach((move) => move.path.forEach((point) => { if (typeof point === 'string') keys.add(point); }));
    phase.units.forEach((unit) => keys.add(unit.place));
    phase.marks.forEach((mark) => keys.add(mark.place));
  });
  return [...keys];
}

export function localizeBattle(lang: Locale, battle: Battle): LocalizedBattle {
  const overlay = lang === 'zh' ? undefined : overlayOf(lang, battle.name);
  const placeNames = Object.fromEntries(battlePlaceKeys(battle).map((key) => [key, overlay?.placeNames?.[key] ?? nameOf(lang, key)]));
  if (!overlay) return { ...battle, placeNames, translated: lang === 'zh' };
  return {
    ...battle,
    translated: true,
    placeNames,
    name: battle.name,
    when: text(battle.when, overlay.when),
    lead: text(battle.lead, overlay.lead),
    note: text(battle.note, overlay.note),
    keys: battle.keys.map((key, i) => text(key, overlay.keys?.[i])),
    labels: battle.labels.map((label, i) => ({ ...label, text: text(label.text, overlay.labels?.[i]?.text) })),
    places: Object.fromEntries(Object.entries(battle.places).map(([key, place]) => [key, { ...place, modern: text(place.modern, overlay.places?.[key]?.modern) }])),
    sides: battle.sides.map((side, i) => {
      const other = overlay.sides?.[i];
      return { ...side, name: text(side.name, other?.name), strength: text(side.strength, other?.strength), result: text(side.result, other?.result) };
    }),
    phases: battle.phases.map((phase, i) => {
      const other = overlay.phases?.[i];
      return {
        ...phase,
        ...(phase.wind ? { wind: { ...phase.wind, text: text(phase.wind.text, other?.wind?.text) } } : {}),
        title: text(phase.title, other?.title),
        time: text(phase.time, other?.time),
        text: text(phase.text, other?.text),
        moves: phase.moves.map((move, j) => ({
          ...move,
          ...(move.text !== undefined ? { text: text(move.text, other?.moves?.[j]?.text) } : {}),
          path: move.path.map((point, p) => {
            const translated = other?.moves?.[j]?.path?.[p];
            return typeof point === 'string' || point.text === undefined ? point : { ...point, text: text(point.text, typeof translated === 'object' ? translated?.text : undefined) };
          }),
        })),
        units: phase.units.map((unit, j) => ({ ...unit, text: text(unit.text, other?.units?.[j]?.text) })),
        marks: phase.marks.map((mark, j) => ({ ...mark, text: text(mark.text, other?.marks?.[j]?.text) })),
      };
    }),
  };
}

/** 战役名：译本里的 name，没有就用原名。 */
export const battleName = (lang: Locale, battle: Battle) => (lang === 'zh' ? battle.name : text(battle.name, overlayOf(lang, battle.name)?.name));
