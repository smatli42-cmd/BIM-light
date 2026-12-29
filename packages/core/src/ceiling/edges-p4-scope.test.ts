// Tvary hran podhledu, etapa P4: volba jedné stěny, celá hranice × úsek a kontroly kaslíků.
import { describe, expect, it } from 'vitest';
import type { Id } from '../ids/index.ts';
import { ceilingIssues } from './check.ts';
import { vec } from '../geometry/index.ts';
import { ceilingSummary } from './summary.ts';
import { flat, living } from './testing.ts';

const P = 'navrh-podhledy P4';

describe(`${P}: volba stěny`, () => {
  it(`${P}: jediná strana stěny se neukládá, volba jedné stěny přebije všechny a zatmelení ji vrátí`, () => {
    const t = living();
    const set = (p: Record<string, unknown>) =>
      t.f.run('ceiling.setWallEdge', { ceilingId: t.ceilingId, ...p });
    const uses = () => t.s().ceiling.wallEdges ?? [];
    const side = t.sum().wallEdges.find((e) => e.wallId === t.walls[3])?.side;
    set({ wallId: t.walls[3], side, edge: 'gap' });
    expect(uses()).toEqual([{ wallId: t.walls[3], edgeTypeId: expect.any(String) }]);
    set({ wallId: t.walls[3], side, edge: 'fixed' });
    expect(t.s().ceiling.wallEdges).toBeUndefined();
    set({ edge: 'gap' });
    set({ wallId: t.walls[3], edge: 'fixed' });
    expect(uses()).toHaveLength(2);
    const kinds = t.sum().wallEdges.map((e) => e.type.kind);
    expect(kinds.sort()).toEqual(['fixed', 'gap', 'gap', 'gap']);
  });
});

describe(`${P}: celá hranice a jeden úsek`, () => {
  const at = vec(1900, 1850);
  const kinds = (t: ReturnType<typeof living>) =>
    t
      .sum()
      .edges.filter((e) => e.lower.id === t.island)
      .map((e) => [e.type.kind, Math.round(e.length)]);

  it(`${P}: výjimka platí pro jeden úsek, jde s posunutým ostrůvkem a celá hranice ji smaže`, () => {
    const t = living();
    const ref = { ceilingId: t.ceilingId, a: t.island, b: 'base' };
    t.f.run('ceiling.setEdge', { ...ref, edge: 'straight', at });
    expect(kinds(t).sort()).toEqual([
      ['led', 3600],
      ['straight', 1800],
    ]);
    t.f.run('ceiling.moveLevel', { ceilingId: t.ceilingId, levelId: t.island, vector: { x: 1700, y: 0 } });
    expect(kinds(t).sort()).toEqual([
      ['led', 3600],
      ['straight', 1800],
    ]);
    t.f.run('ceiling.setEdge', { ...ref, edge: 'sloped', at: vec(3600, 1850) });
    expect(t.s().ceiling.edges?.filter((u) => u.at)).toHaveLength(1);
    t.f.run('ceiling.setEdge', { ...ref, edge: 'round' });
    expect(kinds(t)).toEqual([['round', 5400]]);
  });

  it(`${P}: smazaná úroveň vezme i volbu své hrany, smazaný druh se vrátí na rovné čelo`, () => {
    const t = living();
    t.f.run('ceiling.deleteLevel', { ceilingId: t.ceilingId, levelId: t.island });
    expect(t.s().ceiling.edges).toHaveLength(1);
    const led = Object.values(t.f.model.ceilingEdgeTypes).find((x) => x.kind === 'led');
    t.f.run('ceilingEdgeType.delete', { edgeTypeId: led?.id });
    expect(t.s().ceiling.edges).toBeUndefined();
    expect(t.sum().ledLength).toBe(0);
  });
});

describe(`${P}: kontroly`, () => {
  it(`${P}: záclonový kaslík před oknem vyřeší podhled níž než nadpraží`, () => {
    const t = flat();
    const wallId = t.walls[3];
    t.f.run('opening.create', { wallId, offset: 1500, width: 1500, height: 1550, sill: 900 });
    const ceilingId = t.add({ clearHeight: 2400 });
    const kinds = () => ceilingSummary(t.f.model, t.ceiling(ceilingId)).issues.map((i) => i.kind);
    expect(kinds()).toContain('opening');
    t.f.run('ceiling.setWallEdge', { ceilingId, wallId, edge: 'curtain' });
    expect(kinds()).not.toContain('opening');
  });

  it(`${P}: mezera nad kaslíkem pod 100 mm a kaslík hlubší než úroveň se hlásí`, () => {
    const t = living();
    const texts = () => t.sum().issues.map((i) => i.message);
    expect(texts().filter((x) => x.includes('kaslík'))).toEqual([]);
    t.f.run('ceiling.updateLevel', { ceilingId: t.ceilingId, levelId: t.band, clearHeight: 2560 });
    expect(texts()).toContain('Mezera nad kaslíkem je 60 mm. Pod 100 mm bude světlo jen úzký pruh.');
    const led = Object.values(t.f.model.ceilingEdgeTypes).find((x) => x.kind === 'led');
    t.f.run('ceilingEdgeType.update', { edgeTypeId: led?.id, width: 500 });
    const narrow = t.sum().issues.find((i) => i.kind === 'narrow')?.message ?? '';
    const names = t.s().levels.map((l) => l.name);
    expect(narrow).toMatch(/: kaslík je hlubší, než je úroveň široká\. Zmenšete jeho šířku\.$/);
    expect(names).toContain(narrow.split(': kaslík')[0]);
  });
});

describe(`${P}: ukončení drží na rozdělené a sloučené stěně (kontrola rozdílu P4)`, () => {
  const south = (t: ReturnType<typeof living>) =>
    t
      .sum()
      .wallEdges.filter((e) => e.type.kind === 'curtain')
      .reduce((sum, e) => sum + e.length, 0);

  it(`${P}: rozdělená stěna má záclonový kaslík na obou částech, sloučená ho má celý`, () => {
    const t = living();
    const wallId = t.walls[3] as Id;
    const [part = ''] = t.f.run('wall.split', { wallId, point: vec(3000, 0) });
    expect(t.s().ceiling.wallEdges?.map((u) => u.wallId)).toEqual([wallId, part]);
    expect(south(t)).toBeCloseTo(7200, 0);
    // Kaslík jen na druhé části: sloučením přejde na zbylou stěnu.
    t.f.run('ceiling.setWallEdge', { ceilingId: t.ceilingId, wallId, edge: 'fixed' });
    expect(t.s().ceiling.wallEdges?.map((u) => u.wallId)).toEqual([part]);
    const w = t.f.model.elements[wallId];
    const at = w?.category === 'wall' && w.path.end.x > 2900 && w.path.end.x < 3100 ? 'end' : 'start';
    t.f.run('wall.deleteNode', { wallId, end: at });
    expect(t.s().ceiling.wallEdges?.map((u) => u.wallId)).toEqual([wallId]);
    expect(south(t)).toBeCloseTo(7200, 0);
  });

  it(`${P}: příkaz jinde v domě podhled s výjimkou úseku nemění`, () => {
    const t = living();
    t.f.run('ceiling.setEdge', {
      ...{ ceilingId: t.ceilingId, a: t.island, b: 'base', edge: 'sloped', at: vec(1900, 1850) },
    });
    const before = t.s().ceiling;
    t.f.run('wall.create', {
      ...{ storeyId: t.f.storeyId, typeId: Object.keys(t.f.model.wallTypes)[0] },
      path: { kind: 'line', start: vec(20000, 0), end: vec(24000, 0) },
    });
    expect(t.f.model.ceilings[t.ceilingId]).toBe(before);
  });

  it(`${P}: LED kaslík širší než pás po obvodu se hlásí`, () => {
    const t = living();
    // Bez kaslíku u oken a bez LED na ostrůvku: za krčkem pásu je jen stěna.
    t.f.run('ceiling.setWallEdge', { ceilingId: t.ceilingId, edge: 'fixed' });
    t.f.run('ceiling.setEdge', { ceilingId: t.ceilingId, a: t.island, b: 'base', edge: 'straight' });
    const kinds = () => ceilingIssues(t.f.model, t.s()).map((i) => i.kind);
    t.f.run('ceiling.updateLevel', { ceilingId: t.ceilingId, levelId: t.band, width: 300 });
    expect(kinds()).not.toContain('narrow');
    const led = Object.values(t.f.model.ceilingEdgeTypes).find((x) => x.kind === 'led');
    t.f.run('ceilingEdgeType.update', { edgeTypeId: led?.id, width: 400 });
    expect(kinds()).toContain('narrow');
  });
});
