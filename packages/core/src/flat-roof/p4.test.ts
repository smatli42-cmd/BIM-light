import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { checkIntegrity } from '../integrity/index.ts';
import { getSlab } from '../slab/queries.ts';
import { slabLevels } from '../slab/geometry.ts';
import { fixture, type Fixture } from '../testing/fixture.ts';
import { layerBoundsAt, slabTopAt } from './slab.ts';

const N = 'STAV-plocha-strecha P4';

const q = <T = Record<string, unknown>>(f: Fixture, name: string, params: unknown = {}): T => {
  const r = f.editor.query(name, params);
  if (!r.ok) throw new Error(r.error.message);
  return r.data as T;
};

/** Deska 12 × 8 m ze vzoru, horní líc v nejnižším místě +3 000, vpusť uprostřed, spád 2 %. */
function roofFrom(f: Fixture, key: string, drain = true): string {
  const [typeId] = f.run('slabType.load', { key });
  const [id] = f.run('slab.create', {
    storeyId: f.storeyId,
    typeId,
    rect: { a: vec(0, 0), b: vec(12000, 8000) },
    topOffset: 3000,
  });
  if (drain) f.run('drain.place', { slabId: id, points: [vec(6000, 4000)] });
  return id!;
}

const layersOf = (f: Fixture, slabId: string) => {
  const s = getSlab(f.model, slabId);
  const t = f.model.slabTypes[s.typeId]!;
  return f.model.compositions[t.compositionId ?? '']!.layers;
};
const mat = (f: Fixture, id: string) => f.model.materials[id]?.name;

describe(`${N}: vzory skladeb ploché střechy`, () => {
  it(`${N} 1: knihovna má šest vzorů, obrácená střecha – spádový beton pod hydroizolací, XPS nad ní`, () => {
    const f = fixture();
    const lib = q<{ key: string; inProject: boolean }[]>(f, 'slabType.library');
    expect(lib.map((t) => t.key)).toEqual([
      'flat-warm-tapered',
      'flat-ventilated',
      'flat-inverted',
      'flat-green-extensive',
      'flat-green-intensive',
      'flat-terrace-pedestals',
    ]);
    const [typeId] = f.run('slabType.load', { key: 'flat-inverted' });
    const t = f.model.slabTypes[typeId!]!;
    expect(t.slabFunction).toBe('roof');
    expect(t.source?.itemId).toBe('flat-inverted');
    const layers = f.model.compositions[t.compositionId ?? '']!.layers;
    const slope = layers.findIndex((l) => l.variable === 'slope');
    expect(mat(f, layers[slope]!.materialId)).toMatch(/beton/i);
    expect(mat(f, layers[slope + 1]!.materialId)).toMatch(/hydroizol|asfalt/i);
    expect(layers.slice(slope + 2).some((l) => /XPS/.test(mat(f, l.materialId) ?? ''))).toBe(true);
    expect(q<{ inProject: boolean }[]>(f, 'slabType.library')[2]!.inProject).toBe(true);
    const again = f.editor.execute('slabType.load', { key: 'flat-inverted' });
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.error.message).toMatch(/už v projektu je/);
  });

  it(`${N} 1: všechny vzory se načtou, materiály doplní z knihovny, model je celistvý`, () => {
    const f = fixture();
    for (const t of q<{ key: string }[]>(f, 'slabType.library')) f.run('slabType.load', { key: t.key });
    for (const name of ['Substrát vegetační', 'Kačírek 16/32', 'Terče rektifikační (vzduchová vrstva)'])
      expect(Object.values(f.model.materials).some((m) => m.name === name)).toBe(true);
    expect(checkIntegrity(f.model).filter((i) => i.severity === 'error')).toEqual([]);
  });
});

describe(`${N}: vyrovnávací vrstva (terče)`, () => {
  it(`${N} 2: terasa 2 % k vpusti – terče u vpusti 150, v rohu 30, dlažba vodorovná`, () => {
    const f = fixture();
    const id = roofFrom(f, 'flat-terrace-pedestals');
    const s = getSlab(f.model, id);
    const top = slabLevels(f.model, s).top;
    expect(slabTopAt(f.model, s, vec(6000, 4000))).toBeCloseTo(top);
    expect(slabTopAt(f.model, s, vec(0, 0))).toBeCloseTo(top);
    // Vrstvy: ŽB, spádový beton, hydroizolace, XPS, terče, dlažba – meze odspodu.
    const low = layerBoundsAt(f.model, s, vec(6000, 4000));
    const corner = layerBoundsAt(f.model, s, vec(0, 0));
    expect(low[5]! - low[4]!).toBeCloseTo(150);
    expect(corner[5]! - corner[4]!).toBeCloseTo(30);
    expect(corner[2]! - low[2]!).toBeCloseTo(120);
    expect(corner[0]).toBeCloseTo(low[0]!);
    const r = q<{ highest: number; lowest: number; level: { minThickness: number; maxThickness: number } }>(
      f,
      'slab.drainage',
      { slabId: id },
    );
    expect(r.highest).toBeCloseTo(r.lowest);
    expect(r.level.maxThickness).toBe(150);
    expect(r.level.minThickness).toBe(30);
  });

  it(`${N} 3: vyrovnávací na jiné vrstvě sejme předchozí; pod spádovou nepůsobí – levelProblem`, () => {
    const f = fixture();
    const id = roofFrom(f, 'flat-terrace-pedestals');
    const typeId = getSlab(f.model, id).typeId;
    f.run('slabType.updateLayer', { typeId, layerIndex: 0, variable: 'level' });
    const layers = layersOf(f, id);
    expect(layers.map((l) => l.variable ?? null)).toEqual(['level', 'slope', null, null, null, null]);
    const r = q<{ level: unknown; levelProblem: string | null }>(f, 'slab.drainage', { slabId: id });
    expect(r.level).toBeNull();
    expect(r.levelProblem).toMatch(/pod spádovou/);
    f.run('slabType.updateLayer', { typeId, layerIndex: 0, variable: 'slope' });
    expect(layersOf(f, id).map((l) => l.variable ?? null)).toEqual(['slope', null, null, null, null, null]);
  });

  it(`${N} 5: terče 100 a přírůstek 120 → levelShort „chybí 20 mm“, povrch v rohu vystoupí o 20`, () => {
    const f = fixture();
    const id = roofFrom(f, 'flat-terrace-pedestals');
    const typeId = getSlab(f.model, id).typeId;
    f.run('slabType.updateLayer', { typeId, layerIndex: 4, thickness: 100 });
    const s = getSlab(f.model, id);
    const top = slabLevels(f.model, s).top;
    expect(slabTopAt(f.model, s, vec(0, 0))).toBeCloseTo(top + 20);
    const issues = q<{ kind: string; message: string }[]>(f, 'roof.drainageCheck', { slabId: id });
    const short = issues.find((i) => i.kind === 'levelShort');
    expect(short?.message).toBe('Vyrovnávací vrstva nestačí – v nejvyšším místě chybí 20 mm');
  });
});

describe('základy 8: souhrn spádu počítá jen skutečnou desku', () => {
  it('základy 8: objem spádové a vyrovnávací vrstvy a plocha vegetace jsou bez otvoru v desce', () => {
    const f = fixture();
    const id = roofFrom(f, 'flat-terrace-pedestals', false);
    f.run('slab.setDrainage', { slabIds: [id], mode: 'plane', direction: 0, slope: 2 });
    f.run('slab.setEdgeStrip', { slabId: id, width: 500 });
    type Report = { volume: number; minThickness: number; level: { volume: number }; edgeStrip: { strip: number; inner: number } }; // prettier-ignore
    const report = () => q<Report>(f, 'slab.drainage', { slabId: id });
    const full = report();
    f.run('slabOpening.create', { storeyId: f.storeyId, rect: { a: vec(8000, 3000), b: vec(10000, 4000) } });
    const cut = report();
    // Uprostřed otvoru 2 × 1 m je přírůstek spádu 2 % ze 3 m = 60 mm; terče tam mají 150 − 60 mm.
    expect(full.volume - cut.volume).toBeCloseTo(2 * (full.minThickness / 1000 + 0.06), 3);
    expect(full.level.volume - cut.level.volume).toBeCloseTo(2 * 0.09, 3);
    expect(full.edgeStrip.inner - cut.edgeStrip.inner).toBeCloseTo(2, 3);
    expect(cut.edgeStrip.strip).toBeCloseTo(full.edgeStrip.strip, 3);
  });
});

describe(`${N}: kačírkový pás`, () => {
  it(`${N} 7: pás 500 mm po obvodu, plochy pásu a vegetace; 0 zruší, Zpět vrátí`, () => {
    const f = fixture();
    const id = roofFrom(f, 'flat-green-extensive');
    f.run('slab.setEdgeStrip', { slabId: id, width: 500 });
    const s = getSlab(f.model, id);
    expect(s.edgeStrip?.width).toBe(500);
    expect(mat(f, s.edgeStrip!.materialId)).toBe('Kačírek 16/32');
    const r = q<{ edgeStrip: { strip: number; inner: number } }>(f, 'slab.drainage', { slabId: id });
    expect(r.edgeStrip.inner).toBeCloseTo(11 * 7, 2);
    expect(r.edgeStrip.strip).toBeCloseTo(96 - 77, 2);
    f.run('slab.setEdgeStrip', { slabId: id, width: 0 });
    expect(getSlab(f.model, id).edgeStrip).toBeUndefined();
    f.editor.undo();
    expect(getSlab(f.model, id).edgeStrip?.width).toBe(500);
    expect(checkIntegrity(f.model).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it(`${N} 7: tvar L – pás podél celého obrysu`, () => {
    const f = fixture();
    const [typeId] = f.run('slabType.load', { key: 'flat-green-extensive' });
    const L = [vec(0, 0), vec(10000, 0), vec(10000, 4000), vec(4000, 4000), vec(4000, 8000), vec(0, 8000)];
    const [id] = f.run('slab.create', { storeyId: f.storeyId, typeId, outline: L, topOffset: 3000 });
    f.run('slab.setEdgeStrip', { slabId: id, width: 500 });
    const r = q<{ edgeStrip: { strip: number; inner: number } }>(f, 'slab.drainage', { slabId: id });
    // Vnitřek: L odsazené o 500 = 9 × 3 + 3 × 4 = 39 m²; celé L = 56 m².
    expect(r.edgeStrip.inner).toBeCloseTo(39, 2);
    expect(r.edgeStrip.strip).toBeCloseTo(17, 2);
  });

  it(`${N} 7: pás širší než půl desky (nebo úzké části L) – celá deska je pás, žádná falešná vegetace`, () => {
    const f = fixture();
    const id = roofFrom(f, 'flat-green-extensive');
    f.run('slab.setEdgeStrip', { slabId: id, width: 5000 });
    const r = q<{ edgeStrip: { strip: number; inner: number } }>(f, 'slab.drainage', { slabId: id });
    expect(r.edgeStrip.inner).toBe(0);
    expect(r.edgeStrip.strip).toBeCloseTo(96, 2);
    const [typeId] = f.run('slabType.load', { key: 'flat-green-intensive' });
    const L = [vec(0, 0), vec(10000, 0), vec(10000, 4000), vec(4000, 4000), vec(4000, 8000), vec(0, 8000)];
    const [l] = f.run('slab.create', { storeyId: f.storeyId, typeId, outline: L, topOffset: 3000 });
    f.run('slab.setEdgeStrip', { slabId: l, width: 2500 });
    const rl = q<{ edgeStrip: { strip: number; inner: number } }>(f, 'slab.drainage', { slabId: l });
    expect(rl.edgeStrip.inner).toBe(0);
    expect(rl.edgeStrip.strip).toBeCloseTo(56, 2);
  });
});

describe(`${N}: vyrovnávací vrstva jen u desky`, () => {
  it(`${N} 3: wallType.updateLayer s variable level skončí chybou, typ stěny se nezmění`, () => {
    const f = fixture();
    const typeId = Object.keys(f.model.wallTypes)[0]!;
    const before = f.model.wallTypes[typeId];
    const r = f.editor.execute('wallType.updateLayer', {
      typeId,
      bandIndex: 0,
      layerIndex: 0,
      variable: 'level',
    });
    expect(r.ok).toBe(false);
    expect(JSON.stringify(r)).toContain('jen ve skladbě desky');
    expect(f.model.wallTypes[typeId]).toBe(before);
  });
});
