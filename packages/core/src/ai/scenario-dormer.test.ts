// AI scénář – vikýř (prvky stavby 15, 2026-11-30): jen JSON voláními střecha s krovem, pultový vikýř
// s čelem v líci fasády a dvěma francouzskými okny (dormer.create), kontrola dílů a výšek (dormer.list),
// změna šířky (dormer.update), výměny v krovu (beam.list), kusovník a smazání vikýře (dormer.delete).
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface DormerRow {
  id: string;
  parts: Record<string, string>;
  windowIds: string[];
  frontBase: number;
  frontTop: number;
  depth: number;
  cornerIds: string[];
  kneeGapIds: string[];
  settings: { width: number; typeId: string };
}

interface TypeRow {
  id: string;
  name: string;
  mark: string;
  roofTypeId: string | null;
  used: number;
  cheekWallType: { thickness: number };
}

const P = 'prvky stavby 15 / vikýře';

describe(`AI scénář: ${P}`, () => {
  it(`${P} / vikýř s francouzskými okny, změna šířky, výměny, smazání`, () => {
    const c = start();
    const typeId = must(
      c.ai.call<{ id: string; name: string }[]>('roofType.list').find((t) => t.name.startsWith('Šikmá')),
    ).id;
    const roofId = must(
      c.ai.call<string[]>('roof.create', {
        storeyId: c.storeyId,
        typeId,
        rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
        shape: 'gable',
        slope: 45,
        refOffset: 800,
      })[0],
    );
    c.ai.call('roofFrame.create', { roofId, preset: 'standing2', trussSpacing: 4000 });
    const [dormerId] = c.ai.call<string[]>('dormer.create', {
      roofId,
      edge: 0,
      along: 5000,
      front: 'facade',
      eaveDistance: 0,
      width: 3400,
      frontHeight: 2600,
      window: { count: 2 },
    });
    let [d] = c.ai.call<DormerRow[]>('dormer.list', { dormerId });
    expect(Object.keys(must(d).parts).sort()).toEqual(['cheekA', 'cheekB', 'front', 'hole', 'roof']);
    expect(d?.windowIds).toHaveLength(2);
    expect(d?.frontBase).toBe(0);
    expect(d?.frontTop).toBe(2600);
    const trimmers = () =>
      c.ai.call<{ role: string }[]>('beam.list', {}).filter((b) => b.role === 'trimmer').length;
    expect(trimmers()).toBeGreaterThan(0);
    c.ai.call('dormer.update', { dormerId, width: 3000 });
    [d] = c.ai.call<DormerRow[]>('dormer.list', { dormerId });
    expect(d?.settings.width).toBe(3000);
    expect(d?.windowIds).toHaveLength(2);
    // Posun za otvor posune celý vikýř (nález 2026-12-22), stejně jako tah myší.
    c.ai.call('slabOpening.move', { openingIds: [must(d).parts.hole], vector: { x: 400, y: 0 } });
    [d] = c.ai.call<DormerRow[]>('dormer.list', { dormerId });
    expect(d).toMatchObject({ along: 5400 });
    // Výřez do střechy (komín) se založí rovnou, nemusí se kopírovat stávající (nálezy z praxe 1. 1. 2027 / 6b).
    const chimney = { a: { x: 2000, y: 6000 }, b: { x: 2600, y: 6600 } };
    const [hole] = c.ai.call<string[]>('slabOpening.create', {
      storeyId: c.storeyId,
      slabIds: [roofId],
      rect: chimney,
    });
    const holes = c.ai.call<{ id: string; hostIds: string[] }[]>('slabOpening.list');
    expect(holes.find((o) => o.id === hole)?.hostIds).toEqual([roofId]);
    c.ai.call('selection.delete', { slabOpeningIds: [hole] });
    c.ai.call('dormer.delete', { dormerIds: [dormerId] });
    expect(c.ai.call<DormerRow[]>('dormer.list', {})).toHaveLength(0);
    expect(trimmers()).toBe(0);
  });

  it(`navrh-vikyre / etapa 1: typ vikýře, napojené rohy, přerušená nadezdívka, změna typu přestaví vikýř`, () => {
    const c = start();
    const roofTypes = c.ai.call<{ id: string; mark: string }[]>('roofType.list');
    const typeId = must(roofTypes.find((t) => t.mark === 'R1')).id;
    const roofId = must(
      c.ai.call<string[]>('roof.create', {
        storeyId: c.storeyId,
        typeId,
        rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
        shape: 'gable',
        slope: 45,
        refOffset: 800,
      })[0],
    );
    const wallTypeId = must(c.ai.call<{ id: string }[]>('wallType.list')[0]).id;
    const [kneeId] = c.ai.call<string[]>('wall.create', {
      storeyId: c.storeyId,
      typeId: wallTypeId,
      path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 10000, y: 0 } },
      height: { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: 800 } },
    });
    expect(c.ai.call<TypeRow[]>('dormerType.list')).toHaveLength(0);
    const [dormerId] = c.ai.call<string[]>('dormer.create', {
      roofId,
      edge: 0,
      along: 5000,
      front: 'facade',
      eaveDistance: 0,
      frontHeight: 2600,
      window: false,
    });
    const [t] = c.ai.call<TypeRow[]>('dormerType.list');
    expect(t?.name).toBe('Pultový – dřevěná rámová stěna');
    expect(t?.roofTypeId).toBeNull();
    expect(t?.used).toBe(1);
    let [d] = c.ai.call<DormerRow[]>('dormer.list', { dormerId });
    expect(d?.settings.typeId).toBe(t?.id);
    expect(d?.cornerIds).toHaveLength(2);
    expect(d?.kneeGapIds).toHaveLength(1);
    const gap = c.ai
      .call<{ id: string; hostId: string }[]>('opening.list', {})
      .find((o) => o.id === d?.kneeGapIds[0]);
    expect(gap?.hostId).toBe(kneeId);
    const sheet = must(roofTypes.find((r) => r.mark === 'R2')).id;
    const [plech] = c.ai.call<string[]>('dormerType.create', { name: 'Pultový – plech', roofTypeId: sheet });
    c.ai.call('dormer.update', { dormerId, typeId: plech });
    [d] = c.ai.call<DormerRow[]>('dormer.list', { dormerId });
    const roofPart = c.ai
      .call<{ id: string; typeId: string }[]>('roof.list', {})
      .find((r) => r.id === d?.parts['roof']);
    expect(roofPart?.typeId).toBe(sheet);
    c.ai.call('dormerType.update', { typeId: plech, roofTypeId: null });
    const again = c.ai
      .call<{ id: string; typeId: string }[]>('roof.list', {})
      .find((r) => r.id === d?.parts['roof']);
    expect(again?.typeId).toBe(typeId);
    c.ai.call('dormerType.delete', { typeId: must(t).id });
    expect(c.ai.call<TypeRow[]>('dormerType.list').map((x) => x.mark)).toEqual(['V2']);
  });

  it(`hlášení uživatele 2026-12-01 / vikýř v řezu: střecha vikýře na hřeben, pod hřebenem o, zadaným sklonem`, () => {
    const c = start();
    const typeId = must(
      c.ai.call<{ id: string; mark: string }[]>('roofType.list').find((t) => t.mark === 'R1'),
    ).id;
    const roofId = must(
      c.ai.call<string[]>('roof.create', {
        storeyId: c.storeyId,
        typeId,
        rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
        shape: 'gable',
        slope: 45,
        refOffset: 800,
      })[0],
    );
    const [dormerId] = c.ai.call<string[]>('dormer.create', {
      roofId,
      edge: 0,
      along: 5000,
      eaveDistance: 600,
    });
    const row = () => must(c.ai.call<(DormerRow & { slope: number })[]>('dormer.list', { dormerId })[0]);
    const onRidge = row().slope;
    expect(onRidge).toBeGreaterThan(15);
    c.ai.call('dormer.update', { dormerId, ridgeDrop: 500 });
    expect(row().slope).toBeLessThan(onRidge);
    c.ai.call('dormer.update', { dormerId, roofTo: 'slope', slope: 15 });
    expect(row().slope).toBe(15);
  });
});
