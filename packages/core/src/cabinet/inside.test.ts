// Menu nábytku, etapa 1 (docs/maketa-menu-nabytku.md, schváleno 26. 12. 2026): vkládání do vnitřku jedním klikem –
// příkaz cabinet.addInside dá totéž, co ukázal náhled (planInside), a je to jeden krok Zpět.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { boardBox } from './frame.ts';
import { planInside } from './inside-plan.ts';
import type { InsideIn, InsideKind } from './inside-types.ts';
import { cabinetRails } from './rails.ts';
import { laidSpaces } from './spaces.ts';
import type { Cabinet } from './types.ts';

const P = 'maketa-menu-nabytku 2 Vnitřek';

/** Prázdná přihrádka 1 800 × 2 200 mm (korpus 18, bez soklu). */
function empty(patch: Record<string, unknown> = {}) {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 1836, height: 2236, depth: 600, plinth: 0, shelves: 0, doors: 0, ...patch },
  });
  const cid = id as string;
  const c = () => f.model.cabinets[cid] as Cabinet;
  const add = (kind: InsideKind, x: number, z: number, more: Partial<InsideIn> = {}) => {
    const plan = planInside(c(), { kind, point: { x, z }, ...more });
    if (typeof plan === 'string') throw new Error(plan);
    const created = f.run('cabinet.addInside', { cabinetId: cid, kind, point: { x, z }, ...more });
    // Náhled = výsledek.
    expect(created).toEqual(plan.created);
    expect(c().boards).toEqual(plan.cabinet.boards);
    return created;
  };
  const box = (b: string) => boardBox(c().boards.find((x) => x.id === b) as Cabinet['boards'][number]);
  const widths = () => laidSpaces(c()).spaces.map((s) => Math.round(s.rect.x1 - s.rect.x0));
  const heights = () => laidSpaces(c()).spaces.map((s) => Math.round(s.rect.z1 - s.rect.z0));
  const why = (kind: InsideKind, x: number, z: number, more: Partial<InsideIn> = {}) =>
    planInside(c(), { kind, point: { x, z }, ...more });
  return { f, id: cid, c, add, box, widths, heights, why };
}

describe(`${P} – příčky a pevné police`, () => {
  it(`${P} / příčka stojí na místě kliknutí, míry vlevo a vpravo; jeden krok Zpět`, () => {
    const s = empty();
    const plan = s.why('divider', 618, 1000);
    expect(typeof plan !== 'string' && plan.dims.map((d) => Math.round(d.to - d.from))).toEqual([591, 1191]);
    const before = s.c();
    const [p] = s.add('divider', 618, 1000);
    expect(s.box(p as string)).toMatchObject({ x: 609, dx: 18 });
    expect(s.widths()).toEqual([591, 1191]);
    s.f.editor.undo();
    expect(s.c()).toEqual(before);
  });

  it(`${P} / světlá míra: šířka druhé přihrádky posune příčku, první se dopočítá`, () => {
    const s = empty();
    s.add('divider', 618, 1000);
    s.f.run('cabinet.setSpaceSize', { cabinetId: s.id, path: [1], size: 1000 });
    expect(s.widths()).toEqual([782, 1000]);
  });

  it(`${P} / příčka přesně uprostřed dělí rovnoměrně i po změně šířky skříně`, () => {
    const s = empty();
    s.add('divider', 918, 1000);
    s.f.run('cabinet.setCorpus', { cabinetId: s.id, width: 2036 });
    expect(s.widths()).toEqual([991, 991]);
  });

  it(`${P} / pevná police ve výšce kliknutí, u kraje se odsune aspoň na 50 mm`, () => {
    const s = empty();
    const [p] = s.add('fixedShelf', 900, 1209);
    expect(s.box(p as string)).toMatchObject({ z: 1200, dz: 18 });
    s.add('fixedShelf', 900, 1220);
    expect(Math.min(...s.heights())).toBe(50);
  });

  it(`${P} / víc naráz: počet desek, stejné světlosti, příčky i police`, () => {
    const s = empty();
    expect(s.add('several', 900, 1000, { count: 2 })).toHaveLength(2);
    expect(s.widths()).toEqual([588, 588, 588]);
    expect(s.add('several', 100, 1000, { count: 3, dir: 'rows' })).toHaveLength(3);
    expect(new Set(s.heights().slice(0, 4)).size).toBe(1);
  });

  it(`${P} / příčka pod polici visí pod nejbližší deskou a přihrádku nedělí`, () => {
    const s = empty();
    s.add('fixedShelf', 900, 1509);
    const [p] = s.add('shortDivider', 700, 1300);
    expect(s.box(p as string)).toMatchObject({ x: 691, z: 1100, dz: 400 });
    expect(laidSpaces(s.c()).spaces).toHaveLength(2);
  });

  it(`${P} / zdvojená příčka: druhá deska vedle první, podruhé už ne`, () => {
    const s = empty();
    s.add('divider', 618, 1000);
    s.add('double', 700, 1000);
    expect(s.c().boards.filter((b) => b.gen?.startsWith('bar:'))).toHaveLength(2);
    expect(s.why('double', 700, 1000)).toContain('už je zdvojená');
  });
});

describe(`${P} – deska k příčce`, () => {
  it(`${P} / deska jen vlevo od příčky, vpravo zůstane volno`, () => {
    const s = empty();
    const [bar] = s.add('divider', 618, 1000);
    const [p] = s.add('boardLeft', 618, 1209, { boardId: bar });
    expect(s.box(p as string)).toMatchObject({ x: 18, dx: 591, z: 1200 });
    expect(laidSpaces(s.c()).spaces).toHaveLength(3);
  });

  it(`${P} / deska na obě strany v jedné výšce, k boku jen dovnitř`, () => {
    const s = empty();
    const [bar] = s.add('divider', 618, 1000);
    const both = s.add('boardBoth', 618, 1209, { boardId: bar });
    expect(both.map((b) => s.box(b).z)).toEqual([1200, 1200]);
    const side = s.c().boards.find((b) => b.gen === 'side-l')?.id;
    expect(s.add('boardBoth', 5, 600, { boardId: side })).toHaveLength(1);
    expect(s.why('boardLeft', 5, 600, { boardId: side })).toContain('Vlevo');
  });

  it(`${P} / deska k ručně přidané krátké příčce je samostatný dílec`, () => {
    const s = empty();
    const [short] = s.add('shortDivider', 700, 1500);
    const [p] = s.add('boardRight', 700, 2000, { boardId: short });
    expect(s.box(p as string)).toMatchObject({ x: 709, dx: 1109 });
    expect(laidSpaces(s.c()).spaces).toHaveLength(1);
  });
});

describe(`${P} – police`, () => {
  it(`${P} / nastavitelná police sedne do výšky kliknutí a ostatní zůstanou stát`, () => {
    const s = empty({ shelves: 1 });
    const old = s.c().boards.find((b) => b.gen === 'shelf:r:0')?.z;
    const [p] = s.add('shelf', 900, 1609);
    expect(s.box(p as string).z).toBe(1600);
    expect(s.c().boards.find((b) => b.gen === 'shelf:r:0')?.z).toBe(old);
    s.f.run('cabinet.equalizeSpaces', { cabinetId: s.id, path: [], shelves: true });
    const zs = s
      .c()
      .boards.filter((b) => b.gen?.startsWith('shelf:'))
      .map((b) => b.z);
    expect(new Set([zs[0]! - 18, zs[1]! - zs[0]! - 18].map(Math.round)).size).toBe(1);
  });

  it(`${P} / příčka přes ručně usazené police: police zůstanou ve výšce v obou dílech`, () => {
    const s = empty();
    s.add('shelf', 900, 1609);
    s.add('divider', 618, 1000);
    const shelves = s.c().boards.filter((b) => b.role === 'shelfAdjustable');
    expect(shelves.map((b) => [b.z, Math.round(b.length)])).toEqual([
      [1600, 591],
      [1600, 1191],
    ]);
  });

  it(`${P} / posazená police: méně polic ji zruší, užší přihrádka zkrátí, výška zůstane`, () => {
    const s = empty();
    s.add('divider', 900, 1000);
    const [p] = s.add('shelf', 400, 709);
    s.f.run('cabinet.setSpaceSize', { cabinetId: s.id, path: [0], size: 500 });
    expect(s.box(p as string)).toMatchObject({ dx: 500, z: 700 });
    s.f.run('cabinet.setSpace', { cabinetId: s.id, path: [0], shelves: 0 });
    expect(s.c().boards.some((b) => b.id === p)).toBe(false);
  });

  it(`${P} / příčka přes posazenou polici: dekor, číslo a kování police zůstanou`, () => {
    const s = empty();
    const [p] = s.add('shelf', 900, 1609);
    const materialId = Object.keys(s.f.model.materials)[0] as string;
    s.f.run('cabinet.setBoard', { cabinetId: s.id, boardId: p as string, materialId });
    s.f.run('cabinet.addFitting', { cabinetId: s.id, kind: 'bracket', host: p as string });
    s.add('divider', 618, 1000);
    const shelves = s.c().boards.filter((b) => b.role === 'shelfAdjustable');
    expect(shelves.map((b) => b.materialId)).toEqual([materialId, materialId]);
    expect(shelves[0]?.id).toBe(p);
    expect(s.c().fittings?.map((f) => f.host)).toEqual([p]);
  });

  it(`${P} / výsuvná police a police v části šířky od bližší strany`, () => {
    const s = empty();
    const [pull] = s.add('pullout', 900, 409);
    expect(s.c().boards.find((b) => b.id === pull)?.gen).toBe('pullout:r:0');
    const [short] = s.add('shortShelf', 1700, 1209);
    expect(s.box(short as string)).toMatchObject({ x: 1418, dx: 400, z: 1200 });
    const q = s.f.editor.query('cabinet.spaces', { cabinetId: s.id });
    expect(q.ok && (q.data as { spaces: { pullOuts: number }[] }).spaces[0]?.pullOuts).toBe(1);
  });

  it(`${P} / do zásuvek police nejde, řekne proč`, () => {
    const s = empty();
    s.f.run('cabinet.setSpace', { cabinetId: s.id, path: [], front: 'drawers' });
    expect(s.why('shelf', 900, 1000)).toContain('zásuvky');
  });
});

describe(`${P} – šatní tyče`, () => {
  it(`${P} / tyč ve výšce kliknutí s mírou ode dna, dvě nad sebou, výsuvná`, () => {
    const s = empty();
    expect(s.add('rail', 900, 1500)).toEqual(['rail:r:t1']);
    expect(cabinetRails(s.c())[0]?.z).toBe(1500);
    s.f.editor.undo();
    s.add('railPair', 900, 1500);
    expect(cabinetRails(s.c()).map((r) => Math.round(r.z))).toEqual([2158, 1118]);
    expect(s.why('railPair', 900, 1500)).toContain('už jsou');
    s.f.editor.undo();
    s.add('railPullout', 900, 1500);
    expect(cabinetRails(s.c())[0]?.kind).toBe('pullout');
  });
});

describe(`${P} – srovnat na stejné`, () => {
  it(`${P} / srovná i přihrádky z postupného dělení`, () => {
    const s = empty();
    s.add('divider', 418, 1000);
    s.add('divider', 1500, 1000);
    s.add('fixedShelf', 1000, 1000);
    s.f.run('cabinet.equalizeSpaces', { cabinetId: s.id, path: [0] });
    expect(new Set(s.widths())).toEqual(new Set([588]));
  });
});
