import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { dynastyCatalog } from '../../src/lib/timeline/catalog';
import { parseEraDocument } from '../../src/lib/timeline/markdown';

test('provides at least one complete event for every confirmed stage', () => {
  for (const dynasty of dynastyCatalog) {
    const source = readFileSync(resolve('src', 'eras', `${dynasty}.md`), 'utf8');
    expect(parseEraDocument(dynasty, source).length, dynasty).toBeGreaterThan(0);
  }
});
