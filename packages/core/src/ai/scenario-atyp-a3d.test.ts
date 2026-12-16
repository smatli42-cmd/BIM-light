// AI scénář – ohýbaná deska a lamely po dráze (navrh-atyp-a3d kap. 7 bod 8): pult recepce jen JSON voláními
// z registru – pracovní deska z obrysu (cabinet.setBoardOutline), hrany z dotazu cabinet.boardEdges, čelo
// podle obrysu (cabinet.addBentBoard › follow), lamely na filcu (cabinet.addSlats); dotazy cabinet.bentBoards
// a cabinet.slats dají stejná čísla jako výpis cabinet.parts.
import { describe, expect, it } from 'vitest';
import { must, room, start } from './scenario-helpers.ts';

const P = 'navrh-atyp-a3d 7 bod 8';
const Q = 0.4142;

interface Edges {
  boards: { id: string; orientation: string; z?: number; edges: { index: number; arc: boolean }[] }[];
}
interface Bent {
  id: string;
  pieces: { kind: string; length: number; outer: number; inner: number; radius: number | null }[];
}
interface Slats {
  count: number;
  length: number;
  pitch: number;
  runMeters: number;
  backingArea: number;
  supply: string;
}
interface Parts {
  parts: { name: string; length: number; count: number; note: string }[];
}

describe(`AI scénář: ${P}`, () => {
  it(`${P}: pult recepce – deska z obrysu, čelo podle obrysu, 103 lamel; dotazy = výpis`, () => {
    const c = start();
    const [left] = room(c);
    const id = must(
      c.ai.call<string[]>('cabinet.create', {
        wallId: left,
        point: { x: 300, y: 300 },
        ...{ width: 3025, height: 750, depth: 1575, plinth: 0, shelves: 0, doors: 0 },
      })[0],
    );
    const edges = () => c.ai.call<Edges>('cabinet.boardEdges', { cabinetId: id });
    const flats = edges().boards.filter((b) => b.orientation === 'flat');
    const top = must(flats.at(-1));
    const others = edges()
      .boards.filter((b) => b.id !== top.id)
      .map((b) => b.id);
    c.ai.call('cabinet.deleteBoards', { cabinetId: id, boardIds: others });
    c.ai.call('cabinet.setBoardOutline', {
      cabinetId: id,
      boardId: top.id,
      contour: {
        points: [
          { x: 0, y: 1575 },
          { x: 0, y: 1025 },
          { x: 1025, y: 0 },
          { x: 3025, y: 0 },
          { x: 3025, y: 600 },
          { x: 600, y: 600 },
          { x: 600, y: 1575 },
        ],
        bulges: [0, Q, 0, 0, 0, 0, 0],
      },
    });
    const arc = must(must(edges().boards.find((b) => b.id === top.id)).edges.find((e) => e.arc)).index;
    const [bent] = c.ai.call<string[]>('cabinet.addBentBoard', {
      cabinetId: id,
      follow: { boardId: top.id, from: arc - 1, to: arc + 1, offset: 25 },
      ...{ z: 140, height: 585, thickness: 18, name: 'čelo', bend: { kind: 'flexMdf', layers: 2 } },
    });
    c.ai.call('cabinet.addSlats', {
      cabinetId: id,
      host: { kind: 'bent', id: bent },
      template: 'lamela-27x13',
      layout: { kind: 'pitch', value: 40, justify: 'center' },
      backing: { kind: 'felt', thickness: 9 },
      supply: { kind: 'slats', stock: 2400 },
    });
    const b = must(c.ai.call<Bent[]>('cabinet.bentBoards', { cabinetId: id })[0]);
    expect(b.pieces.map((p) => [p.kind, Math.round(p.length)])).toEqual([
      ['straight', 550],
      ['bent', 1571],
      ['straight', 2000],
    ]);
    expect(must(b.pieces[1]).radius).toBe(1000);
    const s = must(c.ai.call<Slats[]>('cabinet.slats', { cabinetId: id })[0]);
    expect([s.count, s.length, s.pitch, s.runMeters, s.backingArea]).toEqual([103, 585, 40, 60.3, 2.41]);
    expect(s.supply).toBe('pruty 2400: 26 ks');
    // Stejná čísla jako výpis dílců.
    const parts = must(c.ai.call<Parts[]>('cabinet.parts', { cabinetId: id })[0]).parts;
    expect(parts.filter((r) => r.name.startsWith('čelo')).map((r) => r.length)).toEqual(
      b.pieces.map((p) => p.length),
    );
    const lam = must(parts.find((r) => r.name === 'lamely – lamela'));
    expect([lam.count, lam.length]).toEqual([s.count, s.length]);
    expect(lam.note).toContain('pruty 2400: 26 ks');
  });
});
