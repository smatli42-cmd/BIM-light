// AI scénář – schodiště S1 (katalog-schodiste 44, 2026-12-01): jen JSON voláními 2.NP se stropem, řešitel
// stupňů (stair.solve), dvouramenné schodiště s podestou z 1.NP do 2.NP (stair.createPreset), výsledek
// a kontroly ČSN (stair.list), podchodná výška pod stropem bez otvoru a s otvorem, změna šířky, ověření
// pravidel (stairRules.update), typ (stairType.update), smazání.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface Check {
  key: string;
  ok: boolean;
  text: string;
}
interface StairRow {
  id: string;
  risers: number;
  riser: number;
  tread: number;
  label: string;
  runs: { risers: number }[];
  checks: Check[];
  ok: boolean;
  holes: { id: string; locked: boolean }[];
  error?: string;
}

const P = 'katalog-schodiste 44';
const check = (row: StairRow | undefined, key: string) => must(must(row).checks.find((c) => c.key === key));

describe(`AI scénář: ${P}`, () => {
  it(`${P} / dvouramenné s podestou z 1.NP do 2.NP, šířka 1000, kontroly a otvor ve stropě`, () => {
    const c = start();
    const [upper] = c.ai.call<string[]>('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const slabType = must(
      c.ai.call<{ id: string; name: string }[]>('slabType.list').find((t) => t.name === 'ŽB strop 250'),
    );
    c.ai.call('slab.create', {
      storeyId: upper,
      typeId: slabType.id,
      rect: { a: { x: -1000, y: -1000 }, b: { x: 6000, y: 4000 } },
      topOffset: 0,
    });
    // Řešitel: 3000 mm, typ 170/290 (ještě není v projektu – výchozí hodnoty).
    const [v] = c.ai.call<{ risers: number; label: string }[]>('stair.solve', { height: 3000 });
    expect(v?.label).toBe('18 × 166,7/296');

    const [id] = c.ai.call<string[]>('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'U-landing',
      origin: { x: 0, y: 0 },
      direction: 0,
      turn: 'left',
      width: 1000,
      gap: 100,
      railings: 'right',
    });
    let [s] = c.ai.call<StairRow[]>('stair.list', { stairId: id });
    expect(s?.label).toBe('18 × 166,7/296');
    expect(s?.runs.map((r) => r.risers)).toEqual([9, 9]);
    expect(check(s, 'step').text).toBe('2h + b = 629,3 mm (600–650, ideál 630)');
    expect(check(s, 'risersPerRun').ok).toBe(true);
    // Otvor ve stropě 2.NP vyřízlo schodiště samo (S2) – podchodná výška vychází.
    expect(check(s, 'headroom').ok).toBe(true);
    expect(s?.ok).toBe(true);
    const hole = must(must(s).holes[0]);
    expect(hole.locked).toBe(false);

    // Ruční zmenšení otvoru ho zamkne; kontrola pak podchodnou výšku hlásí.
    c.ai.call('slabOpening.setOutline', {
      openingId: hole.id,
      outline: [
        { x: 2000, y: -500 },
        { x: 3500, y: -500 },
        { x: 3500, y: 2100 },
        { x: 2000, y: 2100 },
      ],
    });
    [s] = c.ai.call<StairRow[]>('stair.list', { stairId: id });
    expect(must(s).holes[0]?.locked).toBe(true);
    expect(check(s, 'headroom').ok).toBe(false);

    // Užší rameno než 900 (RD) → výstraha, ne odmítnutí (rozhodnutí 7).
    c.ai.call('stair.update', { stairId: id, width: 800 });
    [s] = c.ai.call<StairRow[]>('stair.list', { stairId: id });
    expect(check(s, 'width').ok).toBe(false);

    // Uživatel ověří pravidla v normě: šířka 800 povolena.
    const rules = c.ai.call<{ id: string; key: string; verified: boolean }[]>('stairRules.list');
    const rd = must(rules.find((r) => r.key === 'csn-rd'));
    expect(rd.verified).toBe(false);
    c.ai.call('stairRules.update', { rulesId: rd.id, widthMin: 800, verified: true });
    [s] = c.ai.call<StairRow[]>('stair.list', { stairId: id });
    expect(check(s, 'width').ok).toBe(true);

    // Typ s nižším stupněm → víc stupňů; název typu se přepíše „Monolitické 160/300“ (konstrukce + stupeň).
    const [t] = c.ai.call<{ id: string }[]>('stairType.list');
    c.ai.call('stairType.update', { typeId: must(t).id, riserMax: 160, treadMin: 300 });
    [s] = c.ai.call<StairRow[]>('stair.list', { stairId: id });
    expect(s?.risers).toBe(19);
    expect(c.ai.call<{ name: string }[]>('stairType.list')[0]?.name).toBe('Monolitické 160/300');

    c.ai.call('stair.delete', { stairIds: [id] });
    expect(c.ai.call<StairRow[]>('stair.list')).toHaveLength(0);
  });

  it(`${P} / čára s lomem pod obecným úhlem se odmítne s vysvětlením`, () => {
    const c = start();
    c.ai.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const r = c.ai.raw('stair.create', {
      storeyId: c.storeyId,
      points: [
        { x: 0, y: 0 },
        { x: 2000, y: 0 },
        { x: 3000, y: 1000 },
      ],
    });
    expect(r.error?.message).toMatch(/pravém úhlu/);
  });
});

describe(`AI scénář: ${P} / cílový vzor uživatele`, () => {
  it(`${P} / venkovní ocelové schodiště do L: otevřené dřevěné stupně, středová zubová schodnice, sloupek pod podestou, patka`, () => {
    const c = start();
    c.ai.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [typeId] = c.ai.call<string[]>('stairType.create', {
      riserMax: 180,
      treadMin: 270,
      structure: 'stringers',
      treads: { open: true, thickness: 50, nosing: 0 },
      stringers: { layout: 'center', shape: 'sawtooth', width: 15, depth: 200 },
      landing: 'frame',
    });
    const [id] = c.ai.call<string[]>('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'L-landing',
      origin: { x: 0, y: 0 },
      direction: 90,
      turn: 'right',
      typeId,
      width: 900,
      startFooting: { length: 1100, width: 500, height: 150 },
    });
    const landing = must(
      c.ai.call<{ landings: { outline: { x: number; y: number }[] }[] }[]>('stair.list')[0]?.landings[0],
    );
    const corner = must(landing.outline[2]);
    c.ai.call('stair.update', { stairId: id, supports: [{ point: corner, bottomOffset: 0, footing: true }] });
    const [s] = c.ai.call<{ supports: { footing: boolean }[]; startFooting: unknown }[]>('stair.list');
    expect(s?.supports).toEqual([{ point: corner, beamTypeId: null, bottomOffset: 0, footing: true }]);
    expect(s?.startFooting).toEqual({ length: 1100, width: 500, height: 150 });
    const [t] = c.ai.call<
      { treads: { open: boolean }; stringers: { layout: string; shape: string }; landing: string }[]
    >('stairType.list', { typeId });
    expect(t?.treads.open).toBe(true);
    expect(t?.stringers).toMatchObject({ layout: 'center', shape: 'sawtooth' });
    expect(t?.landing).toBe('frame');
  });
});

describe(`AI scénář: ${P} / konstrukce schodiště (připomínka uživatele 2026-12-02)`, () => {
  it(`${P} / přepnutí typu na boční schodnice a konzolové se stěnou – stair.list ukáže konstrukci a kontrolu stěny`, () => {
    const c = start();
    c.ai.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [id] = c.ai.call<string[]>('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'straight',
      origin: { x: 0, y: 0 },
      railings: 'left',
    });
    const types = c.ai.call<{ id: string; structure: string; name: string }[]>('stairType.list');
    expect(types.map((t) => t.structure).sort()).toEqual(['cantilever', 'carriage', 'slab', 'stringers']);
    const side = must(types.find((t) => t.structure === 'stringers'));
    c.ai.call('stair.update', { stairId: id, typeId: side.id });
    expect(c.ai.call<{ typeId: string }[]>('stair.list', { stairId: id })[0]?.typeId).toBe(side.id);
    const cant = must(types.find((t) => t.structure === 'cantilever'));
    c.ai.call('stair.update', { stairId: id, typeId: cant.id });
    let [s] = c.ai.call<StairRow[]>('stair.list', { stairId: id });
    expect(check(s, 'wall').ok).toBe(false);
    const wt = must(
      c.ai.call<{ id: string; name: string }[]>('wallType.list').find((t) => t.name === 'Zdivo 300'),
    );
    const [wallId] = c.ai.call<string[]>('wall.create', {
      storeyId: c.storeyId,
      typeId: wt.id,
      path: { kind: 'line', start: { x: -500, y: -650 }, end: { x: 6000, y: -650 } },
    });
    c.ai.call('stair.update', { stairId: id, wallId });
    [s] = c.ai.call<StairRow[]>('stair.list', { stairId: id });
    expect(check(s, 'wall').ok).toBe(true);
  });
});
