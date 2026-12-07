// Skladby a díly schodiště (navrh-schodiste-ai-2-rozhodnuti C6, C7, bod 5–7 uživatele; etapa K2).
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';
import { allStairs, stairGeometry } from '../geometry.ts';
import { stairSolids, type StairSolid } from '../solids.ts';
import { STAIR_ASSEMBLY_LIBRARY } from './library.ts';

const C7 = 'navrh-schodiste-ai-2-rozhodnuti C7';
const C6 = 'navrh-schodiste-ai-2-rozhodnuti C6';

type F = Fixture & { id: string };

function stair(shape = 'straight'): F {
  const f = fixture();
  f.run('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
  const [id = ''] = f.run('stair.createPreset', { storeyId: f.storeyId, shape, origin: vec(0, 0) });
  return Object.assign(f, { id });
}

const geo = (f: F) => {
  const g = stairGeometry(
    f.model,
    allStairs(f.model).find((s) => s.id === f.id)!,
  );
  if (typeof g === 'string') throw new Error(g);
  return g;
};
const solids = (f: F) => stairSolids(geo(f));
const of = (list: StairSolid[], part: string) => list.filter((s) => s.partId === part);
const zs = (list: StairSolid[]) => list.flatMap((s) => s.faces.flat().map((p) => p.z));
const minZ = (list: StairSolid[]) => Math.min(...zs(list));
const maxZ = (list: StairSolid[]) => Math.max(...zs(list));
const mat = (f: F, key: string) => Object.values(f.model.materials).find((m) => m.source?.itemId === key)?.id;

describe(`${C7}: knihovna skladeb`, () => {
  it(`${C7}, navrh 2.7 (K4b): čtyři skladby – ŽB deska, s obkladem, dvě bočnice, dva středové pásy – a vřetenové`, () => {
    expect(STAIR_ASSEMBLY_LIBRARY.map((a) => a.key)).toEqual([
      'zb-deska',
      'zb-deska-obklad',
      'bocnice',
      'stredove-pasy',
      'vretenove',
    ]);
  });

  it(`${C7}: skladba z knihovny přepíše typ – název podle skladby, konstrukce odvozená`, () => {
    const f = stair();
    f.run('stair.setAssembly', { stairId: f.id, from: 'stredove-pasy' });
    const t = geo(f).type;
    expect(t.name).toBe('Dva středové pásy se stupnicemi 170/290');
    expect(t.structure).toBe('carriage');
    expect(t.assembly?.parts.map((p) => p.id)).toEqual(['stringer', 'tread']);
  });
});

describe(`${C7}: monolitická deska (bod 5 – tloušťka desky, tvar spodku)`, () => {
  it(`${C7}: ŽB deska – těleso na každém stupni, podesta deskou, nic jiného`, () => {
    const f = stair('straight-landing');
    f.run('stair.setAssembly', { stairId: f.id, from: 'zb-deska' });
    const all = solids(f);
    expect(all.every((s) => s.partId === 'body')).toBe(true);
    const treads = geo(f).layout.runs.reduce((a, r) => a + r.treads, 0);
    expect(all.filter((s) => /^run:\d+:body:\d+$/.test(s.key))).toHaveLength(treads);
    expect(all.some((s) => s.key.startsWith('landing:1'))).toBe(true);
  });

  it(`${C7}: tloušťka desky se měří kolmo od kořenů stupňů (Revit Structural depth), ne od hran`, () => {
    const f = stair();
    f.run('stair.setAssembly', { stairId: f.id, from: 'zb-deska' });
    const run = geo(f).layout.runs[0]!;
    // Nejnižší bod průřezu stupně 8 je pod kořenem stupně 7 (přední hrana stupně 8, úroveň stupnice 7).
    const z7 = geo(f).layout.treads.filter((t) => t.run === 0)[6]!.z;
    const t = 150 / Math.cos(Math.atan2(run.rise, run.going));
    expect(minZ(solids(f).filter((s) => s.key === 'run:1:body:8'))).toBeCloseTo(z7 - t, 3);
  });

  it(`${C7}: tloušťka desky 200 místo 150 – spodek desky je níž`, () => {
    const f = stair();
    f.run('stair.setAssembly', { stairId: f.id, from: 'zb-deska' });
    const step = (l: StairSolid[]) => minZ(l.filter((s) => s.key === 'run:1:body:8'));
    const thin = step(solids(f));
    f.run('stair.setPart', { stairId: f.id, part: 'body', thickness: 200 });
    expect(step(solids(f))).toBeLessThan(thin - 40);
  });

  it(`${C7}: spodek zubatý (lomenice) – dva kusy na stupeň; vodorovný – všechny stupně až na podlahu`, () => {
    const f = stair();
    f.run('stair.setAssembly', {
      stairId: f.id,
      from: 'zb-deska',
      parts: [{ part: 'body', bottom: 'stepped' }],
    });
    expect(solids(f).filter((s) => s.key === 'run:1:body:5:2')).toHaveLength(1);
    f.run('stair.setPart', { stairId: f.id, part: 'body', bottom: 'horizontal' });
    const all = solids(f).filter((s) => /^run:1:body:\d+$/.test(s.key));
    expect(all.every((s) => Math.abs(minZ([s]) - geo(f).bottom) < 0.01)).toBe(true);
  });
});

describe(`${C7}: monolit s dřevěným obkladem (bod 6 – upravitelné zvlášť)`, () => {
  it(`${C7}: deska je pod stupnicí o její tloušťku níž, stupnice nahoře na úrovni kostry, podstupnice před deskou`, () => {
    const f = stair();
    f.run('stair.setAssembly', { stairId: f.id, from: 'zb-deska-obklad' });
    const all = solids(f);
    const z3 = geo(f).layout.treads.filter((t) => t.run === 0)[2]!.z;
    expect(maxZ(all.filter((s) => s.key === 'run:1:body:3'))).toBeCloseTo(z3 - 40, 3);
    expect(maxZ(all.filter((s) => s.key === 'run:1:tread:3'))).toBeCloseTo(z3, 3);
    expect(of(all, 'riser').length).toBeGreaterThan(10);
  });

  it(`${C7}: změna obkladu nemění materiál desky, změna desky nemění obklad`, () => {
    const f = stair();
    f.run('stair.setAssembly', { stairId: f.id, from: 'zb-deska-obklad' });
    const steel = mat(f, 'steel');
    f.run('stair.setPart', { stairId: f.id, part: 'tread', materialId: steel, thickness: 30 });
    const all = solids(f);
    expect(of(all, 'tread').every((s) => s.materialId === steel)).toBe(true);
    expect(of(all, 'body').every((s) => s.materialId === mat(f, 'reinforced-concrete'))).toBe(true);
    const z3 = geo(f).layout.treads.filter((t) => t.run === 0)[2]!.z;
    expect(maxZ(all.filter((s) => s.key === 'run:1:body:3'))).toBeCloseTo(z3 - 30, 3);
  });
});

describe(`${C7}: schodnice – boční a středové pásy (bod 5)`, () => {
  it(`${C7}: dvě bočnice – stupnice jen mezi vnitřními líci`, () => {
    const f = stair();
    f.run('stair.setAssembly', { stairId: f.id, from: 'bocnice' });
    const q = f.editor.query('stair.parts', { stairId: f.id });
    const c = (q.ok ? q.data : null) as { parts: { id: string; lines?: number }[] };
    expect(c.parts.find((p) => p.id === 'stringer')?.lines).toBe(2);
    expect(of(solids(f), 'riser')).toHaveLength(0);
    // Boční poloha vrcholů stupnic od osy ramene: nejvýš polovina šířky − bočnice 60.
    const run = geo(f).layout.runs[0]!;
    const lat = (p: { x: number; y: number }) =>
      Math.abs((p.x - run.start.x) * -run.dir.y + (p.y - run.start.y) * run.dir.x);
    const most = Math.max(...of(solids(f), 'tread').flatMap((s) => s.faces.flat().map(lat)));
    expect(most).toBeCloseTo(run.width / 2 - 60, 3);
  });

  it(`${C7}: středové pásy – počet a odsazení od okrajů platí (tři pásy, odsazení 100)`, () => {
    const f = stair();
    f.run('stair.setAssembly', {
      stairId: f.id,
      from: 'stredove-pasy',
      parts: [{ part: 'stringer', count: 3, offset: 100 }],
    });
    const keys = new Set(of(solids(f), 'stringer').map((s) => s.key.split(':').slice(0, 4).join(':')));
    expect([...keys].sort()).toEqual(['run:1:stringer:1', 'run:1:stringer:2', 'run:1:stringer:3']);
  });
});

describe(`${C6}: zakončení nosných dílů dole a nahoře`, () => {
  it(`${C6}: dole uložení na nosnou desku 120 pod podlahou – těleso sahá na nosnou úroveň, dosedací plocha 300`, () => {
    const f = stair();
    f.run('stair.setAssembly', {
      stairId: f.id,
      from: 'zb-deska',
      parts: [{ part: 'body', foot: { shape: 'horizontal', depth: 120, length: 300 } }],
    });
    const foot = solids(f).filter((s) => s.key.startsWith('run:1:body:foot'));
    expect(foot).toHaveLength(1);
    expect(minZ(foot)).toBeCloseTo(geo(f).bottom - 120, 3);
  });

  it(`${C6}: ozub dole – nos před nástupem pod nosnou úrovní; do líce – nic navíc`, () => {
    const f = stair();
    f.run('stair.setAssembly', {
      stairId: f.id,
      from: 'zb-deska',
      parts: [{ part: 'body', foot: { shape: 'notch', depth: 100, length: 200 } }],
    });
    const nib = solids(f).filter((s) => s.key.startsWith('run:1:body:foot'));
    expect(maxZ(nib)).toBeCloseTo(geo(f).bottom - 100, 3);
    f.run('stair.setPart', { stairId: f.id, part: 'body', foot: { shape: 'vertical' } });
    expect(solids(f).filter((s) => s.key.startsWith('run:1:body:foot'))).toHaveLength(0);
  });

  it(`${C6}: nahoře uložení pásu na stropní desku v tloušťce podlahy (nosná na nosnou)`, () => {
    const f = stair();
    f.run('stair.setAssembly', {
      stairId: f.id,
      from: 'stredove-pasy',
      parts: [{ part: 'stringer', head: { depth: 100, length: 150 } }],
    });
    const head = solids(f).filter((s) => /stringer:1:head/.test(s.key));
    expect(minZ(head)).toBeCloseTo(geo(f).top - 100, 3);
    expect(maxZ(head)).toBeCloseTo(geo(f).top - 40, 3);
  });
});

describe(`${C7}: úprava dílů příkazem`, () => {
  it(`${C7}: sdílený typ se zkopíruje – druhé schodiště zůstane monolitické`, () => {
    const f = stair();
    const [other = ''] = f.run('stair.createPreset', {
      storeyId: f.storeyId,
      shape: 'straight',
      origin: vec(5000, 0),
    });
    const before = f.model.stairs[other]!.typeId;
    f.run('stair.setAssembly', { stairId: f.id, from: 'zb-deska-obklad' });
    expect(f.model.stairs[f.id]!.typeId).not.toBe(before);
    expect(f.model.stairTypes[before]!.assembly ?? null).toBeNull();
  });

  it(`${C7}: pole, které druh dílu nemá, a neznámý díl příkaz odmítne; delete a from none`, () => {
    const f = stair();
    f.run('stair.setAssembly', { stairId: f.id, from: 'zb-deska' });
    expect(f.editor.execute('stair.setPart', { stairId: f.id, part: 'body', nosing: 20 }).ok).toBe(false);
    expect(f.editor.execute('stair.setPart', { stairId: f.id, part: 'x', thickness: 20 }).ok).toBe(false);
    f.run('stair.setPart', { stairId: f.id, part: 'kryt', kind: 'tread', thickness: 30 });
    expect(of(solids(f), 'kryt').length).toBeGreaterThan(0);
    f.run('stair.setPart', { stairId: f.id, part: 'kryt', delete: true });
    expect(of(solids(f), 'kryt')).toHaveLength(0);
    f.run('stair.setAssembly', { stairId: f.id, from: 'none' });
    expect(solids(f).every((s) => s.partId === undefined)).toBe(true);
  });
});
