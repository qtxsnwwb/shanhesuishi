import { describe } from 'vitest';
import { boatsIn, canvas } from './walk-boat';

describe('能划的小船（第 3 份）', () => { canvas(); boatsIn(2, 3); });
