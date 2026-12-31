// Trám z jiného materiálu než dřeva v řezu (nález ze skutečného projektu 2026-12-31): betonový věnec na příčce
// se kreslil bíle s křížem. Šrafa a výplň podle materiálu, kříž (ČSN 01 3420) jen u dřeva.
import { describe, expect, it } from 'vitest';
import type { Primitive } from '../drawing/primitives.ts';
import { drawSection } from '../section/draw.ts';
import { beamProject } from '../testing/beam-fixture.ts';
import { drawView } from '../view/draw-view.ts';

const R = 'STAV-krov / materiál trámu v řezu';
type Fixture = ReturnType<typeof beamProject>;
type Detail = 'coarse' | 'medium' | 'fine';

const materialOf = (f: Fixture, category: string, name: RegExp) => {
  const m = Object.values(f.ed.model.materials).find((x) => x.category === category && name.test(x.name));
  if (!m) throw new Error(`V projektu chybí materiál ${category} ${String(name)}`);
  return m;
};

/** Trám 300 × 250 podél osy y nad příčkou, řez kolmo na něj. */
function cutBeam(category: string, name: RegExp, type: Record<string, unknown> = {}) {
  const f = beamProject();
  const material = materialOf(f, category, name);
  const [typeId] = f.run('beamType.create', { width: 300, height: 250, materialId: material.id, ...type });
  const id = f.beam({
    role: 'beam',
    typeId,
    start: { x: 0, y: 0, z: 2600 },
    end: { x: 0, y: 4000, z: 2600 },
  });
  const [sectionId] = f.run('section.create', { start: { x: -1500, y: 2000 }, end: { x: 1500, y: 2000 } });
  const draw = (detail: Detail) => {
    const m = f.ed.model;
    const s = m.sections[sectionId as string]!;
    const model = { ...m, sections: { ...m.sections, [s.id]: { ...s, local: { ...s.local, detail } } } };
    return drawSection(model, s.id).primitives.filter((p) => p.source.elementId === id);
  };
  return { f, material, id, draw };
}

const role = (ps: readonly Primitive[], r: string) => ps.filter((p) => p.source.role === r);
const hatches = (ps: readonly Primitive[]) => ps.filter((p) => p.kind === 'hatch');

describe(R, () => {
  it.each([
    ['železobeton', 'Beton a potěry', /elezobeton/],
    ['plná ocel', 'Kov', /ocel/i],
  ] as const)('%s: šrafa a výplň materiálu od střední podrobnosti, nikdy kříž', (_n, category, name) => {
    const { draw, material } = cutBeam(category, name);
    for (const detail of ['medium', 'fine'] as const) {
      const ps = draw(detail);
      expect(role(ps, 'kříž průřezu')).toHaveLength(0);
      const h = hatches(ps);
      expect(h).toHaveLength(1);
      expect(h[0]).toMatchObject({ hatch: { id: material.hatchId }, fillColor: expect.any(String) });
    }
    const coarse = draw('coarse');
    expect(role(coarse, 'kříž průřezu')).toHaveLength(0);
    expect(coarse.some((p) => p.kind === 'line')).toBe(true);
  });

  it('dřevo zůstává: kříž v hrubé a střední podrobnosti, šrafa až v jemné', () => {
    const { draw } = cutBeam('Dřevo', /C24/);
    for (const detail of ['coarse', 'medium'] as const) {
      expect(role(draw(detail), 'kříž průřezu')).toHaveLength(2);
      expect(hatches(draw(detail))).toHaveLength(0);
    }
    expect(role(draw('fine'), 'kříž průřezu')).toHaveLength(0);
    expect(hatches(draw('fine'))).toHaveLength(1);
  });

  it('ocelový profil zůstává: vyčernění v hrubé a střední podrobnosti, šrafa až v jemné', () => {
    const { draw } = cutBeam('Kov', /ocel/i, { profile: { kind: 'rhs', t: 10 } });
    for (const detail of ['coarse', 'medium'] as const) {
      expect(role(draw(detail), 'ocel v řezu').length).toBeGreaterThan(0);
      expect(hatches(draw(detail))).toHaveLength(0);
    }
    expect(role(draw('fine'), 'ocel v řezu')).toHaveLength(0);
    expect(hatches(draw('fine')).length).toBeGreaterThan(0);
  });

  it('betonový věnec 300 × 250 na příčce: šrafa přes celý průřez', () => {
    const { f, material, draw } = cutBeam('Beton a potěry', /elezobeton/);
    const type = Object.values(f.ed.model.wallTypes).find((t) => /říčka/i.test(t.name))!;
    f.run('wall.create', {
      storeyId: f.storeyId,
      typeId: type.id,
      path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 0, y: 4000 } },
      referenceLine: 'axis',
      height: { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'height', value: 2475 } },
    });
    const ps = draw('medium');
    const h = hatches(ps);
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ hatch: { id: material.hatchId } });
    const polygon = h[0]?.kind === 'hatch' ? h[0].polygon : [];
    const size = (k: 'x' | 'y') =>
      Math.round(Math.max(...polygon.map((p) => p[k])) - Math.min(...polygon.map((p) => p[k])));
    expect([size('x'), size('y')]).toEqual([300, 250]);
    expect(role(ps, 'kříž průřezu')).toHaveLength(0);
  });
});

/** Svislý sloup 300 × 300 v půdorysu, vedle něj nosná stěna k porovnání. */
function cutPost(category: string, name: RegExp, type: Record<string, unknown> = {}) {
  const f = beamProject();
  const material = materialOf(f, category, name);
  const [typeId] = f.run('beamType.create', { width: 300, height: 300, materialId: material.id, ...type });
  const id = f.beam({ role: 'post', typeId, start: { x: 0, y: 0, z: 0 }, end: { x: 0, y: 0, z: 2600 } });
  const [wall] = f.run('wall.create', {
    storeyId: f.storeyId,
    typeId: Object.values(f.ed.model.wallTypes)[0]?.id,
    path: { kind: 'line', start: { x: 3000, y: 0 }, end: { x: 3000, y: 4000 } },
  });
  const draw = (detail: Detail, style = 'Studie') => {
    const styleId = Object.values(f.ed.model.display.styles).find((x) => x.name === style)?.id;
    f.run('view.setStyle', { viewId: f.viewId, styleId });
    f.run('view.setDetail', { viewId: f.viewId, detail });
    const all = drawView(f.ed.model, f.viewId).primitives;
    const own = (e: string | undefined) => all.filter((p) => p.source.elementId === e);
    return { post: own(id), wall: own(wall) };
  };
  return { f, id, material, draw };
}

const fills = (ps: readonly Primitive[]) => ps.flatMap((p) => (p.kind === 'fill' ? [p.color] : []));

describe('STAV-krov / materiál sloupu v půdorysu', () => {
  it.each([
    ['železobeton', 'Beton a potěry', /elezobeton/],
    ['plná ocel', 'Kov', /ocel/i],
  ] as const)('%s: šrafa a výplň materiálu od střední podrobnosti, nikdy kříž', (_n, category, name) => {
    const { draw, material } = cutPost(category, name);
    for (const detail of ['medium', 'fine'] as const) {
      const { post } = draw(detail, 'Projekt');
      expect(role(post, 'kříž průřezu')).toHaveLength(0);
      expect(hatches(post)).toHaveLength(1);
      expect(hatches(post)[0]).toMatchObject({
        hatch: { id: material.hatchId },
        fillColor: expect.any(String),
      });
      expect(role(post, 'trám v řezu')).toHaveLength(1);
    }
  });

  it('hrubá podrobnost: výplň jako nosná stěna – ve Studii šedá, v Projektu žádná', () => {
    const { draw } = cutPost('Beton a potěry', /elezobeton/);
    const study = draw('coarse');
    expect(fills(study.wall)).toHaveLength(1);
    expect(fills(study.post)).toEqual(fills(study.wall));
    const project = draw('coarse', 'Projekt');
    expect(fills(project.wall)).toHaveLength(0);
    expect(fills(project.post)).toHaveLength(0);
    for (const { post } of [study, project]) {
      expect(hatches(post)).toHaveLength(0);
      expect(role(post, 'kříž průřezu')).toHaveLength(0);
      expect(role(post, 'trám v řezu')).toHaveLength(1);
    }
  });

  it('základ 11: vlastní výplň sloupu (přepis prvku) má v hrubé podrobnosti přednost před výplní stěny', () => {
    const { f, id } = cutPost('Beton a potěry', /elezobeton/);
    const m = f.ed.model;
    const own = { ...f.get(id), graphicOverride: { fillColor: '#ff0000' } };
    const prims = drawView({ ...m, elements: { ...m.elements, [id]: own } }, f.viewId).primitives;
    expect(fills(prims.filter((p) => p.source.elementId === id))).toEqual(['#ff0000']);
  });

  it('dřevěný sloupek a ocelový profil zůstávají bez výplně stěny: kříž, vyčernění', () => {
    const wood = cutPost('Dřevo', /C24/).draw('coarse').post;
    expect(role(wood, 'kříž průřezu')).toHaveLength(2);
    expect(fills(wood)).toHaveLength(0);
    const steel = cutPost('Kov', /ocel/i, { profile: { kind: 'rhs', t: 10 } }).draw('coarse').post;
    expect(role(steel, 'ocel v řezu').length).toBeGreaterThan(0);
    expect(role(steel, 'výplň řezu')).toHaveLength(0);
  });
});
