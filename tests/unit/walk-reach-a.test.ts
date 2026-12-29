import { reach } from './walk-reach';
import { expect, it } from 'vitest';
import { CAPITAL_CITIES } from '../../src/lib/timeline/cities';

reach(['隋唐长安', '北京', '汴京']);

it('九处城址一处不漏', () => { expect(CAPITAL_CITIES.filter((city) => city.walk).map((city) => city.name).sort()).toEqual(['隋唐长安', '北京', '汴京', '建康', '临安', '邺城', '汉长安', '汉魏洛阳', '隋唐洛阳'].sort()); });
