// Náhled vkládání Moje atypy (A5b 4): obrys pod kurzorem sedí s tím, kam příkaz atypLibrary.place kusy položí.
import { describe, expect, it } from 'vitest';
import { boxOutline, cabinetBox, cabinetFrame } from '../cabinet/frame.ts';
import { project } from '../clipboard/testing.ts';
import type { Id } from '../ids/index.ts';
import { entryObject, parseAtypEntry } from './file.ts';
import { placedOutlines } from './summary.ts';

const N = 'navrh-atyp-nabytek-2 3.13 / A5b 4';

function entry(kind: 'cabinet' | 'assembly') {
  const a = project(0);
  const box = (x: number) =>
    a.run('cabinet.create', {
      storeyId: a.storeyId,
      point: { x, y: 0 },
      width: 600,
      height: 870,
      depth: 600,
    })[0] as Id;
  const ids = [box(0), box(600)];
  const [aid] = a.run('assembly.create', { memberIds: ids });
  const pack = a.query<{ package: unknown }>('atypLibrary.pack', { id: kind === 'assembly' ? aid : ids[0] });
  const meta = {
    format: 'bim-light-atyp',
    id: 'x',
    name: 'X',
    kind,
    version: 1,
    savedAt: '2026-12-19T10:00:00Z',
  };
  const r = parseAtypEntry({ ...meta, package: JSON.parse(JSON.stringify(pack.package)) });
  if (!r.ok) throw new Error(r.error);
  return r.entry;
}

const round = (os: { x: number; y: number }[][]) =>
  os.map((o) => o.map((p) => [Math.round(p.x), Math.round(p.y)]));

describe(N, () => {
  for (const kind of ['cabinet', 'assembly'] as const)
    it(`${N}: náhled ${kind} natočený o 90° = obrysy vložených kusů`, () => {
      const e = entry(kind);
      const b = project(1);
      const w = { point: { x: 1000, y: 500 }, rotation: 90 };
      b.run('atypLibrary.place', {
        entry: JSON.parse(JSON.stringify(entryObject(e))),
        storeyId: b.storeyId,
        ...w,
      });
      const placed = Object.values(b.model.cabinets).map((c) =>
        boxOutline(cabinetFrame(b.model, c), cabinetBox(c)),
      );
      expect(round(placedOutlines(e, w)).sort()).toEqual(round(placed).sort());
    });
});
