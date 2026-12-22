// Scéna popisky-steny (navrh-editor-popisek P4): stavy značek stěn podle popisu scény.
import { expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { labelList } from '../queries/label-types.ts';
import { buildSample, findSample } from './index.ts';

it('navrh-editor-popisek P4 / ukázka: typy a řádky značek stěn podle popisu scény', () => {
  const m = buildSample(findSample('popisky-steny')!, sequentialIds());
  const rows = labelList.run(m, {}) as { typeName: string; rows: string[] }[];
  expect(rows.map((r) => `${r.typeName}: ${r.rows.join(' / ')}`)).toMatchInlineSnapshot(`
    [
      "Kolečko: A01",
      "Značka typu: S1",
      "Značka typu: S1",
      "Značka a tloušťka: S1 / 300",
      "Značka typu: S1",
      "Značka typu: S2",
      "Název a výška: Příčka 125 / v. 3,00 m",
    ]
  `);
});
