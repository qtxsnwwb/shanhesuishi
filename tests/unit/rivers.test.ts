import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import relief from '../../src/lib/timeline/battle-relief.json';
import { RIVER_TOPICS, capitalOutlines, cityForPlace, overlayOf, pastCourses, riversForEvent, type RiverScene } from '../../src/lib/timeline/rivers';
import { wholeShares } from '../../src/lib/timeline/river-model';
import { siteEvents } from '../../src/lib/timeline/site-data';
import { THEMES } from '../../src/lib/timeline/themes';

const titles = new Set(siteEvents().payloads.map((event) => event.title));
const inside = (view: { west: number; south: number; east: number; north: number }, lon: number, lat: number) =>
  lon >= view.west && lon <= view.east && lat >= view.south && lat <= view.north;

describe('山河变迁专题', () => {
  it('每张图引用的河道、湖泊、堤防、淤地都有数据，标注都在图内', () => {
    expect(RIVER_TOPICS.length).toBeGreaterThan(0);
    RIVER_TOPICS.forEach((topic) => {
      const scenes: Array<[string, RiverScene, typeof topic.view]> = [
        ...topic.stages.map((stage) => [stage.title, stage, stage.view ?? topic.view] as [string, RiverScene, typeof topic.view]),
        ...topic.details.map((detail) => [detail.title, detail, detail.view] as [string, RiverScene, typeof topic.view]),
      ];
      scenes.forEach(([title, scene, view]) => {
        scene.courses.forEach(([id]) => expect(topic.courses[id], `${title}：${id}`).toBeDefined());
        (scene.waters ?? []).forEach((id) => expect(topic.waters[id], `${title}：${id}`).toBeDefined());
        (scene.isles ?? []).forEach((id) => expect(topic.isles?.[id], `${title}：${id}`).toBeDefined());
        (scene.lines ?? []).forEach((id) => expect(topic.lines[id], `${title}：${id}`).toBeDefined());
        (scene.silt ?? []).forEach((id) => expect(topic.silt[id], `${title}：${id}`).toBeDefined());
        (scene.floods ?? []).forEach((id) => expect(topic.floods[id], `${title}：${id}`).toBeDefined());
        scene.marks.forEach((mark) => expect(inside(view, mark.lon, mark.lat), `${title}：${mark.text}`).toBe(true));
        scene.places.forEach((place) => expect(inside(view, place.lon, place.lat), `${title}：${place.name}`).toBe(true));
      });
    });
  });

  it('每个时期都有一条主河道（湖泊专题是有湖面，户口专题是有气泡）、写明出处，相关史事都在站内', () => {
    RIVER_TOPICS.forEach((topic) => topic.stages.forEach((stage) => {
      if (topic.kind === 'lake') expect(stage.lakes || (stage.waters ?? []).length > 0, stage.title).toBe(true);
      else if (topic.kind === 'people') expect((stage.bubbles ?? []).length, stage.title).toBeGreaterThan(8);
      else expect(stage.courses.some(([, role]) => role === 'main'), stage.title).toBe(true);
      expect(stage.source, stage.title).toBeTruthy();
      stage.events.forEach((title) => expect(titles.has(title), `${stage.title}：${title}`).toBe(true));
    }));
  });

  it('局部图都对得上时期，地形底图都已生成', () => {
    const registered = relief as unknown as Record<string, Record<string, string>>;
    RIVER_TOPICS.forEach((topic) => {
      const ids = topic.stages.map((stage) => stage.id);
      topic.details.forEach((detail) => expect(ids, detail.title).toContain(detail.stage));
      expect(registered[topic.name], topic.name).toBeDefined();
      [topic.view, ...(topic.overlayView ? [topic.overlayView] : []), ...topic.stages.flatMap((stage) => stage.view ?? []), ...topic.details.map((detail) => detail.view)].forEach((view) => {
        const file = registered[topic.name][[view.west, view.south, view.east, view.north].join(',')];
        expect(file, topic.name).toBeDefined();
        expect(existsSync(resolve(__dirname, `../../public${file}`)), file).toBe(true);
      });
    });
  });

  it('旧河道只列以前走过、这一步不走的', () => {
    const topic = RIVER_TOPICS.find((item) => item.name === '黄河改道')!;
    expect(pastCourses(topic, 0)).toEqual([]);
    topic.stages.forEach((stage, index) => {
      const now = stage.courses.map(([id]) => id);
      expect(pastCourses(topic, index).filter((id) => now.includes(id)), stage.title).toEqual([]);
    });
  });

  it('总图和「今天的河道」引用的河段都有数据；借用的天然河道、黄河、海运线不算废弃的运河', () => {
    RIVER_TOPICS.forEach((topic) => {
      const today = topic.today ?? [];
      const lake = topic.kind === 'lake';
      overlayOf(topic).flatMap((item) => item.waters ?? []).concat(lake ? today : []).forEach((id) => expect(topic.waters[id], `${topic.name}：${id}`).toBeDefined());
      overlayOf(topic).flatMap((item) => item.courses).concat(lake ? [] : today).forEach((id) => expect(topic.courses[id], `${topic.name}：${id}`).toBeDefined());
      topic.overlayPlaces.forEach((place) => expect(inside(topic.overlayView ?? topic.view, place.lon, place.lat), `${topic.name}：${place.name}`).toBe(true));
    });
    const canal = RIVER_TOPICS.find((topic) => topic.name === '大运河')!;
    const past = pastCourses(canal, canal.stages.findIndex((stage) => stage.id === '南北分治'));
    expect(past).toContain('通济渠');
    expect(past.filter((id) => id.startsWith('黄河·') || id === '淮水段')).toEqual([]);
  });

  it('地面剖面的湖和标注都在切开的范围里', () => {
    RIVER_TOPICS.filter((topic) => topic.section).forEach(({ section }) => {
      const { west, east, lake, marks, heights } = section!;
      expect(heights.length).toBeGreaterThan(50);
      [...(lake ? [lake.west, lake.east] : []), ...marks.map((mark) => mark.lon)].forEach((lon) => expect(lon >= west && lon <= east, `${lon}`).toBe(true));
    });
  });

  it('道路专题都标了关口，页顶链到的专题线存在', () => {
    const roads = RIVER_TOPICS.filter((topic) => topic.kind === 'road');
    expect(roads.map((topic) => topic.name)).toEqual(['蜀道', '函谷关与潼关', '历代大道']);
    roads.forEach((topic) => expect([...topic.stages, ...topic.details].some((scene) => scene.marks.some((mark) => mark.kind === 'pass')), topic.name).toBe(true));
    RIVER_TOPICS.forEach((topic) => topic.theme && expect(THEMES.map((theme) => theme.name), topic.name).toContain(topic.theme));
  });

  it('一地千年：名称沿革、地名入口、城墙轮廓都对得上', () => {
    const cities = RIVER_TOPICS.filter((topic) => topic.kind === 'city');
    expect(cities.map((topic) => topic.name)).toEqual(['西安', '洛阳', '开封', '北京', '南京', '杭州']);
    const claimed = cities.flatMap((topic) => topic.placeNames ?? []);
    expect(new Set(claimed).size).toBe(claimed.length);
    cities.forEach((topic) => {
      expect(topic.lineage!.length, topic.name).toBeGreaterThan(4);
      const steps = topic.lineage!.map((entry) => entry.step);
      expect(steps, topic.name).toEqual([...steps].sort((a, b) => a - b));
      expect(Math.max(...steps), topic.name).toBeLessThanOrEqual(topic.stages.length);
      topic.stages.forEach((stage) => {
        const view = stage.view ?? topic.view;
        stage.courses.filter(([, role]) => role === 'main' || role === 'branch').forEach(([id]) => topic.courses[id].points.forEach(([lon, lat]) => expect(inside(view, lon, lat), `${topic.name}·${stage.title}：${id}`).toBe(true)));
      });
    });
    expect(cityForPlace('建康')?.name).toBe('南京');
    expect(cityForPlace('成都')).toBeUndefined();
    const areas = Object.fromEntries(capitalOutlines().map((item) => [item.name, item.area]));
    expect(areas['唐长安']).toBeGreaterThan(80);
    expect(areas['唐长安']).toBeLessThan(88);
    expect(areas['金中都']).toBeLessThan(areas['元大都']);
  });

  it('户口专题：每一期各大区加起来是全国，南北横条和地图一致', () => {
    const topic = RIVER_TOPICS.find((item) => item.kind === 'people')!;
    const rows = topic.shares![0].rows;
    expect(rows.length).toBe(topic.stages.length);
    topic.stages.forEach((stage, index) => {
      const sum = (side?: string) => stage.bubbles!.filter((bubble) => !side || bubble.side === side).reduce((total, bubble) => total + bubble.share, 0);
      expect(sum(), stage.title).toBeGreaterThan(99.5);
      expect(sum(), stage.title).toBeLessThan(100.5);
      expect(rows[index].step).toBe(index + 1);
      (['north', 'mid', 'south'] as const).forEach((side) => expect(Math.abs(rows[index][side] - sum(side)), `${stage.title}：${side}`).toBeLessThan(0.2));
      stage.bubbles!.forEach((bubble) => expect(inside(topic.view, bubble.lon, bubble.lat), `${stage.title}：${bubble.name}`).toBe(true));
      expect(pastCourses(topic, index)).toEqual([]);
    });
    topic.details.flatMap((detail) => (detail.bubbles ?? []).map((bubble) => ({ bubble, view: detail.view }))).forEach(({ bubble, view }) => expect(inside(view, bubble.lon, bubble.lat), bubble.name).toBe(true));
    topic.shares!.flatMap((group) => group.rows).forEach((row) => expect(Math.abs(row.north + row.mid + row.south - 100), row.name).toBeLessThan(0.3));
  });

  it('份额取整后合计仍是 100', () => {
    expect(wholeShares([55.5, 0, 44.5])).toEqual([56, 0, 44]);
    expect(wholeShares([39.4, 24.3, 36.3])).toEqual([40, 24, 36]);
    expect(wholeShares([35, 10, 55])).toEqual([35, 10, 55]);
  });

  it('一件事可以同时出现在几个专题里', () => {
    expect(riversForEvent('王景修治汴渠').map((item) => item.topic.name)).toEqual(['黄河改道', '大运河', '梁山泊']);
  });

  it('从一件史事能找到它在第几步', () => {
    const step = riversForEvent('黄河铜瓦厢决口改道').find((item) => item.topic.name === '黄河改道')!;
    expect(step.topic.name).toBe('黄河改道');
    expect(step.topic.stages[step.step - 1].id).toBe('晚清');
    expect(riversForEvent('赤壁之战')).toEqual([]);
  });
});
