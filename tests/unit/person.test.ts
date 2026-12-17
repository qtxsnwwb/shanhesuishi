import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadEraEvents } from '../../src/lib/timeline/eras';
import { toEventPayloads } from '../../src/lib/timeline/payload';
import { personIndex, relationGraph } from '../../src/lib/timeline/person-page';

const erasDir = join(__dirname, '../../src/eras');
const records = toEventPayloads(loadEraEvents(Object.fromEntries(readdirSync(erasDir).map((file) => [`../eras/${file}`, readFileSync(join(erasDir, file), 'utf8')]))));
const index = personIndex(records);

describe('人物关系网', () => {
  const graph = relationGraph('唐玄宗', index.get('唐玄宗')!, index);
  const ring = graph.nodes.filter((node) => !node.center);

  it('中心是本人，周围是常同场的人物', () => {
    expect(graph.nodes[0]).toMatchObject({ name: '唐玄宗', center: true });
    expect(ring.length).toBeGreaterThan(3);
    expect(ring.map((node) => node.name)).toContain('高力士');
  });

  it('中心到每人一条线，圈上同场者互连，权重为同场件数', () => {
    expect(graph.links.filter((link) => link.spoke)).toHaveLength(ring.length);
    graph.links.filter((link) => !link.spoke).forEach((link) => {
      expect(ring.map((node) => node.name)).toEqual(expect.arrayContaining([link.a, link.b]));
      expect(link.weight).toBeGreaterThan(0);
    });
  });

  it('坐标都落在画布里', () => {
    graph.nodes.forEach((node) => {
      expect(node.x).toBeGreaterThanOrEqual(0);
      expect(node.x).toBeLessThanOrEqual(graph.width);
      expect(node.y).toBeGreaterThanOrEqual(0);
      expect(node.y).toBeLessThanOrEqual(graph.height);
    });
  });
});
