import { describe, expect, it } from 'vitest';
import { allBeams } from '../beam/queries.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { drawSection } from '../section/draw.ts';
import { fixture } from '../testing/fixture.ts';
import { allRoofs } from '../roof/queries.ts';
import { vec } from '../geometry/index.ts';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { drawView, isSelectable } from './draw-view.ts';
import { tempHide, tempShows } from './temporary.ts';

const ids = (prims: readonly { source: { elementId?: string } }[]) =>
  new Set(prims.map((p) => p.source.elementId).filter((x): x is string => !!x));

function krov() {
  const s = findSample('krov');
  if (!s) throw new Error('Chybí ukázka krov');
  const newId = sequentialIds(7);
  return new Editor(buildSample(s, newId), { registry: createCoreRegistry(), newId });
}

describe('úkol skrytí ve 3D (Revit HH / HI / HR): dočasné skrytí a izolace v okně', () => {
  it('Revit HH: skrytá stěna zmizí z půdorysu i s otvorem, nejde vybrat; HR vrátí vše', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0));
    const b = f.line(vec(5000, 0), vec(5000, 4000));
    const [o] = f.run('opening.create', { wallId: a, offset: 1000, width: 900, height: 2100, sill: 0 });
    f.run('view.hideTemporary', { viewId: f.viewId, elementIds: [a] });
    const shown = ids(drawView(f.model, f.viewId).primitives);
    expect(shown.has(a)).toBe(false);
    expect(shown.has(o!)).toBe(false);
    expect(shown.has(b)).toBe(true);
    expect(isSelectable(f.model, f.model.views[f.viewId]!, a)).toBe(false);
    f.run('view.resetTemporary', { viewId: f.viewId });
    expect(ids(drawView(f.model, f.viewId).primitives).has(a)).toBe(true);
  });

  it('Revit HI: izolace ukáže jen vybrané (s jejich otvory); HH v izolaci prvek z izolace odebere', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0));
    const b = f.line(vec(5000, 0), vec(5000, 4000));
    const [o] = f.run('opening.create', { wallId: a, offset: 1000, width: 900, height: 2100, sill: 0 });
    f.run('view.isolateTemporary', { viewId: f.viewId, elementIds: [a, b] });
    expect(tempShows(f.model, f.model.views[f.viewId]!.temporary, o!)).toBe(true);
    f.run('view.hideTemporary', { viewId: f.viewId, elementIds: [b] });
    expect(f.model.views[f.viewId]!.temporary).toEqual({ mode: 'isolate', elementIds: [a] });
    expect(ids(drawView(f.model, f.viewId).primitives).has(b)).toBe(false);
  });

  it('základ 6: dočasný stav jde přes Undo; neznámé id a neznámý pohled příkaz odmítne', () => {
    const f = fixture();
    const a = f.line(vec(0, 0), vec(5000, 0));
    f.run('view.hideTemporary', { viewId: f.viewId, elementIds: [a] });
    f.editor.undo();
    expect(f.model.views[f.viewId]!.temporary ?? null).toBeNull();
    expect(f.editor.execute('view.hideTemporary', { viewId: f.viewId, elementIds: ['x'] }).ok).toBe(false);
    expect(f.editor.execute('view.resetTemporary', { viewId: 'nic' }).ok).toBe(false);
  });

  it('skrytí opakovaně přidává; poslední odebraný z izolace = vše vidět', () => {
    expect(tempHide({ mode: 'hide', elementIds: ['a'] }, ['b', 'a'])).toEqual({
      mode: 'hide',
      elementIds: ['a', 'b'],
    });
    expect(tempHide({ mode: 'isolate', elementIds: ['a'] }, ['a'])).toBeNull();
  });

  it('úkol bod 3: skrytá střecha v řezu nemění ořez stěn pod ní; trámy krovu zůstanou', () => {
    const e = krov();
    const sec = Object.values(e.model.sections).find((x) => x.kind === 'section')!;
    const roofId = allRoofs(e.model)[0]!.id;
    // Tvar řezu stěny = šrafy (obrysová čára na styku se střechou se kreslí jen, když je střecha vidět).
    const wallsOf = (prims: ReturnType<typeof drawSection>['primitives']) =>
      JSON.stringify(
        prims.filter(
          (p) =>
            p.kind === 'hatch' &&
            !!p.source.elementId &&
            e.model.elements[p.source.elementId]?.category === 'wall',
        ),
      );
    const before = drawSection(e.model, sec.id).primitives;
    expect(e.execute('view.hideTemporary', { viewId: sec.id, elementIds: [roofId] }).ok).toBe(true);
    const after = drawSection(e.model, sec.id).primitives;
    expect(ids(after).has(roofId)).toBe(false);
    expect(wallsOf(after)).toBe(wallsOf(before));
    expect(allBeams(e.model).some((b) => ids(after).has(b.id))).toBe(true);
  });

  it('3D pohled: izolace vazby (trámy) i skrytí střechy jdou na 3D pohled; dotaz view.temporary', () => {
    const e = krov();
    const v3 = Object.keys(e.model.views3d)[0]!;
    const beams = allBeams(e.model)
      .slice(0, 3)
      .map((b) => b.id);
    expect(e.execute('view.isolateTemporary', { viewId: v3, elementIds: beams }).ok).toBe(true);
    expect(e.model.views3d[v3]!.temporary).toEqual({ mode: 'isolate', elementIds: beams });
    e.execute('view.hideTemporary', { viewId: v3, elementIds: [beams[0]!] });
    const r = e.query('view.temporary', { viewId: v3 });
    expect(r.ok && r.data).toMatchObject({
      mode: 'isolate',
      elements: [{ category: 'beam' }, { category: 'beam' }],
    });
  });
});
