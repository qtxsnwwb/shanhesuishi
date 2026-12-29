/** 后台线程：算完把结果递回去（walk-sums.ts）。 */
import { answer, type Ask } from './walk-sums';

const here = self as unknown as { onmessage: (event: MessageEvent<{ id: number; ask: Ask }>) => void; postMessage: (data: unknown, transfer: Transferable[]) => void };
here.onmessage = ({ data: { id, ask } }) => { const got = answer(ask); here.postMessage({ id, got }, [got.buffer as ArrayBuffer]); };
