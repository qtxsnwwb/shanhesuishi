import { describe, expect, it } from 'vitest';
import { eventLinkKey, findLinkedEvent } from '../../src/lib/timeline/event-link';

const events = [
  { id: '546-1', year: 546, title: '玉壁之战' },
  { id: '543-2', year: 543, title: '玉壁之战' },
  { id: '-221-1', year: -221, title: '秦统一六国' },
  { id: '755-1', year: 755, title: '安史之乱爆发' },
];

describe('每件事的链接标记', () => {
  it('用年份加标题，公元前的年份带负号', () => {
    expect(eventLinkKey(events[3])).toBe('755-安史之乱爆发');
    expect(eventLinkKey(events[2])).toBe('-221-秦统一六国');
  });

  it('按年份和标题找到事件，重名的标题靠年份区分', () => {
    expect(findLinkedEvent('546-玉壁之战', events)?.id).toBe('546-1');
    expect(findLinkedEvent('543-玉壁之战', events)?.id).toBe('543-2');
    expect(findLinkedEvent('-221-秦统一六国', events)?.id).toBe('-221-1');
  });

  it('也认旧的「年份-序号」链接', () => {
    expect(findLinkedEvent('755-1', events)?.title).toBe('安史之乱爆发');
    expect(findLinkedEvent('-221-1', events)?.title).toBe('秦统一六国');
  });

  it('找不到或格式不对时返回空', () => {
    expect(findLinkedEvent('755-没有这件事', events)).toBeUndefined();
    expect(findLinkedEvent('755-9', events)).toBeUndefined();
    expect(findLinkedEvent('安史之乱爆发', events)).toBeUndefined();
  });
});
