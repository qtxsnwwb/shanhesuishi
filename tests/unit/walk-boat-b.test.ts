import { describe } from 'vitest';
import { boatsIn, canvas } from './walk-boat';

describe('能划的小船（第 2 份）', () => { canvas(); boatsIn(1, 3); });
