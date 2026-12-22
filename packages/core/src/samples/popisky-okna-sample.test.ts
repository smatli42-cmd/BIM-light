// Scéna popisky-okna (navrh-editor-popisek P3): stavy popisek oken a dveří podle popisu scény.
import { expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { labelList } from '../queries/label-types.ts';
import { buildSample, findSample } from './index.ts';

interface Row {
  typeName: string;
  rows: string[];
  leader: boolean;
  visible: boolean;
}

it('navrh-editor-popisek P3 / ukázka: typy, řádky a odkazová čára oken a dveří podle popisu scény', () => {
  const m = buildSample(findSample('popisky-okna')!, sequentialIds());
  const rows = labelList.run(m, {}) as Row[];
  const text = (r: Row) => `${r.typeName}: ${r.rows.join(' / ')}${r.leader ? ' + čára' : ''}`;
  expect(rows.map((r) => `${text(r)}${r.visible ? '' : ' (skrytá)'}`)).toMatchInlineSnapshot(`
    [
      "Kolečko: O01 + čára",
      "Rámeček s rozměrem: O02 / 900 × 1 200 + čára",
      "Kolečko: O03 + čára",
      "Kolečko: O04",
      "Šířka / výška: 1 290 / 2 200",
      "Kolečko: D01 + čára (skrytá)",
      "Šířka / výška: 800 / 1 970",
      "Kolečko: D02 + čára (skrytá)",
      "Označení a rozměr: D03 / 800 / 1 970",
      "Kolečko: D03 + čára (skrytá)",
    ]
  `);
});
