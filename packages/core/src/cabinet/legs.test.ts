// Sokl na nožkách (navrh-nozky 3.1–3.4, akceptační list 1–3 a 8): korpus na nožkách, lišta 50 za lícem čel,
// počet nožek podle šířky, zadní řada vypnutelná, výpis nožek a klipů, kontrola „nožka před soklem“.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { cabinetFittings } from './handles.ts';
import { clipBoxes, legsAt, legFindings, legRows } from './legs.ts';
import { cabinetSolids } from './solids.ts';
import type { Cabinet } from './types.ts';

const P = 'navrh-nozky 4';

function cab(width: number, extra: Record<string, unknown> = {}) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width, height: 720, depth: 560, plinth: 100, doors: 1, plinthStyle: 'legs', ...extra },
  });
  const c = () => f.model.cabinets?.[id as string] as Cabinet;
  return { f, id: id as string, c, board: (gen: string) => c().boards.find((b) => b.gen === gen)! };
}

describe('sokl na nožkách', () => {
  it(`${P} / 1: 600 × 720 × 560 – boky od 100, 4 nožky Ø 40 (50 od boků, 70 od líce korpusu, 50 od zad), lišta 600 × 100 × 16 50 za dvířky, výpis 4 nožky 90–120 a 2 klipy`, () => {
    const { f, c, board } = cab(600);
    expect(board('side-l').z).toBe(100);
    expect(board('bottom').z).toBe(100);
    const l = board('plinth');
    expect([l.x, l.y, l.z, l.length, l.width, l.thickness]).toEqual([0, 50, 0, 600, 100, 16]);
    const legs = legsAt(c())!;
    expect(legs.points.map((q) => [q.x, q.y])).toEqual([
      [50, 88],
      [550, 88],
      [50, 510],
      [550, 510],
    ]);
    expect(legs.diameter).toBe(40);
    const rows = cabinetFittings(c(), f.model);
    expect(rows.find((r) => r.kind === 'leg')).toMatchObject({
      name: 'Nožka rektifikační 90–120',
      count: 4,
    });
    expect(rows.find((r) => r.kind === 'plinthClip')?.count).toBe(2);
    expect(cabinetSolids(f.model, c()).filter((s) => s.key.startsWith('leg:'))).toHaveLength(4);
    expect(legFindings(c())).toEqual([]);
  });

  it(`${P} / 2: 900 → 5 nožek (pátá vpředu uprostřed), 1200 → 6, ruční count 4 u 1200 platí`, () => {
    const a = cab(900);
    const p = legsAt(a.c())!.points;
    expect(p).toHaveLength(5);
    expect(p.filter((q) => q.y === 88).map((q) => q.x)).toEqual([50, 450, 850]);
    const b = cab(1200);
    expect(legsAt(b.c())!.points).toHaveLength(6);
    b.f.run('cabinet.setCorpus', { cabinetId: b.id, legs: { count: 4 } });
    expect(legsAt(b.c())!.points).toHaveLength(4);
    b.f.run('cabinet.setCorpus', { cabinetId: b.id, legs: { count: 'auto' } });
    expect(legsAt(b.c())!.points).toHaveLength(6);
  });

  it(`${P} / 3: zadní nožky vypnuté → 2 nožky, u 900 → 3; výpis se změní`, () => {
    const a = cab(600, { legs: { back: false } });
    expect(legsAt(a.c())!.points).toHaveLength(2);
    const b = cab(900, { legs: { back: false } });
    expect(legsAt(b.c())!.points).toHaveLength(3);
    expect(cabinetFittings(b.c(), b.f.model).find((r) => r.kind === 'leg')?.count).toBe(3);
  });

  it(`${P} / 8 (S2): zapuštěný v líci korpusu, předsazený v líci čel, 50 za čely jen na nožkách`, () => {
    const { f, id, board } = cab(600);
    f.run('cabinet.setCorpus', { cabinetId: id, plinthStyle: 'recessed' });
    expect([board('plinth').y, board('side-l').z]).toEqual([18, 0]);
    f.run('cabinet.setCorpus', { cabinetId: id, plinthStyle: 'flush' });
    expect(board('plinth').y).toBe(0);
  });

  it(`${P} / 7 (3.1): nožka před lištou → varování „nožka před soklem“ s opravou, oprava ho odstraní`, () => {
    const { f, id, c } = cab(600, { legs: { front: 20 } });
    const [w] = legFindings(c());
    expect(w?.code).toBe('leg-before-plinth');
    f.run(w!.fix!.command, w!.fix!.params);
    expect(legFindings(c())).toEqual([]);
    expect(f.model.cabinets?.[id]?.corpus?.legs?.front).toBe(68);
  });

  it('navrh-nozky S11: vysoká skříň 600 → 4 nožky, 800 → 6', () => {
    expect(legsAt(cab(600, { height: 2100 }).c())!.points).toHaveLength(4);
    expect(legsAt(cab(800, { height: 2100 }).c())!.points).toHaveLength(6);
  });

  it('navrh-nozky 3.1: skříň bez dvířek i s větším zapuštěním má přední nožky za lištou bez varování; ruční číslo platí', () => {
    const { f, id, c } = cab(600, { doors: 0 });
    expect(legsAt(c())!.points[0]).toMatchObject({ y: 86 });
    expect(legFindings(c())).toEqual([]);
    f.run('cabinet.setPlinth', { cabinetId: id, setback: 90 });
    expect(legsAt(c())!.points[0]).toMatchObject({ y: 126 });
    f.run('cabinet.setCorpus', { cabinetId: id, legs: { front: 60 } });
    expect(legFindings(c()).map((x) => x.code)).toEqual(['leg-before-plinth']);
  });

  it.each([
    ['s dvířky', {}],
    ['bez dvířek', { doors: 0 }],
    ['silnější lišta', { doors: 0, legs: { thickness: 22 } }],
    ['větší nožka', { legs: { diameter: 60 } }],
  ])('fronta N1-2: výchozí nožka stojí celá za lištou – %s', (_, extra) => {
    const { c, board } = cab(600, extra);
    const l = legsAt(c())!;
    const gap = l.points[0]!.y - l.diameter / 2 - board('plinth').y - board('plinth').thickness;
    expect(gap).toBeGreaterThanOrEqual(0);
    expect(legFindings(c())).toEqual([]);
  });

  it('fronta N1-2: ruční nožka, která do lišty zasahuje, hlásí nález; oprava ji posune těsně za lištu', () => {
    const { f, id, c, board } = cab(600, { doors: 0, legs: { front: 70 } });
    const [w] = legFindings(c());
    expect(w?.code).toBe('leg-before-plinth');
    f.run(w!.fix!.command, w!.fix!.params);
    expect(legsAt(c())!.points[0]!.y - 20).toBe(board('plinth').y + board('plinth').thickness);
    expect(legFindings(c())).toEqual([]);
    expect(f.model.cabinets?.[id]?.corpus?.legs?.front).toBe(86);
  });

  it('navrh-nozky 3.6: legs u skříně, která na nožkách není, příkaz odmítne', () => {
    const { f, id } = cab(600, { plinthStyle: 'recessed' });
    expect(() => f.run('cabinet.setCorpus', { cabinetId: id, legs: { count: 4 } })).toThrow('plinthStyle');
  });

  it('revize 2026-12-24 / RN-92: ručně zadaný počet klipů platí ve výpisu, ve 3D je klip nejvýš u každé přední nožky', () => {
    const f = fixture();
    const [id] = f.run('cabinet.create', {
      storeyId: f.storeyId,
      point: { x: 0, y: 0 },
      ...{ width: 600, height: 870, depth: 560, plinthStyle: 'legs', legs: { clips: 5 } },
    }) as [string];
    const c = f.model.cabinets[id]!;
    expect(legRows(c).find((r) => r.kind === 'plinthClip')!.count).toBe(5);
    expect(clipBoxes(c)).toHaveLength(2);
  });
});
