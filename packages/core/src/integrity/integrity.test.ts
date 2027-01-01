import { beforeAll, describe, expect, it } from 'vitest';
import { sequentialIds } from '../ids/index.ts';
import { createEmptyProject } from '../model/create.ts';
import type { Model } from '../model/types.ts';
import { buildSample, findSample } from '../samples/index.ts';
import { allConnections } from '../wall/queries.ts';
import { aiClient } from '../testing/ai-client.ts';
import { checkIntegrity, integritySummary } from './check.ts';
import { RECORD_PARTS, SINGLE_PARTS } from './names.ts';
import type { IntegrityIssue } from './types.ts';

let house: Model;
beforeAll(() => {
  house = buildSample(findSample('dum')!, sequentialIds());
});

const first = <T>(rec: Readonly<Record<string, T>>, ok: (x: T) => boolean = () => true): T => {
  const hit = Object.values(rec).find(ok);
  if (!hit) throw new Error('V ukázce chybí očekávaný záznam');
  return hit;
};
const without = <T>(rec: Readonly<Record<string, T>>, id: string): Record<string, T> =>
  Object.fromEntries(Object.entries(rec).filter(([k]) => k !== id));
const kinds = (issues: readonly IntegrityIssue[]) => [...new Set(issues.map((i) => i.kind))].sort();
const about = (issues: readonly IntegrityIssue[], id: string) => issues.filter((i) => i.id === id);

describe('revize 41-1: kontrola celistvosti modelu', () => {
  it('revize 41-1: prázdný projekt a ukázkový dům jsou bez porušení', () => {
    expect(checkIntegrity(createEmptyProject(sequentialIds()))).toEqual([]);
    expect(checkIntegrity(house)).toEqual([]);
  });

  it('revize 41-1: seznam částí modelu v kontrole odpovídá prázdnému projektu', () => {
    const keys = Object.keys(createEmptyProject(sequentialIds())).sort();
    // Nepovinné části: pozemek s terénem (navrh-teren kap. 4) a prvky skryté sadou (view/set-hidden.ts).
    expect([...RECORD_PARTS, ...SINGLE_PARTS].sort()).toEqual([...keys, 'site', 'setHidden'].sort());
  });

  it('revize 41-1 / 06-1: schodiště na neexistujícím podlaží (sirotek po smazání podlaží)', () => {
    const stair = first(house.stairs);
    const issues = checkIntegrity({ ...house, storeys: without(house.storeys, stair.storeyId) });
    const mine = about(issues, stair.id);
    expect(mine.map((i) => i.field)).toEqual(expect.arrayContaining(['storeyId', 'height.baseStoreyId']));
    expect(mine[0]).toMatchObject({
      kind: 'dangling-ref',
      severity: 'error',
      part: 'stairs',
      target: { part: 'storeys', id: stair.storeyId },
    });
    expect(mine[0]?.message).toContain(`Schodiště ${stair.id}: podlaží ${stair.storeyId} neexistuje`);
  });

  it('revize 41-1: prvek s neexistujícím typem a otvor s neexistujícím hostitelem', () => {
    const wall = first(house.elements, (e) => e.category === 'wall');
    const noType = checkIntegrity({ ...house, wallTypes: without(house.wallTypes, wall.typeId) });
    expect(about(noType, wall.id)[0]).toMatchObject({ field: 'typeId', target: { part: 'wallTypes' } });
    const opening = first(house.openings);
    const noHost = checkIntegrity({ ...house, elements: without(house.elements, opening.hostId) });
    expect(about(noHost, opening.id)[0]).toMatchObject({ kind: 'dangling-ref', field: 'hostId' });
    const slab = first(house.elements, (e) => e.category === 'slab');
    const wrong = checkIntegrity({
      ...house,
      openings: { ...house.openings, [opening.id]: { ...opening, hostId: slab.id } },
    });
    expect(about(wrong, opening.id)[0]).toMatchObject({ kind: 'wrong-kind', field: 'hostId' });
  });

  it('revize 41-1 / 13-1: typ trámu a skladba s neexistujícím materiálem', () => {
    const beamType = first(house.beamTypes);
    const issues = checkIntegrity({ ...house, materials: without(house.materials, beamType.materialId) });
    expect(about(issues, beamType.id)[0]).toMatchObject({
      kind: 'dangling-ref',
      part: 'beamTypes',
      field: 'materialId',
      target: { part: 'materials', id: beamType.materialId },
    });
    expect(issues.every((i) => i.target?.id === beamType.materialId)).toBe(true);
  });

  it('revize 41-1: napojení stěn mířící do prázdna a kóta ke smazané stěně', () => {
    const rel = allConnections(house)[0]!;
    const gone = rel.related.wallId;
    const issues = checkIntegrity({ ...house, elements: without(house.elements, gone) });
    expect(about(issues, rel.id)[0]).toMatchObject({ part: 'relations', field: 'related.wallId' });
    expect(issues.every((i) => i.kind === 'dangling-ref' && i.target?.id === gone)).toBe(true);
  });

  it('revize 41-1 / 08-1: neexistující člen skupiny a prvek ve dvou skupinách', () => {
    const m = buildSample(findSample('skupiny')!, sequentialIds());
    expect(checkIntegrity(m)).toEqual([]);
    const g = first(m.groups, (x) => !m.groups[x.memberIds[0] ?? '']);
    const member = g.memberIds[0] ?? '';
    const ghost = { ...g, memberIds: [...g.memberIds, 'neni'] };
    expect(checkIntegrity({ ...m, groups: { ...m.groups, [g.id]: ghost } })).toMatchObject([
      { kind: 'dangling-ref', part: 'groups', id: g.id, target: { id: 'neni' } },
    ]);
    const twin = { ...g, id: 'dvojce', memberIds: [member] };
    const twice = checkIntegrity({ ...m, groups: { ...m.groups, dvojce: twin } });
    expect(twice.map((i) => i.kind)).toContain('duplicate-member');
  });

  it('navrh-skupina-sestava S2 (kontrola): kus sestavy ve skupině nesmí být zároveň přímým členem', () => {
    const m = buildSample(findSample('sestava-ve-skupine')!, sequentialIds());
    expect(checkIntegrity(m)).toEqual([]);
    const g = first(m.groups, (x) => x.memberIds.some((id) => m.furnitureAssemblies[id]));
    const a = m.furnitureAssemblies[g.memberIds.find((id) => m.furnitureAssemblies[id]) ?? ''];
    const piece = a?.memberIds[0] ?? '';
    const twice = { ...g, memberIds: [...g.memberIds, piece] };
    const issues = checkIntegrity({ ...m, groups: { ...m.groups, [g.id]: twice } });
    expect(issues.map((i) => i.kind)).toContain('duplicate-member');
  });

  it('revize 41-1: stejné id ve dvou částech modelu a klíč odlišný od id', () => {
    const wall = first(house.elements, (e) => e.category === 'wall');
    const room = first(house.rooms);
    const twice = checkIntegrity({
      ...house,
      rooms: { ...house.rooms, [wall.id]: { ...room, id: wall.id } },
    });
    expect(kinds(twice)).toEqual(['duplicate-id']);
    const moved = checkIntegrity({ ...house, rooms: { ...without(house.rooms, room.id), jinde: room } });
    expect(kinds(moved)).toContain('id-mismatch');
  });

  it('revize 41-1 / 07-1: zdvojený díl generátoru (kopie otvoru schodiště se stejným klíčem)', () => {
    const hole = first(house.slabOpenings, (o) => !!o.generator?.key?.startsWith('stair-hole:'));
    const copy = { ...hole, id: 'kopie' };
    const issues = checkIntegrity({ ...house, slabOpenings: { ...house.slabOpenings, kopie: copy } });
    expect(issues).toMatchObject([{ kind: 'duplicate-generated', id: 'kopie', target: { id: hole.id } }]);
    const orphan = { ...hole, generator: { generatorId: 'neni', locked: false, key: 'x' } };
    const lost = checkIntegrity({ ...house, slabOpenings: { ...house.slabOpenings, [hole.id]: orphan } });
    expect(lost).toMatchObject([{ kind: 'dangling-ref', field: 'generator.generatorId' }]);
  });

  it('revize 41-1 / 16-1: dvě okna se stejným označením', () => {
    const win = first(house.openings, (o) => !!o.fill);
    const other = first(house.openings, (o) => !!o.fill && o.id !== win.id);
    const tagged = (o: typeof win) => ({ ...o, fill: { ...o.fill!, tag: 'O77' } });
    const openings = { ...house.openings, [win.id]: tagged(win), [other.id]: tagged(other) };
    expect(checkIntegrity({ ...house, openings })).toMatchObject([{ kind: 'duplicate-tag' }]);
  });

  it('revize 41-1 / 02-2: nečíslo v souřadnici', () => {
    const room = first(house.rooms);
    const bad = { ...room, seed: { x: NaN, y: Infinity } };
    const issues = checkIntegrity({ ...house, rooms: { ...house.rooms, [room.id]: bad } });
    expect(issues.map((i) => [i.kind, i.field])).toEqual([
      ['not-a-number', 'seed.x'],
      ['not-a-number', 'seed.y'],
    ]);
  });

  it('revize 41-1 / 02-1: chybějící část modelu a poškozený záznam kontrolu neshodí', () => {
    const { stairs: _s, display: _d, ...rest } = house;
    const issues = checkIntegrity(rest as unknown as Model);
    expect(issues.filter((i) => i.kind === 'missing-part').map((i) => i.part)).toEqual(['stairs', 'display']);
    const wall = first(house.elements, (e) => e.category === 'wall');
    const broken = { ...house.elements, [wall.id]: { id: wall.id, category: 'wall' } };
    const bad = checkIntegrity({ ...house, elements: broken } as unknown as Model);
    expect(about(bad, wall.id)[0]).toMatchObject({ kind: 'malformed', part: 'elements' });
  });

  it('revize 41-1 / 08-2: zbytek po smazaném prvku v pohledu je jen varování', () => {
    const view = first(house.views);
    const views = { ...house.views, [view.id]: { ...view, hiddenElements: ['smazany'] } };
    const issues = checkIntegrity({ ...house, views });
    expect(issues).toMatchObject([{ kind: 'stale-ref', severity: 'warning', field: 'hiddenElements' }]);
    expect(checkIntegrity({ ...house, views }, { errorsOnly: true })).toEqual([]);
  });

  it('revize 41-1: kontrola model nemění a souhrn je česky', () => {
    const before = JSON.stringify(house);
    const stair = first(house.stairs);
    const issues = checkIntegrity({ ...house, stairTypes: {} });
    expect(JSON.stringify(house)).toBe(before);
    expect(integritySummary([])).toBe('Model je v pořádku');
    expect(integritySummary(issues, 1)).toMatch(/^Kontrola modelu: \d+ chyb, 0 varování\n• /);
    expect(about(issues, stair.id)[0]?.message).toContain('typ schodiště');
  });
});

describe('revize 41-1: dotaz model.integrity pro AI', () => {
  it('revize 41-1: dotaz je v registru, vrací ok a seznam porušení jako čistý JSON', () => {
    const ai = aiClient();
    expect(ai.tools.find((t) => t.name === 'model.integrity')?.readOnly).toBe(true);
    const r = ai.call<{ ok: boolean; errors: number; warnings: number; issues: unknown[] }>(
      'model.integrity',
    );
    expect(r).toEqual({ ok: true, errors: 0, warnings: 0, issues: [] });
    expect(ai.call<{ ok: boolean }>('model.integrity', { errorsOnly: true }).ok).toBe(true);
    expect(ai.raw('model.integrity', { neco: 1 }).error?.code).toBe('invalid-params');
  });
});
