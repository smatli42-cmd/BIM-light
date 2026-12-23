// Scéna popisky-rezy (navrh-editor-popisek P5): které popisky řezy, pohled a výkres ukazují podle popisu scény.
import { expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { labelList } from '../queries/label-list.ts';
import { PdfLayers } from '../pdf/layers.ts';
import { composeSheet } from '../sheet/compose.ts';
import { buildSample, findSample } from './index.ts';

interface Row {
  rows: string[];
  target: string;
  visible: boolean;
}

it('navrh-editor-popisek P5 / ukázka: popisky pohledu a obou řezů podle popisu scény', () => {
  const m = buildSample(findSample('popisky-rezy')!, sequentialIds());
  const seen = Object.fromEntries(
    Object.values(m.sections).map((s) => [
      s.name,
      (labelList.run(m, { sectionId: s.id }) as Row[])
        .filter((r) => r.visible)
        .map((r) => r.rows.join(' / ')),
    ]),
  );
  expect(seen).toMatchInlineSnapshot(`
    {
      "Jižní": [
        "D01",
        "O01",
        "O02",
        "O03",
      ],
      "Severní": [],
      "Východní": [],
      "Západní": [],
      "Řez A": [
        "A01 / v. 2300",
        "A03",
        "A05",
        "O04",
        "S1",
        "S1",
        "S2",
      ],
      "Řez B": [
        "O02",
        "O04",
        "O05",
        "S1",
        "S1",
      ],
    }
  `);
  expect(checkIntegrity(m).filter((f) => f.severity === 'error')).toEqual([]);
});

it('navrh-editor-popisek P5/6: popisky pohledu a řezu jsou na výkrese a v PDF ve vrstvě Popisky', () => {
  const m = buildSample(findSample('popisky-rezy')!, sequentialIds());
  const layers = new PdfLayers(m);
  const [sheetId] = Object.keys(m.sheets);
  const tags = (composeSheet(m, sheetId!)?.drawings ?? []).map((d) =>
    (d.content?.primitives ?? []).flatMap((p) =>
      p.kind === 'text' && layers.of(p, 'section').includes('Popisky') ? [p.text] : [],
    ),
  );
  expect(tags.map((t) => t.sort())).toEqual([
    ['D01', 'O01', 'O02', 'O03'],
    ['A01', 'A03', 'A05', 'O04', 'S1', 'S1', 'S2', 'v. 2300'],
  ]);
});
