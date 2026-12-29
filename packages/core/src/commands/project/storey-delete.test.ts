// Smazání podlaží nesmí nechat v modelu sirotky (revize 06-1): počítá se všechno, co má `storeyId`,
// a odkazy na smazané podlaží ve 3D pohledech, výkazech a výškových kótách řezů se uklidí.
import { describe, expect, it } from 'vitest';
import { vec } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import { checkIntegrity } from '../../integrity/check.ts';
import { fixture, type Fixture } from '../../testing/fixture.ts';

function storeys(f: Fixture) {
  const add = (name: string, elevation: number) =>
    f.run('storey.create', { name, elevation, height: 3000 })[0] as Id;
  return { s2: add('2.NP', 3000), s3: add('3.NP', 6000) };
}

/** Smazání se musí odmítnout a model zůstat celý. */
function refused(f: Fixture, storeyId: Id, message: RegExp) {
  const r = f.editor.execute('storey.delete', { storeyId });
  expect(r.ok).toBe(false);
  if (!r.ok) expect(r.error.message).toMatch(message);
  expect(f.model.storeys[storeyId]).toBeTruthy();
  expect(checkIntegrity(f.model)).toEqual([]);
}

describe('revize 06-1: smazání podlaží nenechá sirotky', () => {
  it('revize 06-1: podlaží jen se schodištěm smazat nejde', () => {
    const f = fixture();
    const { s2 } = storeys(f);
    f.run('stair.createPreset', { storeyId: s2, shape: 'straight', origin: vec(900, 900), width: 1000 });
    refused(f, s2, /1 prvků/);
  });

  it('revize 06-1: podlaží jen se zábradlím, otvorem v desce, výškovou kótou nebo skupinou smazat nejde', () => {
    const f = fixture();
    const { s2, s3 } = storeys(f);
    const [rail] = f.run('railing.create', {
      storeyId: s2,
      segments: [{ kind: 'free', points: [vec(0, 0), vec(3000, 0)] }],
    });
    refused(f, s2, /1 prvků/);
    f.run('selection.delete', { railingIds: [rail] });
    // Deska na 3.NP, otvor v ní zapsaný na 2.NP (šachta přes podlaží).
    const typeId = Object.values(f.model.slabTypes)[0]?.id;
    const rect = { a: vec(0, 0), b: vec(6000, 4000) };
    const [slab] = f.run('slab.create', { storeyId: s3, typeId, rect, topOffset: 0 });
    const outline = [vec(1000, 1000), vec(2000, 1000), vec(2000, 2000), vec(1000, 2000)];
    const [hole] = f.run('slabOpening.create', { storeyId: s2, outline, slabIds: [slab] });
    refused(f, s2, /1 prvků/);
    f.run('selection.delete', { slabOpeningIds: [hole] });
    const [dim] = f.run('planLevelDim.create', { storeyId: s2, point: vec(500, 500) });
    refused(f, s2, /1 kót/);
    f.run('selection.delete', { levelDimIds: [dim] });
    // Skupina zapsaná na 2.NP s prvkem z 1.NP.
    const wall = f.line(vec(0, 8000), vec(4000, 8000));
    const [g] = f.run('group.create', { memberIds: [wall] });
    f.run('group.copyToStoreys', { groupId: g, storeyIds: [s2] });
    refused(f, s2, /prvků/);
  });

  it('revize 06-1: po smazání prázdného podlaží nezůstane odkaz ve 3D pohledu, výkazu ani výškové kótě řezu', () => {
    const f = fixture();
    const { s2, s3 } = storeys(f);
    const [view3d] = f.run('view3d.create', { name: 'Horní patra', storeyIds: [s2, s3] });
    const [only] = f.run('view3d.create', { name: 'Jen 2.NP', storeyIds: [s2] });
    const [schedule] = f.run('schedule.create', { name: 'Stěny 2.NP', source: 'walls' });
    f.run('schedule.update', { scheduleId: schedule, filter: { storeyIds: [s2, f.storeyId] } });
    const [section] = f.run('section.create', { start: vec(-1000, -500), end: vec(6000, 500) });
    const ref = { kind: 'storey', storeyId: s2 };
    const [level] = f.run('levelDim.create', { sectionId: section, ref, at: 500 });
    f.run('storey.delete', { storeyId: s2 });
    expect(f.model.storeys[s2]).toBeUndefined();
    expect(f.model.views3d[view3d as Id]?.storeyIds).toEqual([s3]);
    // Pohled jen na smazané podlaží ukáže zase všechna (prázdný seznam by neukázal nic).
    expect(f.model.views3d[only as Id]?.storeyIds).toBeNull();
    expect(f.model.schedules[schedule as Id]?.filter.storeyIds).toEqual([f.storeyId]);
    expect(f.model.levelDims[level as Id]).toBeUndefined();
    expect(checkIntegrity(f.model)).toEqual([]);
  });

  it('zkušební stavby 1-4: na prázdném podlaží hláška netvrdí, že na něm něco leží, ale řekne, co k němu sahá', () => {
    const f = fixture();
    const { s2 } = storeys(f);
    f.line(vec(0, 0), vec(5000, 0), {
      height: { baseStoreyId: f.storeyId, baseOffset: 0, top: { kind: 'storey', storeys: 1, offset: 0 } },
    });
    refused(f, s2, /^K podlaží 2\.NP sahá vršek 1 prvků z nižšího podlaží .*Nepřipojeno/);
    f.line(vec(0, 0), vec(5000, 0), { storeyId: s2 });
    refused(f, s2, /^Na podlaží 2\.NP je 1 prvků a 0 kót; .*\. K podlaží 2\.NP sahá vršek 1 prvků/);
  });
});
