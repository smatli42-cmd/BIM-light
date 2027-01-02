// Kóty v řezu, které chyběly při kótování skutečného podkroví (přání z praxe 2. 1. 2027; čísla v názvech = body
// akceptačního listu). Domy jsou vymyšlené.
import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../integrity/index.ts';
import type { Id } from '../ids/index.ts';
import { levelTargets, levelZ, type LevelRef } from '../level-dim/index.ts';
import type { Model } from '../model/types.ts';
import { sceneEditor } from '../testing/scene-editor.ts';
import { layerCompositionOf, roofFixture, type RoofFixture } from '../testing/layer-dims-fixture.ts';
import { dimPoints, sectionDimPoints, sideTargets, type DimPoint, type SectionDimRef } from './index.ts';

const N = 'přání z praxe 2027-01-02 / kóty v řezu';

const valueOf = (m: Model, id: Id): number | null => {
  const d = m.sectionDims[id]!;
  const p = sectionDimPoints(m, m.sections[d.sectionId]!, d);
  return p && Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y);
};
const section = (f: RoofFixture, id: Id) => f.model.sections[id]!;
/** Konce jedné hranice vrstev levé roviny střechy: okap a hřeben. */
function ends(f: RoofFixture, sec: Id, boundary = 0): [DimPoint, DimPoint] {
  const own = dimPoints(f.model, section(f, sec)).filter(
    (p) => p.ref.elementId === f.roof && p.line?.boundary === boundary && p.dir!.y > 0,
  );
  return [own.find((p) => p.name.startsWith('spodní'))!, own.find((p) => p.name.startsWith('horní'))!];
}
const bottomMaterial = (f: RoofFixture) => layerCompositionOf(f.model, f.roof).at(-1)!.materialId;
const levels = (m: Model, sec: Id, kind: LevelRef['kind'], id: Id) =>
  levelTargets(m, sec).filter((t) => t.ref.kind === kind && 'elementId' in t.ref && t.ref.elementId === id);

describe(`${N} 2: střecha za řezem`, () => {
  /** Řez napříč před štítem: střechu vidí, neřeže ji. Řez podél okapu vidí okap zepředu. */
  function seen() {
    const f = roofFixture();
    const cut = (start: object, end: object) => f.run('section.create', { start, end, depth: 30000 })[0]!;
    return {
      f,
      side: cut({ x: -1000, y: -2000 }, { x: -1000, y: 10000 }),
      front: cut({ x: -2000, y: -2500 }, { x: 12000, y: -2500 }),
    };
  }

  it(`${N} 2: hřeben, okap a hrana štítu mají výšku a kótu přijme příkaz`, () => {
    const { f, side, front } = seen();
    // Druhý směr pohledu, když řez kouká od domu.
    for (const id of [side, front])
      if (!levels(f.model, id, 'edge', f.roof).length)
        f.run('section.update', { sectionId: id, direction: 'right' });
    const [eave, ridge] = ends(f, f.sec);
    for (const sec of [side, front]) {
      const top = levels(f.model, sec, 'edge', f.roof).find(
        (t) => t.ref.kind === 'edge' && t.ref.edge === 'top',
      )!;
      expect(top.z).toBeCloseTo(ridge.at.y, 0);
      const [dim] = f.run('levelDim.create', { sectionId: sec, ref: top.ref, at: (top.u0 + top.u1) / 2 });
      expect(f.model.levelDims[dim!]).toBeDefined();
      const face = levels(f.model, sec, 'layer', f.roof).filter((t) => t.fresh);
      expect(face.length).toBeGreaterThanOrEqual(2);
      for (const t of face)
        f.run('levelDim.create', { sectionId: sec, ref: t.ref, at: Math.round((t.u0 + t.u1) / 2) });
    }
    // Zepředu je horní líc hrana krytiny na okapu, z boku šikmá hrana štítu.
    const face = (sec: Id, u: number) =>
      levelZ(f.model, { kind: 'layer', elementId: f.roof, boundary: 0 }, { s: section(f, sec), u });
    expect(face(front, 7000)).toBeCloseTo(eave.at.y, 0);
    const line = levels(f.model, side, 'layer', f.roof)[0]!;
    expect(face(side, line.u0 + 1000)! - face(side, line.u0)!).not.toBe(0);
  });

  it(`${N} 5: výška hřebene jde se sklonem a zmizí se střechou, jeden krok Zpět`, () => {
    const { f, front } = seen();
    if (!levels(f.model, front, 'edge', f.roof).length)
      f.run('section.update', { sectionId: front, direction: 'right' });
    const ref = { kind: 'edge' as const, elementId: f.roof, edge: 'top' as const };
    const [dim] = f.run('levelDim.create', { sectionId: front, ref, at: 7000 });
    const was = levelZ(f.model, ref)!;
    f.run('roof.update', { roofIds: [f.roof], slope: 30 });
    expect(levelZ(f.model, ref)!).toBeLessThan(was - 500);
    f.run('selection.delete', { roofIds: [f.roof] });
    expect(f.model.levelDims[dim!]).toBeUndefined();
    f.editor.undo();
    expect(f.model.levelDims[dim!]).toBeDefined();
  });
});

describe(`${N} 3: kaslík na trám`, () => {
  function boxes(key: string) {
    const { editor, run } = sceneEditor(key);
    const byName = (name: string) => Object.values(editor.model.sections).find((s) => s.name.includes(name))!;
    return { editor, run, byName };
  }
  const sides = (m: Model, sec: Id, id: Id) =>
    sideTargets(m, m.sections[sec]!).filter((t) => t.ref.elementId === id);
  interface Row {
    readonly id: Id;
    readonly bottom: number;
    readonly widths: readonly number[];
  }
  const rows = (e: ReturnType<typeof boxes>['editor']) => {
    const q = e.query('beamBox.list', {});
    return (q.ok ? q.data : []) as readonly Row[];
  };

  it(`${N} 3: dno výškovou i délkovou kótou a oba boky, šířka jde se změnou kaslíku`, () => {
    const { editor, run, byName } = boxes('kaslik');
    const s = byName('Řez kaslíky');
    const box = rows(editor).at(-1)!;
    const edge = { kind: 'edge' as const, elementId: box.id, edge: 'bottom' as const };
    expect(levels(editor.model, s.id, 'edge', box.id).map((t) => t.ref)).toEqual([edge]);
    const own = sides(editor.model, s.id, box.id);
    expect(own.map((t) => t.ref.side)).toEqual(['left', 'right']);
    run('levelDim.create', { sectionId: s.id, ref: edge, at: own[0]!.u + 50 });
    const storey = Object.values(editor.model.storeys).sort((a, b) => a.elevation - b.elevation)[0]!;
    const a = { kind: 'storey', storeyId: storey.id };
    const [height] = run('sectionDim.create', { sectionId: s.id, a, b: edge, offset: 3000 });
    const [width] = run('sectionDim.create', {
      sectionId: s.id,
      a: own[0]!.ref,
      b: own[1]!.ref,
      offset: 2500,
    });
    expect(valueOf(editor.model, height!)).toBeCloseTo(box.bottom, 0);
    expect(valueOf(editor.model, width!)).toBeCloseTo(box.widths.at(-1)!, 0);
    run('beamBox.update', { beamBoxIds: [box.id], width: 700 });
    expect(valueOf(editor.model, width!)).toBeCloseTo(700, 0);
    expect(checkIntegrity(editor.model)).toEqual([]);
    run('selection.delete', { beamBoxIds: [box.id] });
    expect([height!, width!].map((id) => editor.model.sectionDims[id])).toEqual([undefined, undefined]);
    expect(
      Object.values(editor.model.levelDims).some((d) => 'elementId' in d.ref && d.ref.elementId === box.id),
    ).toBe(false);
    editor.undo();
    expect(editor.model.sectionDims[width!]).toBeDefined();
  });

  it(`${N} 5: výšková kóta dna kaslíku v půdorysu zmizí s kaslíkem`, () => {
    const { editor, run } = boxes('kaslik');
    const box = rows(editor)[0]!;
    const storeyId = Object.values(editor.model.elements).find((e) => e.category === 'beam')!.storeyId;
    const ref = { kind: 'edge', elementId: box.id, edge: 'bottom' };
    const view = Object.values(editor.model.views).find((v) => v.storeyId === storeyId)!;
    const [dim] = run('planLevelDim.create', { viewId: view.id, storeyId, ref, point: { x: 7000, y: 1150 } });
    expect(editor.model.planLevelDims[dim!]).toBeDefined();
    run('selection.delete', { beamBoxIds: [box.id] });
    expect(editor.model.planLevelDims[dim!]).toBeUndefined();
    expect(checkIntegrity(editor.model)).toEqual([]);
  });

  it(`${N} 3: kaslík dvou šířek má v každém řezu šířku toho místa`, () => {
    const { editor, byName } = boxes('kaslik-sirka');
    const width = (name: string, id: Id) => {
      const [l, r] = sides(editor.model, byName(name).id, id);
      return l && r ? r.u - l.u : null;
    };
    const two = rows(editor).filter((b) => b.widths.length === 2);
    expect(two.length).toBeGreaterThan(0);
    for (const b of two) {
      const [narrow, wide] = [width('užší', b.id)!, width('širší', b.id)!];
      expect(wide - narrow).toBeCloseTo(b.widths[1]! - b.widths[0]!, 0);
      // Kaslík pod stropem má celou šířku; u šikminy dno končí na ní, takže je užší než kaslík.
      if (b.id === two[0]!.id) expect(narrow).toBeCloseTo(b.widths[0]!, 0);
      else expect(narrow).toBeLessThan(b.widths[0]!);
    }
  });

  it(`${N} 3: kaslík bez trámu má dno i boky`, () => {
    const { editor, run, byName } = boxes('kaslik');
    const storeyId = Object.values(editor.model.elements).find((e) => e.category === 'beam')!.storeyId;
    const axis = { start: { x: 5600, y: 5600 }, end: { x: 9400, y: 5600 } };
    const [id] = run('beamBox.create', { storeyId, ...axis, width: 400, depth: 200 });
    const s = byName('Řez kaslíky');
    const [l, r] = sides(editor.model, s.id, id!);
    expect(r!.u - l!.u).toBeCloseTo(400, 0);
    expect(levels(editor.model, s.id, 'edge', id!)).toHaveLength(1);
  });
});

describe(`${N} 4: podél šikminy a po hřebeni`, () => {
  const along = (f: RoofFixture, sec: Id, [a, b]: readonly [DimPoint, DimPoint], offset = 600) =>
    f.run('sectionDim.create', { sectionId: sec, a: a.ref, b: b.ref, offset })[0]!;

  it(`${N} 4: délka střechy po spádu v řezu i v pohledu na štít; čára leží rovnoběžně nad šikminou`, () => {
    const f = roofFixture();
    for (const sec of [f.sec, f.gable]) {
      const pair = ends(f, sec);
      const id = along(f, sec, pair);
      const d = f.model.sectionDims[id]!;
      expect(d.orientation).toBe('aligned');
      const [a, b] = pair.map((p) => p.at);
      const length = Math.hypot(b!.x - a!.x, b!.y - a!.y);
      expect(valueOf(f.model, id)).toBeCloseTo(length, 3);
      const [p] = sectionDimPoints(f.model, section(f, sec), d)!;
      expect(Math.hypot(p.x - a!.x, p.y - a!.y)).toBeCloseTo(600, 3);
      expect(p.y).toBeGreaterThan(a!.y);
    }
  });

  it(`${N} 5: délka po spádu jde se sklonem i přesahem, obrácený a posunutý řez ji nezmění, mazání a Zpět`, () => {
    const f = roofFixture();
    const id = along(f, f.sec, ends(f, f.sec));
    const was = valueOf(f.model, id)!;
    const before = f.model.sectionDims[id];
    f.run('section.update', { sectionId: f.sec, direction: 'right' });
    expect(valueOf(f.model, id)).toBeCloseTo(was, 3);
    f.run('section.update', { sectionId: f.sec, direction: 'left' });
    f.run('section.update', { sectionId: f.sec, start: { x: 5000, y: -3000 } });
    expect(f.model.sectionDims[id]).toEqual(before);
    f.run('roof.update', { roofIds: [f.roof], overhang: 900 });
    const wide = valueOf(f.model, id)!;
    expect(wide).toBeGreaterThan(was + 100);
    f.run('roof.update', { roofIds: [f.roof], slope: 30 });
    expect(valueOf(f.model, id)).toBeCloseTo(
      (wide * Math.cos((40 * Math.PI) / 180)) / Math.cos(Math.PI / 6),
      -2,
    );
    f.run('selection.delete', { roofIds: [f.roof] });
    expect(f.model.sectionDims[id]).toBeUndefined();
    f.editor.undo();
    expect(f.model.sectionDims[id]).toBeDefined();
  });

  it(`${N} 5: kóta podél vrstvy drží svou hranici i po přidání vrstvy`, () => {
    const f = roofFixture();
    const n = Math.max(...dimPoints(f.model, section(f, f.sec)).map((p) => p.line?.boundary ?? 0));
    const id = along(f, f.sec, ends(f, f.sec, n));
    const was = f.model.sectionDims[id]!.a;
    const layer = { ...{ materialId: bottomMaterial(f), function: 'finish' }, thickness: 30 };
    f.run('roofType.addLayer', { typeId: f.roofType, index: n, layer });
    expect(f.model.sectionDims[id]!.a).not.toEqual(was);
    expect(f.model.sectionDims[id]!.a).toEqual(ends(f, f.sec, n + 1)[0].ref);
  });

  it(`${N} 4: řetěz podél šikminy mezi konci různých vrstev leží v jedné přímce`, () => {
    const f = roofFixture();
    const n = Math.max(...dimPoints(f.model, section(f, f.sec)).map((p) => p.line?.boundary ?? 0));
    const [[a, c], [b]] = [ends(f, f.sec), ends(f, f.sec, n)];
    const ids = f.run('sectionDim.create', {
      ...{ sectionId: f.sec, a: c.ref, b: b.ref, chain: [c.ref], offset: 700, orientation: 'aligned' },
    });
    const dir = a.dir!;
    const across = ids.flatMap((id) =>
      sectionDimPoints(f.model, section(f, f.sec), f.model.sectionDims[id]!)!.map(
        (p) => (p.y - c.at.y) * dir.x - (p.x - c.at.x) * dir.y,
      ),
    );
    expect(across).toHaveLength(4);
    for (const d of across) expect(d).toBeCloseTo(700, 3);
  });

  it(`${N} 5: nový roh obrysu přečísluje roviny, kóta po spádu zůstane na své straně střechy`, () => {
    const f = roofFixture();
    const id = along(f, f.sec, ends(f, f.sec));
    const was = valueOf(f.model, id)!;
    const roof = () => {
      const r = f.model.elements[f.roof]!;
      if (r.category !== 'roof') throw new Error('střecha chybí');
      return r;
    };
    const { outline } = roof();
    const vertex = f.model.sectionDims[id]!.a;
    // Obrys začne od jiného rohu, takže každá hrana dostane jiné číslo.
    const turned = [...outline.slice(1), outline[0]!];
    const edges = [...roof().edges.slice(1), roof().edges[0]!];
    f.run('roof.setOutline', { roofId: f.roof, outline: turned, edges });
    expect(f.model.sectionDims[id]!.a).not.toEqual(vertex);
    expect(valueOf(f.model, id)).toBeCloseTo(was, 3);
  });

  it(`${N} 4: délka šikmého trámu (krokve) mezi jeho konci`, () => {
    const f = roofFixture();
    const typeId = Object.keys(f.model.beamTypes)[0];
    const [beam] = f.run('beam.create', {
      ...{ storeyId: f.storeyId, role: 'beam', typeId },
      ...{ start: { x: 5600, y: 200, z: 3000 }, end: { x: 5600, y: 3200, z: 7000 } },
    });
    f.run('section.update', { sectionId: f.sec, depth: 5000 });
    const own = () => dimPoints(f.model, section(f, f.sec)).filter((p) => p.ref.elementId === beam);
    if (!own().length) f.run('section.update', { sectionId: f.sec, direction: 'right' });
    expect(own()).toHaveLength(4);
    const id = along(f, f.sec, [own()[2]!, own()[3]!]);
    expect(valueOf(f.model, id)).toBeCloseTo(5000, 0);
  });

  it(`${N} 4: délka hřebene v pohledu na okap`, () => {
    const f = roofFixture();
    const view = Object.values(f.model.sections).find((s) => s.kind === 'elevation' && /Jižní/.test(s.name))!;
    const pair = dimPoints(f.model, view).filter((p) => p.name === 'konec hřebene');
    expect(pair).toHaveLength(2);
    const [id] = f.run('sectionDim.create', {
      sectionId: view.id,
      a: pair[0]!.ref,
      b: pair[1]!.ref,
      offset: 9000,
    });
    expect(f.model.sectionDims[id!]!.orientation).toBe('horizontal');
    const xs = f.model.elements[f.roof]!.category === 'roof' ? 10000 : 0;
    expect(valueOf(f.model, id!)).toBeGreaterThanOrEqual(xs);
    const top = levelZ(f.model, { kind: 'edge', elementId: f.roof, edge: 'top' })!;
    expect(pair[0]!.at.y).toBeCloseTo(top, 0);
  });

  it(`${N} 4: konec šikminy jde kótovat i svisle od podlahy; podél šikminy jen mezi konci téhož směru`, () => {
    const f = roofFixture();
    const [eave] = ends(f, f.sec);
    const a: SectionDimRef = { kind: 'storey', storeyId: f.storeyId };
    const [id] = f.run('sectionDim.create', { sectionId: f.sec, a, b: eave.ref, offset: 0 });
    expect(f.model.sectionDims[id!]!.orientation).toBe('vertical');
    const other = dimPoints(f.model, section(f, f.sec)).find((p) => p.dir && p.dir.y < 0)!;
    const r = f.editor.execute('sectionDim.create', {
      ...{ sectionId: f.sec, a: eave.ref, b: other.ref, offset: 300, orientation: 'aligned' },
    });
    expect(r.ok).toBe(false);
  });

  it(`pravidla-interakce / kóty 3: kóta podél šikminy se zarovná na rovnoběžnou (alignWith)`, () => {
    const f = roofFixture();
    const id = along(f, f.sec, ends(f, f.sec), 800);
    const n = Math.max(...dimPoints(f.model, section(f, f.sec)).map((p) => p.line?.boundary ?? 0));
    const [a, b] = ends(f, f.sec, n);
    const [low] = f.run('sectionDim.create', { sectionId: f.sec, a: a.ref, b: b.ref, alignWith: id });
    const line = (x: Id) => sectionDimPoints(f.model, section(f, f.sec), f.model.sectionDims[x]!)!;
    const [p, q] = [line(id), line(low!)];
    const t = { x: p[1].x - p[0].x, y: p[1].y - p[0].y };
    expect(Math.abs((q[0].x - p[0].x) * t.y - (q[0].y - p[0].y) * t.x) / Math.hypot(t.x, t.y)).toBeLessThan(
      0.01,
    );
  });
});
