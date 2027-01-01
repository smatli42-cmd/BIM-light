// Kóty v řezu na hranice vrstev a na líce šikmé střechy (přání z fronty 1. 1. 2027; formát 211).
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { drawSection } from '../section/draw.ts';
import { layerCompositionOf, roofFixture, type RoofFixture } from '../testing/layer-dims-fixture.ts';
import { layerDimTargets, layerLines, lineRun, type SectionDimRef } from './index.ts';

const T = 'koty v řezu 2027-01-01';

interface Row {
  id: Id;
  value: number;
  orientation: string;
}
const rows = (f: RoofFixture, sec = f.sec) =>
  (f.editor.query('sectionDim.list', { sectionId: sec }) as unknown as { data: Row[] }).data;
const values = (f: RoofFixture, sec = f.sec) => rows(f, sec).map((r) => Math.round(r.value * 10) / 10);

const layer = (elementId: Id, boundary: number, spot?: { x: number; y: number }): SectionDimRef => ({
  ...{ kind: 'layer', elementId, boundary },
  ...(spot && { spot }),
});

/** Čára hranice střechy vlevo od hřebene. */
const left = (f: RoofFixture, boundary: number, sec = f.sec) =>
  layerLines(f.model, f.model.sections[sec]!)
    .filter((l) => l.elementId === f.roof && l.boundary === boundary)
    .sort((a, b) => a.a.x - b.a.x)[0]!;
const on = (f: RoofFixture, boundary: number, u: number, sec = f.sec) => {
  const l = left(f, boundary, sec);
  return layer(f.roof, boundary, { x: u, y: l.a.y + ((u - l.a.x) * (l.b.y - l.a.y)) / (l.b.x - l.a.x) });
};

const dim = (f: RoofFixture, refs: readonly SectionDimRef[], more: object = {}) => {
  const [a, b, ...chain] = refs;
  const place = 'alignWith' in more ? {} : { offset: 2500 };
  return f.editor.execute('sectionDim.create', { sectionId: f.sec, a, b, chain, ...place, ...more });
};

describe(T, () => {
  it(`${T} / 1: hranice vrstev stěny – kóta od líce ukáže tloušťky vrstev a po změně tloušťky se přepočítá`, () => {
    const f = roofFixture();
    const t = layerCompositionOf(f.model, f.wallId);
    const inner = Array.from({ length: t.length - 1 }, (_, i) => layer(f.wallId, i + 1));
    expect(dim(f, inner).ok).toBe(true);
    expect(rows(f).every((r) => r.orientation === 'horizontal')).toBe(true);
    expect(values(f)).toEqual(t.slice(1, -1).map((l) => l.thickness));
    const i = t.length - 2;
    f.run('wallType.updateLayer', { typeId: f.wallType, layerIndex: i, thickness: 200 });
    expect(values(f).at(-1)).toBe(200);
  });

  it(`${T} / 2: hranice vrstev desky – svislý řetěz od horního ke spodnímu líci dá tloušťky vrstev`, () => {
    const f = roofFixture();
    const t = [...layerCompositionOf(f.model, f.slab)].reverse();
    const edge = (side: 'top' | 'bottom'): SectionDimRef => ({ kind: 'edge', elementId: f.slab, edge: side });
    const inner = t.slice(1).map((_, i) => layer(f.slab, i + 1));
    expect(dim(f, [edge('top'), ...inner, edge('bottom')]).ok).toBe(true);
    expect(values(f)).toEqual(t.map((l) => l.thickness));
  });

  it(`${T} / 3: rovnoběžné líce šikmé střechy – kolmo na šikminu je tloušťka skladby, i po změně sklonu`, () => {
    const f = roofFixture();
    const t = [...layerCompositionOf(f.model, f.roof)].reverse();
    const refs = Array.from({ length: t.length + 1 }, (_, k) => on(f, k, 2500));
    expect(dim(f, refs).ok).toBe(true);
    expect(rows(f).every((r) => r.orientation === 'aligned')).toBe(true);
    const thick = t.map((l) => l.thickness);
    expect(values(f)).toEqual(thick);
    f.run('roof.update', { roofIds: [f.roof], slope: 30 });
    expect(values(f)).toEqual(thick);
  });

  it(`${T} / 4: tatáž střecha svisle a vodorovně – tloušťka dělená kosinem a sinem sklonu`, () => {
    const f = roofFixture();
    const n = layerCompositionOf(f.model, f.roof).length;
    const sum = layerCompositionOf(f.model, f.roof).reduce((s, l) => s + l.thickness, 0);
    const refs = [on(f, 0, 2500), layer(f.roof, n)];
    expect(dim(f, refs, { orientation: 'vertical' }).ok).toBe(true);
    expect(dim(f, refs, { orientation: 'horizontal' }).ok).toBe(true);
    const a = (40 * Math.PI) / 180;
    const [v, h] = values(f);
    expect(v).toBeCloseTo(sum / Math.cos(a), 0);
    expect(h).toBeCloseTo(sum / Math.sin(a), 0);
  });

  it(`${T} / 5: podlaha a spodní líc střechy – svisle v kliknutém místě, po změně sklonu se přepočítá`, () => {
    const f = roofFixture();
    const n = layerCompositionOf(f.model, f.roof).length;
    const floor: SectionDimRef = { kind: 'storey', storeyId: f.storeyId };
    const ref = on(f, n, 3500);
    expect(dim(f, [floor, ref]).ok).toBe(true);
    const was = values(f)[0]!;
    expect(was).toBeCloseTo(ref.kind === 'layer' ? ref.spot!.y : 0, 0);
    f.run('roof.update', { roofIds: [f.roof], slope: 30 });
    expect(values(f)[0]!).toBeLessThan(was - 100);
    expect(values(f)[0]!).toBeCloseTo((on(f, n, 3500) as { spot: { y: number } }).spot.y, 0);
  });

  it(`${T} / 6: nová vrstva hranici posune v pořadí, kóta drží; Zpět ji vrátí`, () => {
    const f = roofFixture();
    const t = layerCompositionOf(f.model, f.roof);
    // Hranice mezi první a druhou vrstvou shora; přidaná vrstva dole ji v pořadí shora neposune, líc ano.
    dim(f, [on(f, 1, 2500), on(f, t.length, 2500)]);
    const was = values(f)[0]!;
    const last = t.at(-1)!;
    const add = { ...{ materialId: last.materialId, function: last.function }, thickness: 20 };
    f.run('roofType.addLayer', { typeId: f.roofType, index: t.length, layer: add });
    expect(values(f)[0]!).toBeCloseTo(was, 1);
    expect(Object.values(f.model.sectionDims)[0]).toMatchObject({
      a: { boundary: 2 },
      b: { boundary: t.length + 1 },
    });
    f.editor.undo();
    expect(Object.values(f.model.sectionDims)[0]).toMatchObject({ a: { boundary: 1 } });
  });

  it(`${T} / 6: zrušená vrstva smaže kótu, která k její hranici vedla, a řekne to`, () => {
    const f = roofFixture();
    dim(f, [layer(f.wallId, 1), layer(f.wallId, 2)]);
    const r = f.editor.execute('wallType.removeLayer', { typeId: f.wallType, layerIndex: 1 });
    expect(f.model.sectionDims).toEqual({});
    expect(JSON.stringify(r)).toMatch(/Kóta v řezu zanikla s vrstvou/);
  });

  it(`${T} / 3: posun začátku řezu nechá kóty na střeše na místě stavby i s hodnotou`, () => {
    const f = roofFixture();
    const n = layerCompositionOf(f.model, f.roof).length;
    dim(f, [on(f, 0, 2500), on(f, n, 2500)]);
    dim(f, [{ kind: 'storey', storeyId: f.storeyId }, on(f, n, 3500)]);
    dim(f, [on(f, 0, 2500), on(f, n, 2500)], { orientation: 'horizontal', offset: 3000 });
    const was = values(f);
    const before = Object.values(f.model.sectionDims).map((d) => d.offset);
    f.run('section.update', { sectionId: f.sec, start: { x: 5000, y: -3000 } });
    expect(values(f)).toEqual(was);
    const moved = Object.values(f.model.sectionDims).map((d, i) => Math.round(d.offset - before[i]!));
    expect(moved).toEqual([1000, 1000, 0]);
  });

  it(`${T} / 3: kolmá kóta se kreslí natočená podle šikminy, číslo čitelné zprava a zdola`, () => {
    const f = roofFixture();
    const n = layerCompositionOf(f.model, f.roof).length;
    const r = dim(f, [on(f, 0, 2500), on(f, n, 2500)]);
    const id = r.ok ? r.created[0] : '';
    const text = drawSection(f.model, f.sec).primitives.find(
      (p) => p.kind === 'text' && p.source.dimensionId === id,
    );
    // Levá rovina stoupá 40° doprava, kótovací čára k ní kolmo = −50°.
    expect(text?.kind === 'text' && Math.round(((text.angle ?? 0) * 180) / Math.PI)).toBe(-50);
  });

  it(`${T} / 7: různé směry příkaz odmítne česky a nic nevytvoří`, () => {
    const f = roofFixture();
    const floor: SectionDimRef = { kind: 'storey', storeyId: f.storeyId };
    const bad = [
      dim(f, [layer(f.wallId, 1), floor]),
      dim(f, [layer(f.wallId, 1), layer(f.slab, 1)]),
      dim(f, [on(f, 0, 2500), floor], { orientation: 'aligned' }),
      dim(f, [floor, layer(f.roof, 0)]),
      dim(f, [layer(f.wallId, 99), layer(f.wallId, 1)]),
    ];
    for (const r of bad) {
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.message).toMatch(/jedním směrem|místo `spot`|v řezu není/);
    }
    expect(f.model.sectionDims).toEqual({});
  });

  it(`${T} / 8: pohled na štít nabízí líce střechy viděné z boku; co dotaz nabídne, příkaz přijme`, () => {
    const f = roofFixture();
    for (const s of [f.sec, f.gable]) {
      const targets = layerDimTargets(f.model, f.model.sections[s]!);
      const roof = targets.filter((t) => t.ref.elementId === f.roof);
      expect(roof.length).toBeGreaterThanOrEqual(4);
      for (const run of ['sloped', 'vertical', 'horizontal'] as const) {
        const [a, b] = targets.filter((t) => lineRun(t.line) === run).map((t) => t.ref);
        if (a && b) expect(dim(f, [a, b], { sectionId: s }), run).toMatchObject({ ok: true });
      }
    }
  });

  it(`${T} / 8: odkazy rovnou z dotazu sectionDim.layers dají tloušťku ve všech směrech`, () => {
    const f = roofFixture();
    const n = layerCompositionOf(f.model, f.roof).length;
    const sum = layerCompositionOf(f.model, f.roof).reduce((s, l) => s + l.thickness, 0);
    const own = layerDimTargets(f.model, f.model.sections[f.sec]!).filter(
      (t) => t.ref.elementId === f.roof && t.line.a.y < t.line.b.y,
    );
    const face = (k: number) => own.find((t) => t.ref.boundary === k)!.ref;
    for (const orientation of ['aligned', 'vertical', 'horizontal'])
      expect(dim(f, [face(0), face(n)], { orientation }).ok).toBe(true);
    const a = (40 * Math.PI) / 180;
    const want = [sum, sum / Math.cos(a), sum / Math.sin(a)];
    values(f).forEach((v, i) => expect(v).toBeCloseTo(want[i]!, 0));
  });

  it(`formát od vydání 1 / kóta v řezu na líc desky jako hranici vrstev (formát 210) se kreslí dál`, () => {
    const f = roofFixture();
    const t = layerCompositionOf(f.model, f.slab);
    expect(dim(f, [layer(f.slab, 0), layer(f.slab, t.length)]).ok).toBe(true);
    expect(values(f)).toEqual([t.reduce((s, l) => s + l.thickness, 0)]);
  });

  it(`${T} / 2: táž hranice přerušené desky podruhé kótu 0 nevytvoří`, () => {
    const f = roofFixture();
    expect(dim(f, [layer(f.slab, 1), layer(f.slab, 1)])).toMatchObject({ ok: false });
  });

  it(`základ 28 / kóta na vrstvu: smazání stěny ji smaže, rozdělení stěny ji nechá`, () => {
    const f = roofFixture();
    dim(f, [layer(f.wallId, 1), layer(f.wallId, 2)]);
    const was = values(f);
    f.run('wall.split', { wallId: f.wallId, point: { x: 3000, y: 0 } });
    expect(values(f)).toEqual(was);
    const d = Object.values(f.model.sectionDims)[0]!;
    f.run('selection.delete', { wallIds: [d.a.kind === 'layer' ? d.a.elementId : ''] });
    expect(f.model.sectionDims).toEqual({});
  });

  it(`${T}: řádek kolmých kót leží v jedné přímce a zarovná se na kótu přes alignWith`, () => {
    const f = roofFixture();
    const r = dim(f, [on(f, 0, 2500), on(f, 1, 2500)]);
    const alignWith = r.ok ? r.created[0] : '';
    const n = layerCompositionOf(f.model, f.roof).length;
    expect(dim(f, [on(f, 2, 2500), on(f, n, 2500)], { alignWith }).ok).toBe(true);
    const [a, b] = Object.values(f.model.sectionDims);
    expect(b!.offset).toBeCloseTo(a!.offset, 3);
  });
});
