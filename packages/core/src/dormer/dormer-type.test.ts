import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { Editor } from '../commands/editor.ts';
import { sequentialIds } from '../ids/index.ts';
import { checkIntegrity } from '../integrity/check.ts';
import { createEmptyProject } from '../model/create.ts';
import type { Model } from '../model/types.ts';
import type { Wall } from '../wall/types.ts';
import { connectionsOf } from '../wall/queries.ts';
import { DEFAULT_DORMER_TYPE } from './dormer-type.ts';
import { projectV60toV61 } from './project.ts';

const P = 'navrh-vikyre / etapa 1';

function setup(knee = false) {
  const newId = sequentialIds();
  const e = new Editor(createEmptyProject(newId), { registry: createCoreRegistry(), newId });
  const storeyId = Object.keys(e.model.storeys)[0] as string;
  const run = (name: string, p: Record<string, unknown>) => {
    const r = e.execute(name, p);
    if (!r.ok) throw new Error(r.error.message);
    return r.created ?? [];
  };
  const typeId = Object.values(e.model.roofTypes).find((t) => t.mark === 'R1')?.id;
  const rect = { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } };
  const [roofId = ''] = run('roof.create', {
    storeyId,
    typeId,
    rect,
    shape: 'gable',
    slope: 45,
    refOffset: 800,
  });
  const kneeId = knee
    ? (run('wall.create', {
        storeyId,
        typeId: Object.keys(e.model.wallTypes)[0],
        path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 10000, y: 0 } },
        height: { baseStoreyId: storeyId, baseOffset: 0, top: { kind: 'height', value: 800 } },
      })[0] ?? '')
    : '';
  return { e, run, roofId, kneeId };
}

const partsOf = (m: Model, id: string) =>
  Object.fromEntries(
    Object.values(m.elements)
      .filter((x) => x.generator?.generatorId === id)
      .map((x) => [x.generator?.key, x]),
  );

describe(`${P}: typ vikýře`, () => {
  it(`${P}: první vikýř zkopíruje výchozí typ „Pultový – dřevěná rámová stěna“ (skladba podle české praxe)`, () => {
    const { e, run, roofId } = setup();
    const [id = ''] = run('dormer.create', { roofId, edge: 0, along: 5000, eaveDistance: 600 });
    const types = Object.values(e.model.dormerTypes);
    expect(types.map((t) => [t.name, t.mark, t.roofTypeId])).toEqual([
      [DEFAULT_DORMER_TYPE.name, 'V1', null],
    ]);
    const t = types[0];
    expect(e.model.dormers[id]?.settings.typeId).toBe(t?.id);
    const wall = e.model.wallTypes[t?.frontWallTypeId ?? ''];
    const names = wall?.bands[0]?.layers.map((l) => e.model.materials[l.materialId]?.name);
    expect(names).toEqual([
      'Sádrokarton',
      'Parozábrana',
      'Minerální vata',
      'Dřevo',
      'Tepelná izolace EPS',
      'Omítka',
    ]);
    // Střecha bez typu = skladba hlavní střechy.
    const p = partsOf(e.model, id);
    expect(p['roof']?.typeId).toBe(e.model.elements[roofId]?.typeId);
    // Druhý vikýř typ nekopíruje znovu.
    run('dormer.create', { roofId, edge: 0, along: 2000, eaveDistance: 600, width: 1600 });
    expect(Object.keys(e.model.dormerTypes)).toHaveLength(1);
  });

  it(`${P}: čelo a bočnice mají uložené napojení rohů (vrstvy v rohu podle priorit)`, () => {
    const { e, run, roofId } = setup();
    const [id = ''] = run('dormer.create', { roofId, edge: 0, along: 5000, eaveDistance: 600 });
    const p = partsOf(e.model, id);
    const rels = connectionsOf(e.model, p['front']?.id ?? '');
    expect(rels.map((r) => [r.relating.at, r.related.wallId, r.related.at]).sort()).toEqual(
      [
        ['ATEND', p['cheekB']?.id, 'ATSTART'],
        ['ATSTART', p['cheekA']?.id, 'ATEND'],
      ].sort(),
    );
    // Referenční čáry se potkají ve vnějším rohu.
    const front = p['front'] as Wall;
    const cheekA = p['cheekA'] as Wall;
    expect(cheekA.path.end.x).toBeCloseTo(front.path.start.x, 1);
    expect(cheekA.path.end.y).toBeCloseTo(front.path.start.y, 1);
    // Přepočet napojení nezdvojí, smazání vikýře je odebere.
    run('dormer.update', { dormerId: id, width: 3000 });
    expect(connectionsOf(e.model, front.id)).toHaveLength(2);
    run('dormer.delete', { dormerIds: [id] });
    expect(Object.keys(e.model.relations)).toHaveLength(0);
  });

  it(`${P}: změna typu přestaví všechny vikýře typu (jiná skladba bočnic, střecha R2)`, () => {
    const { e, run, roofId } = setup();
    const [a = ''] = run('dormer.create', { roofId, edge: 0, along: 3000, eaveDistance: 600, width: 1800 });
    const [b = ''] = run('dormer.create', { roofId, edge: 0, along: 7000, eaveDistance: 600, width: 1800 });
    const typeId = e.model.dormers[a]?.settings.typeId ?? '';
    const other = Object.values(e.model.wallTypes)[0]?.id ?? '';
    const r2 = Object.values(e.model.roofTypes).find((t) => t.mark === 'R2')?.id ?? '';
    const frontType = partsOf(e.model, a)['front']?.typeId;
    run('dormerType.update', { typeId, cheekWallTypeId: other, roofTypeId: r2 });
    for (const id of [a, b]) {
      const p = partsOf(e.model, id);
      expect(p['cheekA']?.typeId).toBe(other);
      expect(p['cheekB']?.typeId).toBe(other);
      expect(p['front']?.typeId).toBe(frontType);
      expect(p['roof']?.typeId).toBe(r2);
    }
    expect(() => run('dormerType.delete', { typeId })).toThrow(/používá 2/);
    const [copy = ''] = run('dormerType.duplicate', { typeId });
    expect(e.model.dormerTypes[copy]?.mark).toBe('V2');
    run('dormer.update', { dormerId: b, typeId: copy });
    run('dormerType.update', { typeId: copy, roofTypeId: null });
    expect(partsOf(e.model, b)['roof']?.typeId).toBe(e.model.elements[roofId]?.typeId);
    expect(partsOf(e.model, a)['roof']?.typeId).toBe(r2);
  });

  it(`${P}: dormerType.create bez stěn = rámová stěna vikýře, neexistující typ stěny chyba`, () => {
    const { e, run } = setup();
    const [id = ''] = run('dormerType.create', { name: 'Vikýř u ulice' });
    const t = e.model.dormerTypes[id];
    expect(t?.mark).toBe('V1');
    expect(e.model.wallTypes[t?.frontWallTypeId ?? '']?.name).toBe('Rámová stěna vikýře 260');
    expect(() => run('dormerType.create', { frontWallTypeId: 'x', cheekWallTypeId: 'x' })).toThrow();
  });
});

describe(`${P}: přerušení nadezdívky pod čelem v líci fasády`, () => {
  it(`${P}: nadezdívka pod čelem dostane otvor v šířce vikýře; posun vikýře ho posune, smazání odebere`, () => {
    const { e, run, roofId, kneeId } = setup(true);
    const [id = ''] = run('dormer.create', {
      roofId,
      edge: 0,
      along: 5000,
      front: 'facade',
      eaveDistance: 0,
      width: 3000,
      frontHeight: 2600,
      window: false,
    });
    const gaps = () => Object.values(e.model.openings).filter((o) => o.hostId === kneeId);
    expect(gaps().map((o) => [o.offset, o.width, o.sill, o.fill])).toEqual([[3500, 3000, 0, undefined]]);
    expect(gaps()[0]?.height).toBeGreaterThanOrEqual(800);
    run('dormer.update', { dormerId: id, along: 4000 });
    expect(gaps().map((o) => o.offset)).toEqual([2500]);
    run('dormer.update', { dormerId: id, front: 'roof', eaveDistance: 800, frontHeight: 1500 });
    expect(gaps()).toHaveLength(0);
    run('dormer.update', { dormerId: id, front: 'facade', eaveDistance: 0, frontHeight: 2600 });
    expect(gaps()).toHaveLength(1);
    run('dormer.delete', { dormerIds: [id] });
    expect(gaps()).toHaveLength(0);
  });

  it(`${P}: smazaný otvor se znovu nevytvoří, odpojený vikýř otvor ponechá jako běžný`, () => {
    const { e, run, roofId, kneeId } = setup(true);
    const p = {
      roofId,
      edge: 0,
      along: 5000,
      front: 'facade',
      eaveDistance: 0,
      frontHeight: 2600,
      window: false,
    };
    const [id = ''] = run('dormer.create', p);
    const gap = Object.values(e.model.openings).find((o) => o.hostId === kneeId);
    run('opening.delete', { openingIds: [gap?.id] });
    run('dormer.update', { dormerId: id, width: 2000 });
    expect(Object.values(e.model.openings).filter((o) => o.hostId === kneeId)).toHaveLength(0);
    const [id2 = ''] = run('dormer.create', { ...p, along: 2000, width: 1600 });
    run('dormer.detach', { dormerIds: [id2] });
    const kept = Object.values(e.model.openings).filter((o) => o.hostId === kneeId);
    expect(kept).toHaveLength(1);
    expect(kept[0]?.generator).toBeUndefined();
  });

  it(`${P}: migrace 60 → 61 – skladby dílů se přesunou do typu vikýře (stejná dvojice = jeden typ)`, () => {
    const s = { front: 'roof', width: 2000, wallTypeId: 'w1', roofTypeId: 'r1', kind: 'shed' };
    const out = projectV60toV61({
      dormers: {
        a: { id: 'a', settings: s },
        b: { id: 'b', settings: s },
        c: { id: 'c', settings: { ...s, roofTypeId: 'r2' } },
      },
    }) as {
      dormers: Record<string, { settings: Record<string, unknown> }>;
      dormerTypes: Record<string, unknown>;
    };
    expect(Object.keys(out.dormerTypes)).toEqual(['dormer-type-a', 'dormer-type-c']);
    expect(out.dormers['b']?.settings).toEqual({ front: 'roof', width: 2000, typeId: 'dormer-type-a' });
    expect(out.dormerTypes['dormer-type-c']).toMatchObject({
      mark: 'V2',
      frontWallTypeId: 'w1',
      roofTypeId: 'r2',
    });
    expect(projectV60toV61(out)).toEqual(out);
  });
});

describe('revize 2026-12-24 / RD-49: ponechaný díl vikýře', () => {
  it.each(['dormer.delete', 'selection.delete'])(
    'RD-49: %s – ručně upravená bočnice zůstane, ale už se nedrží střechy vikýře, která zmizela',
    (command) => {
      const { e, run, roofId } = setup();
      const [id = ''] = run('dormer.create', { roofId, edge: 0, along: 5000, eaveDistance: 600 });
      const cheek = partsOf(e.model, id)['cheekA'] as Wall;
      expect(cheek.roofAttach).toBeDefined();
      run('wall.setCoping', { wallIds: [cheek.id], coping: {} });
      run(
        command,
        command === 'dormer.delete' ? { dormerIds: [id], keepLocked: true } : { roofIds: [roofId] },
      );
      const kept = e.model.elements[cheek.id] as Wall;
      expect(kept.generator).toBeUndefined();
      expect(kept.roofAttach).toBeUndefined();
      expect(checkIntegrity(e.model)).toEqual([]);
    },
  );
});
