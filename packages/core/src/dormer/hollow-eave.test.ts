// docs/navrh-podkrovi-detaily.md 3, „Co má vyjít“ 1–6: dutý bedněný okap vikýře.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roofEdgeSolids } from '../roof-edge/profiles.ts';
import { roofPlaneAreas } from '../roof-edge/report.ts';
import { roofSoffits } from '../roof-overhang/soffit.ts';
import { roofCut } from '../roof/section.ts';
import { roofSolidsCut } from '../roof/solids.ts';
import type { Roof } from '../roof/types.ts';
import { scheduleTable } from '../schedule/table.ts';
import { sectionFrame } from '../section/frame.ts';
import { fixture } from '../testing/fixture.ts';
import { drawRoofs } from '../roof/draw.ts';
import type { Beam } from '../beam/types.ts';

const P = 'navrh-podkrovi-detaily 3';

/** Hlavní střecha 35°, vikýř v líci fasády 3 400, čelo 2 700, sklon 6°, přesah 450, krokve 200 (R1). */
function scene(over: Record<string, unknown> = {}) {
  const f = fixture();
  const [roofId] = f.run('roof.create', {
    storeyId: f.storeyId,
    typeId: 'roof-type-tiles-240',
    rect: { a: vec(0, 0), b: vec(12000, 10000) },
    shape: 'gable',
    slope: 35,
    overhang: 500,
    refOffset: 1000,
  });
  const create = {
    ...{ roofId, edge: 0, along: 6000, front: 'facade', eaveDistance: 0, width: 3400 },
    ...{ frontHeight: 2700, roofTo: 'slope', slope: 6, overhangFront: 450, window: false },
  };
  const [id] = f.run('dormer.create', { ...create, eave: 'hollow', ...over });
  const roof = () =>
    Object.values(f.model.elements).find(
      (e) => e.category === 'roof' && e.generator?.generatorId === id,
    ) as Roof;
  const base = f.model.storeys[f.storeyId]!.elevation;
  const front = () =>
    roofEdgeSolids(f.model, roof()).filter((s) => s.edge === 'eave' && s.profile === 'fascia');
  const zs = (pts: readonly { z: number }[]) => pts.map((p) => Math.round(p.z - base));
  const eave = () => {
    const [s] = front();
    const z = zs([...s!.bottom, ...s!.top]);
    return { top: Math.max(...z), bottom: Math.min(...z) };
  };
  const soffit = () => roofSoffits(f.model, roof()).filter((s) => s.soffit === 'eave' && !s.back);
  return { f, id: id!, roofId: roofId!, roof, front, eave, soffit, zs, create };
}

const ys = (pts: readonly { y: number }[]) => pts.map((p) => p.y);

describe(P, () => {
  it(`${P} / 1–2: čelo 300 má horní hranu 2 933 a spodek podhledu 2 633, čelo 350 spodek 2 583`, () => {
    const s = scene();
    expect(s.eave()).toEqual({ top: 2933, bottom: 2633 });
    expect(Math.min(...s.zs(s.soffit().flatMap((x) => x.bottom)))).toBe(2633);
    s.f.run('dormer.update', { dormerId: s.id, eaveHeight: 350 });
    expect(s.eave()).toEqual({ top: 2933, bottom: 2583 });
    expect(Math.min(...s.zs(s.soffit().flatMap((x) => x.bottom)))).toBe(2583);
  });

  it(`${P} / 3: čelo 200 program odmítne a napíše, že nejméně jde 247; 247 projde`, () => {
    const s = scene();
    const before = s.f.model;
    const r = s.f.editor.execute('dormer.update', { dormerId: s.id, eaveHeight: 200 });
    expect(r.ok).toBe(false);
    expect(JSON.stringify(r)).toContain('nejméně jde 247 mm');
    expect(s.f.model).toBe(before);
    s.f.run('dormer.update', { dormerId: s.id, eaveHeight: 247 });
  });

  it(`${P} / 4: přesah 300 místo 450 – podhled o 150 užší, spodek 2 649`, () => {
    const s = scene();
    const wide = () => {
      const y = ys(s.soffit().flatMap((x) => x.bottom));
      return Math.round(Math.max(...y) - Math.min(...y));
    };
    expect(wide()).toBe(450);
    s.f.run('dormer.update', { dormerId: s.id, overhangFront: 300 });
    expect(wide()).toBe(300);
    expect(s.eave().bottom).toBe(2649);
    expect(s.eave().top - s.eave().bottom).toBe(300);
  });

  it(`${P} / 6: hlavní střecha se změnou okapu vikýře nezmění, zpět na typ střechy vrátí původní střechu`, () => {
    const s = scene({ eave: 'roof' });
    const main = s.f.model.elements[s.roofId];
    const was = s.roof();
    s.f.run('dormer.update', { dormerId: s.id, eave: 'hollow' });
    expect(s.f.model.elements[s.roofId]).toBe(main);
    expect(s.roof().hollowEave).toEqual({ height: 300, thickness: 20, materialId: null });
    s.f.run('dormer.update', { dormerId: s.id, eave: 'roof' });
    expect(s.roof()).toEqual(was);
  });

  it(`${P}: v dutině nejsou krokve (skladba ani krov), v řezu podhled, čelo a nic mezi nimi`, () => {
    const s = scene();
    const core = (m: Model) => roofSolidsCut(m, s.roof()).filter((x) => x.layer === 2);
    const low = (m: Model) => Math.min(...core(m).flatMap((x) => ys(x.bottom)));
    expect(low(s.f.model)).toBeGreaterThanOrEqual(-0.5);
    const frame = sectionFrame({ points: [vec(6000, -2000), vec(6000, 4000)], direction: 'left', depth: 0 });
    const cut = roofCut(s.f.model, s.roof(), frame, null);
    expect(cut.filter((c) => c.part === 'soffit')).toHaveLength(1);
    expect(cut.filter((c) => c.part === 'fascia')).toHaveLength(1);
    s.f.run('roofFrame.create', { roofId: s.roofId });
    const rafters = Object.values(s.f.model.elements).filter(
      (e): e is Beam => e.category === 'beam' && e.role === 'rafter' && Math.abs(e.start.x - 6000) < 1700,
    );
    const own = rafters.filter((b) => b.start.z > 2600 && b.start.y < 2000);
    expect(own.length).toBeGreaterThan(2);
    for (const b of own) expect(b.start.y).toBeGreaterThanOrEqual(-0.5);
  });

  it(`${P}: na bocích vikýře čelo i podhled ve sklonu, dutinu z boku zavře čelo a u zdi zadní prkno`, () => {
    const s = scene({ eaveHeight: 350 });
    const sides = roofEdgeSolids(s.f.model, s.roof()).filter((x) => x.edge === 'gable');
    // Každý bok: kus u dutiny, kus ve sklonu a klín dosedající na krytinu hlavní střechy.
    expect(sides).toHaveLength(6);
    // V délce dutiny vodorovný spodek ve výšce podhledu okapu.
    const box = sides.filter((x) => Math.min(...ys([...x.bottom, ...x.top])) < -400);
    for (const x of box) expect(Math.min(...s.zs(x.bottom))).toBe(2583);
    for (const x of box) expect(Math.min(...s.zs(x.top))).toBe(2583);
    const all = roofSoffits(s.f.model, s.roof());
    expect(all.filter((x) => x.soffit === 'gable')).toHaveLength(2);
    expect(all.filter((x) => x.back)).toHaveLength(2);
    // Podhled okapu 450 × (3 400 + 2 × 250).
    expect(roofPlaneAreas(s.f.model, s.roof())[0]!.soffitEave).toBeCloseTo(0.45 * 3.9, 2);
  });

  it(`${P}: výkaz klempířských prvků má čelo s rozvinutou šířkou podle výšky, půdorys se nezmění`, () => {
    const s = scene({ eaveHeight: 350 });
    const def = Object.values(s.f.model.schedules).find((x) => x.source === 'roof-lines')!;
    const text = JSON.stringify(scheduleTable(s.f.model, def.id));
    expect(text).toContain('Čelo okapu, rozvinutá šířka 350');
    const view = Object.values(s.f.model.views).find((v) => v.storeyId === s.f.storeyId)!;
    const plan = JSON.stringify(drawRoofs(s.f.model, view));
    s.f.run('dormer.update', { dormerId: s.id, eave: 'roof' });
    expect(JSON.stringify(drawRoofs(s.f.model, view))).toBe(plan);
  });

  it(`${P}: typ s prknem jen na okapu – boční prkna vikýře v půdorysu nepřibudou`, () => {
    const s = scene({ eave: 'roof' });
    s.f.run('roofType.setEdgeProfiles', { typeId: 'roof-type-tiles-240', fascia: { edges: 'eave' } });
    const view = Object.values(s.f.model.views).find((v) => v.storeyId === s.f.storeyId)!;
    const lines = () => drawRoofs(s.f.model, view).length;
    const was = lines();
    s.f.run('dormer.update', { dormerId: s.id, eave: 'hollow' });
    expect(lines()).toBe(was);
  });

  it(`${P}: nižší čelo, než dovolí změněná střecha, nebrání jiným úpravám vikýře ani typu střechy`, () => {
    const s = scene({ eaveHeight: 247 });
    const typeId = 'roof-type-tiles-240';
    const overhang = (p: object) => s.f.run('roofType.setOverhang', { typeId, ...p });
    s.f.run('dormer.update', { dormerId: s.id, slope: 3 });
    const { bottom, top } = s.eave();
    expect(top - bottom).toBeGreaterThan(247);
    s.f.run('dormer.update', { dormerId: s.id, along: 5500 });
    overhang({ eave: { placement: 'hollow', height: 110 } });
    s.f.run('roof.update', { roofIds: [s.roofId], slope: 45 });
    const eave = { placement: 'hollow', height: 110 };
    expect(s.f.editor.execute('roofType.setOverhang', { typeId, eave }).ok).toBe(false);
    overhang({ rafterWidth: 90 });
  });

  it(`${P}: materiál prken, který drží jen zamčená střecha, nejde smazat bez náhrady`, () => {
    const s = scene({ eave: 'roof' });
    const materialId = Object.keys(s.f.model.materials)[0]!;
    const [own] = s.f.run('material.duplicate', { materialId });
    s.f.run('dormer.update', { dormerId: s.id, eave: 'hollow', eaveMaterialId: own });
    s.f.run('dormer.detach', { dormerIds: [s.id] });
    expect(s.f.editor.execute('material.delete', { materialId: own }).ok).toBe(false);
  });

  it(`${P}: podhled pod horní hranou okna v čele program oznámí`, () => {
    const s = scene();
    s.f.run('dormer.delete', { dormerIds: [s.id] });
    const win = { template: 'okno-francouzske' };
    const r = s.f.editor.execute('dormer.create', {
      ...s.create,
      eave: 'hollow',
      eaveHeight: 900,
      window: win,
    });
    expect(JSON.stringify(r)).toContain('pod horní hranou okna v čele vikýře');
    const ok = s.f.editor.query('dormer.list', {}) as { ok: true; data: { eave: { warning: string } }[] };
    expect(ok.data[0]!.eave.warning).toContain('pod horní hranou okna');
  });
});

describe(`${P}: stejná volba u typu střechy`, () => {
  it(`${P} / 5: vodorovné podbití i dutý okap končí na líci izolace, ne u zdiva`, () => {
    const f = fixture();
    const typeId = Object.values(f.model.wallTypes).find((t) => t.name === 'Obvodová zateplená 465')!.id;
    f.run('wall.chain', {
      ...{ storeyId: f.storeyId, typeId, closed: true },
      points: [vec(0, 0), vec(0, 8000), vec(10000, 8000), vec(10000, 0)],
    });
    const [id] = f.run('roof.create', {
      ...{ storeyId: f.storeyId, typeId: 'roof-type-tiles-240', shape: 'gable', slope: 35, overhang: 600 },
      fromWalls: { point: vec(5000, 4000) },
    });
    const roof = () => f.model.elements[id!] as Roof;
    const ref = Math.min(...ys(roof().outline));
    const end = () =>
      Math.max(
        ...roofSoffits(f.model, roof())
          .filter(
            (s) =>
              s.plane === roof().edges.findIndex((e, i) => e.kind === 'slope' && roof().outline[i]!.y < 1000),
          )
          .filter((s) => !s.back)
          .flatMap((s) => ys(s.top)),
      );
    f.run('roofType.setOverhang', { typeId: 'roof-type-tiles-240', eave: { placement: 'parallel' } });
    expect(Math.round(end() - ref)).toBe(0);
    f.run('roofType.setOverhang', { typeId: 'roof-type-tiles-240', eave: { placement: 'horizontal' } });
    const insulation = Math.round(ref - end());
    expect(insulation).toBeGreaterThan(100);
    const low = f.editor.execute('roofType.setOverhang', {
      typeId: 'roof-type-tiles-240',
      eave: { placement: 'hollow', height: 90 },
    });
    // Strmá střecha: pod latěmi na okraji musí zbýt místo na podhled (81 / cos 35° − 20 · tg 35° + 20).
    expect(JSON.stringify(low)).toContain('nejméně jde 105 mm');
    f.run('roofType.setOverhang', {
      typeId: 'roof-type-tiles-240',
      eave: { placement: 'hollow', height: 700 },
    });
    expect(Math.round(ref - end())).toBe(insulation);
    const boards = roofEdgeSolids(f.model, roof()).filter((s) => s.edge === 'eave');
    const z = boards[0]!.bottom.map((p) => p.z);
    expect(Math.round(Math.max(...z) - Math.min(...z))).toBe(700);
  });
});
