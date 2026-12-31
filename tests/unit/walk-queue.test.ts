import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let queue: typeof import('../../src/lib/timeline/walk-queue');
const flush = () => vi.advanceTimersByTimeAsync(0);
beforeEach(async () => { vi.useFakeTimers(); vi.resetModules(); queue = await import('../../src/lib/timeline/walk-queue'); });
afterEach(() => { vi.useRealTimers(); });
/** 自己说什么时候下好的一件。 */
const held = () => { let done!: (value: string) => void; let fail!: (error: Error) => void; const load = vi.fn(() => new Promise<string>((yes, no) => { done = yes; fail = no; })); return { load, done: (value = '好') => done(value), fail: (error = new TypeError('Failed to fetch')) => fail(error) }; };

describe('进城下载的先后', () => {
  it('前一档都到齐了，后一档才开始', async () => {
    const [house, wall, folk] = [held(), held(), held()]; void queue.inTurn(3, folk.load); void queue.inTurn(0, house.load); void queue.inTurn(2, wall.load);
    // 排进来的那一刻前头没有别的，就先下着，不让网络空着。
    expect(folk.load).toHaveBeenCalledTimes(1); expect(house.load).toHaveBeenCalledTimes(1); expect(wall.load).not.toHaveBeenCalled();
    house.done(); await flush(); expect(wall.load).toHaveBeenCalledTimes(1);
  });
  it('贴图一回最多下二十四张，下好一张补一张', async () => {
    const all = Array.from({ length: 30 }, held); all.forEach(({ load }) => { void queue.inTurn(2, load); }); const begun = () => all.filter(({ load }) => load.mock.calls.length).length;
    expect(begun()).toBe(24); all[0].done(); await flush(); expect(begun()).toBe(25);
  });
  it('断了隔一阵自己再试，试成了就当没断过', async () => {
    const one = held(); const got = queue.inTurn(0, one.load); one.fail(); await flush(); expect(one.load).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000); expect(one.load).toHaveBeenCalledTimes(2); one.done('到了'); await expect(got).resolves.toBe('到了');
  });
  it('服务器说没有这个文件，就不再试；没下成也不挡后头的', async () => {
    const [lost, next] = [held(), held()]; const got = queue.inTurn(0, lost.load).catch((error: Error) => error.message); void queue.inTurn(2, next.load); lost.fail(new Error('404')); await flush();
    await expect(got).resolves.toBe('404'); expect(lost.load).toHaveBeenCalledTimes(1); expect(next.load).toHaveBeenCalledTimes(1);
  });
  it('点了重新下载就另下一遍，先到的算数', async () => {
    const one = held(); const got = queue.inTurn(0, one.load); expect(queue.pending()).toBe(true);
    queue.again(); expect(one.load).toHaveBeenCalledTimes(2); one.done('第二遍'); await expect(got).resolves.toBe('第二遍'); await flush(); expect(queue.pending()).toBe(false);
  });
});
