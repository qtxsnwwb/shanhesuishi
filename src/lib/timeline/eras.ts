import { dynastyCatalog, type DynastyName } from './catalog';
import { parseEraDocument, type ParsedMarkdownEvent } from './markdown';

type EraSource = Record<string, string>;

export function loadEraEvents(sources: EraSource): ParsedMarkdownEvent[] {
  return dynastyCatalog.flatMap((dynasty: DynastyName) => {
    const source = sources[`../eras/${dynasty}.md`];
    return source ? parseEraDocument(dynasty, source) : [];
  }).sort((left, right) => left.year - right.year
    || (left.date.month ?? 1) - (right.date.month ?? 1)
    || (left.date.day ?? 1) - (right.date.day ?? 1)
    || left.displayOrder - right.displayOrder);
}

export function missingEraDocuments(sources: EraSource): DynastyName[] {
  return dynastyCatalog.filter((dynasty) => !sources[`../eras/${dynasty}.md`]);
}
