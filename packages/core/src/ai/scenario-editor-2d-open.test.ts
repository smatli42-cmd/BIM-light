// AI scénář úprav 2D kresby na otevřených křivkách a mezi vlastníky (ED1, kontrola rozdílu 2026-12-15):
// otevřená křivka má o jednu hodnotu bulges méně než bodů; zaoblení, odsazení, rozdělení a spojení ji musí
// zachovat; úpravy dvou položek jen v rámci jednoho vlastníka (základ 28).
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

type P = { x: number; y: number };
interface Row {
  id: string;
  shape: { kind: string; a?: P; b?: P; path?: { points: P[]; bulges: number[]; closed: boolean } };
}

function setup() {
  const c = start();
  const create = (shape: unknown, o: Record<string, string> = { storeyId: c.storeyId }) =>
    must(c.ai.call<string[]>('draft.create', { ...o, shape })[0]);
  const get = (id: string) => must(c.ai.call<Row[]>('draft.list').find((r) => r.id === id));
  const all = () => c.ai.call<Row[]>('draft.list');
  return { ...c, create, get, all };
}

/** Otevřená křivka ve tvaru L: 0,0 → 1000,0 → 1000,800. */
const ell = {
  kind: 'polyline',
  path: {
    points: [
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
      { x: 1000, y: 800 },
    ],
    bulges: [0, 0],
    closed: false,
  },
};

const sane = (r: Row) => {
  const p = must(r.shape.path);
  expect(p.bulges).toHaveLength(p.closed ? p.points.length : p.points.length - 1);
};

describe('AI scénář: úpravy otevřených křivek (ED1)', () => {
  it('kontrola rozdílu ED1 / otevřená křivka: Zaoblit volbou Křivka i rohem v jedné křivce', () => {
    const c = setup();
    const id = c.create(ell);
    c.ai.call('draft.fillet', { a: { id, point: { x: 500, y: 0 } }, radius: 100, polyline: true });
    sane(c.get(id));
    expect(c.get(id).shape.path?.points).toHaveLength(4);
    const id2 = c.create(ell);
    c.ai.call('draft.chamfer', {
      a: { id: id2, point: { x: 500, y: 0 } },
      b: { id: id2, point: { x: 1000, y: 400 } },
      d1: 50,
    });
    sane(c.get(id2));
  });

  it('kontrola rozdílu ED1 / otevřená křivka: Odsadit, Rozdělit a Spojit dají platnou křivku', () => {
    const c = setup();
    const id = c.create(ell);
    const [off] = c.ai.call<string[]>('draft.offset', { id, distance: 50, side: { x: 500, y: 300 } });
    sane(c.get(must(off)));
    const [rest] = c.ai.call<string[]>('draft.break', { id, at: { x: 500, y: 0 } });
    sane(c.get(id));
    expect(rest).toBeDefined();
    const a = c.create({ kind: 'line', a: { x: 0, y: 2000 }, b: { x: 500, y: 2000 } });
    const b = c.create({ kind: 'line', a: { x: 500, y: 2000 }, b: { x: 500, y: 2500 } });
    c.ai.call('draft.join', { ids: [a, b] });
    sane(c.get(a));
  });

  it('základ 28 / ED1: Zaoblit, Spojit a Kopírovat vlastnosti odmítnou položky dvou vlastníků', () => {
    const c = setup();
    const sec = must(
      c.ai.call<string[]>('section.create', { start: { x: -1000, y: 0 }, end: { x: 3000, y: 0 } })[0],
    );
    const a = c.create({ kind: 'line', a: { x: 0, y: 0 }, b: { x: 1000, y: 0 } });
    const b = c.create({ kind: 'line', a: { x: 1000, y: 0 }, b: { x: 1000, y: 500 } }, { sectionId: sec });
    const pick = (id: string, point: P) => ({ id, point });
    expect(() =>
      c.ai.call('draft.fillet', {
        a: pick(a, { x: 500, y: 0 }),
        b: pick(b, { x: 1000, y: 250 }),
        radius: 10,
      }),
    ).toThrow();
    expect(() => c.ai.call('draft.join', { ids: [a, b] })).toThrow();
    expect(() => c.ai.call('draft.matchProps', { from: a, ids: [b] })).toThrow();
  });

  it('kontrola rozdílu ED1 / Odsadit: úzký obdélník dovnitř o víc než polovinu šířky se odmítne', () => {
    const c = setup();
    const pts = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 1000 },
      { x: 0, y: 1000 },
    ];
    const id = c.create({ kind: 'polyline', path: { points: pts, bulges: [0, 0, 0, 0], closed: true } });
    expect(() => c.ai.call('draft.offset', { id, distance: 80, side: { x: 50, y: 500 } })).toThrow();
  });

  it('kontrola rozdílu ED1 / Zaoblit rovnoběžky bez oříznutí: přibude půlkruh, čáry se nezmění', () => {
    const c = setup();
    const a = c.create({ kind: 'line', a: { x: 0, y: 0 }, b: { x: 1000, y: 0 } });
    const b = c.create({ kind: 'line', a: { x: 0, y: 40 }, b: { x: 900, y: 40 } });
    c.ai.call('draft.fillet', {
      a: { id: a, point: { x: 900, y: 0 } },
      b: { id: b, point: { x: 800, y: 40 } },
      radius: 5,
      trim: false,
    });
    expect(c.get(b).shape.b?.x).toBe(900);
    expect(c.all()).toHaveLength(3);
  });

  it('kontrola rozdílu ED1 / Protáhnout: zamčená čára v okně se přeskočí, ostatní se protáhnou', () => {
    const c = setup();
    const a = c.create({ kind: 'line', a: { x: 0, y: 0 }, b: { x: 1000, y: 0 } });
    const b = c.create({ kind: 'line', a: { x: 0, y: 500 }, b: { x: 1000, y: 500 } });
    c.ai.call('draft.update', { draftIds: [b], locked: true });
    c.ai.call('selection.stretch', {
      draftIds: [a, b],
      box: { a: { x: 900, y: -100 }, b: { x: 1100, y: 600 } },
      vector: { x: 200, y: 0 },
    });
    expect(c.get(a).shape.b?.x).toBe(1200);
    expect(c.get(b).shape.b?.x).toBe(1000);
  });

  it('připomínka uživatele 2026-12-15 / Odsadit výběr: všechny vybrané čáry o stejnou vzdálenost ke kurzoru', () => {
    const c = setup();
    const a = c.create({ kind: 'line', a: { x: 0, y: 0 }, b: { x: 1000, y: 0 } });
    const b = c.create({ kind: 'line', a: { x: 0, y: 500 }, b: { x: 1000, y: 500 } });
    const made = c.ai.call<string[]>('draft.offset', { ids: [a, b], distance: 50, side: { x: 500, y: 250 } });
    expect(made).toHaveLength(2);
    const ys = made.map((id) => c.get(id).shape.a?.y).sort((p, q) => (p ?? 0) - (q ?? 0));
    expect(ys).toEqual([50, 450]);
    const via = c.ai.call<string[]>('draft.offset', { ids: [a, b], through: { x: 500, y: -100 } });
    expect(via.map((id) => c.get(id).shape.a?.y).sort((p, q) => (p ?? 0) - (q ?? 0))).toEqual([-100, 400]);
  });
});
