// Kus z vlastní šablony v ukázkovém domě (navrh-p2b-sablony PS6): konferenční stolek s policí, jehož šablona jde
// otevřít v editoru šablon. Na konci receptu, ať id ostatních prvků stojí.
import { vec } from '../geometry/index.ts';
import { SHELF_TABLE } from './shelf-table-def.ts';
import type { SampleContext } from './types.ts';

export function houseShelfTable(c: SampleContext) {
  const [template] = c.run('itemTemplate.create', { definition: SHELF_TABLE });
  c.run('item.place', { template, storeyId: c.storeyId, point: vec(5700, 3200) });
}
