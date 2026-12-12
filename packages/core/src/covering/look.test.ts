// Sjednocené povrchy (pokyn uživatele 2026-12-12, Rozhodl Code 24–28): povrch je jediné místo vzhledu
// (barva, odstín, šrafa, formát, spára, natočení); typ úpravy povrchu na něj odkazuje, materiál ho má vždy.
import { describe, expect, it } from 'vitest';
import { appearanceHatch } from '../appearance/pattern.ts';
import { findAppearance } from '../appearance/project.ts';
import { APPEARANCE_LIBRARY } from '../appearance/registry.ts';
import { appearanceUsage } from '../commands/appearance/appearance.ts';
import { vec } from '../geometry/index.ts';
import { MATERIAL_LIBRARY } from '../material/library.ts';
import { computeSchedule } from '../schedule/compute.ts';
import { fixture } from '../testing/fixture.ts';
import { COVERING_MATERIALS, COVERING_TYPE_LIBRARY } from './library.ts';
import { coveringColor, coveringTile } from './look.ts';
import { roomTiling } from './tiles.ts';

const P = 'pokyn uživatele 2026-12-12 (sjednotit povrchy)';

function bath() {
  const f = fixture();
  f.run('wall.rectangle', {
    storeyId: f.storeyId,
    typeId: f.type('Zdivo 300'),
    a: vec(0, 0),
    b: vec(2400, 1800),
  });
  const [roomId] = f.run('room.create', { storeyId: f.storeyId, point: vec(1200, 900) });
  f.run('covering.setZones', { roomId, zones: [{ typeId: 'cov-tiling-300x600', top: null }] });
  return { f, roomId: roomId! };
}

describe(`${P}: povrch nese formát dlaždic (Rozhodl Code 24)`, () => {
  it(`${P} (Rozhodl Code 24): změna formátu povrchu změní spárořez, výkaz dlaždic i šrafu v pohledu stejně`, () => {
    const { f, roomId } = bath();
    const type = () => f.model.coveringTypes['cov-tiling-300x600']!;
    const look = 'povrch.obklad-300x600-bily';
    expect(coveringTile(f.model, type())).toMatchObject({ width: 300, height: 600, joint: 2 });
    f.run('appearance.update', { appearanceId: look, format: { width: 200, height: 200 } });
    const hatch = appearanceHatch(f.model.display, findAppearance(f.model.display, look)!)!;
    expect(hatch.module).toMatchObject({ width: 200, height: 200, joint: 2 });
    const wall = roomTiling(f.model, f.model.rooms[roomId]!).find((t) => t.surface.place === 'wall')!;
    expect([wall.tile.width, wall.tile.height]).toEqual([200, 200]);
    const s = computeSchedule(f.model, f.model.schedules['schedule-tiles']!);
    const row = s.rows.find((r) => r.kind === 'item' && r.cells['type'] === 'Obklad 300×600 bílý')!;
    expect(row.cells['format']).toBe('200×200');
  });

  it(`${P} (Rozhodl Code 24): barva typu úpravy = vlastní povrch, jinak výchozí povrch materiálu, jinak materiál`, () => {
    const f = fixture();
    const [t] = f.run('coveringType.create', {
      name: 'Stěrka',
      kind: 'skim',
      materialId: 'mat-cov-skim-grey',
    });
    const of = () => coveringColor(f.model, f.model.coveringTypes[t!]!);
    expect(of()).toBe(findAppearance(f.model.display, 'povrch.sterka-seda')!.color);
    f.run('coveringType.update', { typeId: t, appearanceId: 'povrch.omitka-antracit' });
    expect(of()).toBe('#383e42');
    f.run('coveringType.update', { typeId: t, appearanceId: null });
    f.run('material.update', { materialId: 'mat-cov-skim-grey', appearanceId: null, color: '#123456' });
    expect(of()).toBe('#123456');
  });

  it(`${P} (Rozhodl Code 24): formát má jen šrafa z dílců, měřítko jen čárová; jiná šrafa formát odebere`, () => {
    const f = fixture();
    const fails = (p: object) =>
      !f.editor.execute('appearance.update', { appearanceId: 'povrch.falc-antracit', ...p }).ok;
    expect(fails({ format: { width: 300 } })).toBe(true);
    f.run('appearance.update', { appearanceId: 'povrch.falc-antracit', scale: 1.2 });
    const falc = () => findAppearance(f.model.display, 'povrch.falc-antracit')!;
    const base = appearanceHatch(f.model.display, { ...falc(), scale: 1 })!;
    expect(appearanceHatch(f.model.display, falc())!.families[0]).toMatchObject({
      spacing: (base.families[0] as { spacing: number }).spacing * 1.2,
    });
    const look = 'povrch.dlazba-300';
    expect(!f.editor.execute('appearance.update', { appearanceId: look, scale: 2 }).ok).toBe(true);
    f.run('appearance.update', { appearanceId: look, format: { width: 450 } });
    expect(findAppearance(f.model.display, look)!.format).toMatchObject({ width: 450, height: 300 });
    f.run('appearance.update', { appearanceId: look, hatchId: null });
    expect(findAppearance(f.model.display, look)!.format).toBeUndefined();
  });
});

describe(`${P}: sdílený povrch a vlastní kopie (Rozhodl Code 26)`, () => {
  it(`${P} (Rozhodl Code 26): použití počítá materiály, typy úprav i plochy; vlastní kopie přepojí jen jeden typ, jedno Zpět`, () => {
    const f = fixture();
    const look = 'povrch.kazety-600x1200';
    f.run('coveringType.duplicate', { typeId: 'cov-ceiling-grid-1200' });
    expect(appearanceUsage(f.model, look)).toMatchObject({ types: 2 });
    const [copy] = f.run('appearance.own', { appearanceId: look, coveringTypeId: 'cov-ceiling-grid-1200' });
    expect(f.model.coveringTypes['cov-ceiling-grid-1200']!.appearanceId).toBe(copy);
    expect(findAppearance(f.model.display, copy!)!.name).toContain('Podhled kazetový 600×1200');
    f.run('appearance.update', { appearanceId: copy, format: { width: 1200 } });
    const others = Object.values(f.model.coveringTypes).filter((t) => t.appearanceId === look);
    expect(others.map((t) => coveringTile(f.model, t)?.width)).toEqual([600]);
    f.editor.undo();
    f.editor.undo();
    expect(f.model.coveringTypes['cov-ceiling-grid-1200']!.appearanceId).toBe(look);
    expect(f.model.display.appearances?.[copy!]).toBeUndefined();
  });

  it(`${P} (Rozhodl Code 26): smazání povrchu s náhradou přepojí i typy úprav`, () => {
    const f = fixture();
    const [own] = f.run('appearance.own', {
      appearanceId: 'povrch.sokl-600x80-sedy',
      coveringTypeId: 'cov-skirting-tiles',
    });
    expect(f.editor.execute('appearance.delete', { appearanceId: own }).ok).toBe(false);
    f.run('appearance.delete', { appearanceId: own, replacementId: 'povrch.sokl-600x80-sedy' });
    expect(f.model.coveringTypes['cov-skirting-tiles']!.appearanceId).toBe('povrch.sokl-600x80-sedy');
  });
});

describe(`${P}: každý materiál má povrch (Rozhodl Code 27, 28)`, () => {
  it(`${P} (Rozhodl Code 27): materiály knihovny a úprav mají povrch z knihovny povrchů v barvě materiálu`, () => {
    const looks = new Map(APPEARANCE_LIBRARY.map((a) => [a.id, a]));
    for (const m of [...MATERIAL_LIBRARY, ...COVERING_MATERIALS]) {
      const a = looks.get(m.appearanceId ?? '');
      expect(a, m.name).toBeDefined();
      if (a?.category === 'materialy') expect(a.color, m.name).toBe(m.color);
    }
    for (const t of COVERING_TYPE_LIBRARY)
      if (t.appearanceId) expect(looks.has(t.appearanceId), t.id).toBe(true);
  });

  it(`${P} (Rozhodl Code 27): nový projekt má povrch u každého materiálu`, () => {
    const f = fixture();
    for (const m of Object.values(f.model.materials)) expect(m.appearanceId, m.name).toBeTruthy();
  });

  it(`${P} (Rozhodl Code 27): „Vytvořit povrch“ dá materiálu bez povrchu povrch z jeho barvy, jedno Zpět`, () => {
    const f = fixture();
    const [m] = f.run('material.create', {
      name: 'Jíl',
      category: 'Ostatní',
      color: '#8a6a4a',
      hatchId: 'hatch.bez-srafy',
    });
    expect(f.model.materials[m!]!.appearanceId).toBeFalsy();
    const [look] = f.run('appearance.fromMaterial', { materialId: m });
    expect(f.model.materials[m!]!.appearanceId).toBe(look);
    expect(findAppearance(f.model.display, look!)).toMatchObject({
      name: 'Jíl',
      color: '#8a6a4a',
      hatchId: null,
    });
    expect(f.editor.execute('appearance.fromMaterial', { materialId: m }).ok).toBe(false);
    f.editor.undo();
    expect(f.model.materials[m!]!.appearanceId).toBeFalsy();
  });

  it(`${P} (Rozhodl Code 28): šrafa řezu zůstává u materiálu – změna povrchu ji nemění`, () => {
    const f = fixture();
    const brick = Object.values(f.model.materials).find((m) => m.name === 'Cihly plné')!;
    f.run('appearance.update', {
      appearanceId: brick.appearanceId,
      hatchId: 'hatch.cihelny-obklad',
      color: '#aa0000',
    });
    expect(f.model.materials[brick.id]!.hatchId).toBe(brick.hatchId);
    expect(Object.keys(findAppearance(f.model.display, brick.appearanceId!)!)).not.toContain('cutHatchId');
  });
});

describe(`${P}: obklad, dlažba a sokl nepřijdou o formát (kontrola rozdílu, Rozhodl Code 24)`, () => {
  const LOOK = 'povrch.obklad-300x600-bily';

  it(`${P} (Rozhodl Code 24, 26): změna sdíleného povrchu na šrafu bez dílce se odmítne; po vlastní kopii typu projde`, () => {
    const f = fixture();
    const r = f.editor.execute('appearance.update', { appearanceId: LOOK, hatchId: null });
    expect(r.ok ? '' : r.error.message).toMatch(/„Obklad 300×600 bílý“.*šrafu z dílců/);
    f.run('appearance.own', { appearanceId: LOOK, coveringTypeId: 'cov-tiling-300x600' });
    f.run('appearance.update', { appearanceId: LOOK, hatchId: null });
    expect(coveringTile(f.model, f.model.coveringTypes['cov-tiling-300x600']!)?.width).toBe(300);
  });

  it(`${P} (Rozhodl Code 24): náhrada mazaného povrchu bez dílce se u obkladu odmítne`, () => {
    const f = fixture();
    f.run('appearance.own', { appearanceId: LOOK, coveringTypeId: 'cov-tiling-300x600' });
    const own = f.model.coveringTypes['cov-tiling-300x600']!.appearanceId!;
    const r = f.editor.execute('appearance.delete', {
      appearanceId: own,
      replacementId: 'povrch.malba-bila',
    });
    expect(r.ok ? '' : r.error.message).toMatch(/šrafu z dílců/);
  });

  it(`${P} (Rozhodl Code 24): načtení obkladu z knihovny, když materiál projektu povrch nemá, vezme povrch z knihovny`, () => {
    const f = fixture();
    f.run('material.update', { materialId: 'mat-cov-tile-white', appearanceId: null });
    f.run('coveringType.delete', { typeId: 'cov-tiling-300x600' });
    const [id] = f.run('coveringType.load', { key: 'cov-tiling-300x600' });
    const t = f.model.coveringTypes[id!]!;
    expect(t.appearanceId).toBe(LOOK);
    expect(coveringTile(f.model, t)).toMatchObject({ width: 300, height: 600 });
  });
});
