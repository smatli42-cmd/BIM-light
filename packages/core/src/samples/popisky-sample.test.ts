// Scéna popisky (navrh-editor-popisek P1, P2): stavy popisek podle popisu scény a náhled typu = kresba výkresu.
import { expect, it } from 'vitest';
import { labelSubject, sampleLabel, SAMPLE_SUBJECT } from '../furniture/label-sample.ts';
import { sequentialIds } from '../ids/index.ts';
import { defaultLabelType } from '../label/registry.ts';
import { labelTypeUsage } from '../label/usage.ts';
import { labelList } from '../queries/label-types.ts';
import { drawView } from '../view/draw-view.ts';
import { buildSample, findSample } from './index.ts';

const model = () => buildSample(findSample('popisky')!, sequentialIds());
interface Row {
  id: string;
  owner: { kind: string };
  elementId: string;
  typeName: string;
  rows: string[];
  leader: boolean;
}

it('navrh-editor-popisek P1 / ukázka: typy, řádky a odkazová čára podle popisu scény', () => {
  const m = model();
  const rows = labelList.run(m, {}) as Row[];
  expect(
    rows.map((r) => `${r.typeName}: ${r.rows.join(' / ')}${r.leader ? ' + čára' : ''}`),
  ).toMatchInlineSnapshot(`
    [
      "Kolečko: A01",
      "Kolečko: A02 + čára",
      "Kolečko: A03",
      "Kolečko: A03",
      "Kolečko a materiál: A04 / mat.: LTD bílá, bílá",
      "Rámeček a rozměry: A05 / 1500 × 400",
      "Kolečko: A05.12",
      "Kolečko: N01",
      "Text s čarou: N02 + čára",
      "Kolečko: A01",
      "Kolečko: A02",
    ]
  `);
});

it('navrh-editor-popisek P2 / náhled typu kreslí stejnou popisku jako výkres', () => {
  const m = model();
  const [view] = Object.values(m.views);
  const label = (labelList.run(m, {}) as Row[]).find((r) => r.rows[0] === 'A01')!;
  const type = defaultLabelType(m.display, 'furniture');
  const subject = labelSubject(m, label.elementId)!;
  const sample = sampleLabel(m, view!, { type, subject, scale: view!.scale });
  const plain = (all: readonly { source: object }[]) => all.map((p) => ({ ...p, source: null, font: null }));
  const drawn = drawView(m, view!.id).primitives.filter((p) => p.source.elementId === label.id);
  expect(plain(sample.primitives)).toEqual(plain(drawn));
  expect(labelTypeUsage(m, type.id).places.length).toBe(2);
});

it('navrh-editor-popisek P2 / náhled bez nábytku v projektu má vzorový kus 1800 × 600', () => {
  const m = model();
  const view = Object.values(m.views)[0]!;
  const type = { ...defaultLabelType(m.display, 'furniture'), rows: [{ parts: [{ field: 'width' }] }] };
  const s = sampleLabel(m, view, { type, subject: SAMPLE_SUBJECT, offset: { x: 0, y: -900 }, scale: 50 });
  expect(s.lines.map((l) => l.text)).toEqual(['1800']);
  expect(s.layout.outside).toBe(true);
  expect(s.layout.leader).not.toBeNull();
});
