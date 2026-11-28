// AI scénář krovu S4a (zadání koordinátora 2026-11-28): zaměřená vazba stávajícího krovu se kreslí v příčném
// řezu (bod řezu → 3D bod), trámy se upraví, vazba se zkopíruje v rozteči, typy a výkaz – jen JSON voláními
// nástrojů, stejný výsledek jako myší v půdorysu, řezu a info boxu.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface BeamRow {
  id: string;
  role: string;
  ifcClass: string;
  typeName: string;
  width: number;
  start: { x: number; y: number; z: number };
  end: { x: number; y: number; z: number };
  length: number;
  slope: number;
  status: string;
  locked: boolean;
}
interface TypeRow {
  id: string;
  name: string;
  mark: string;
  width: number;
  height: number;
  usage: number;
}

function setup() {
  const c = start();
  const beams = (role?: string) => c.ai.call<BeamRow[]>('beam.list', role ? { role } : {});
  const create = (p: Record<string, unknown>) =>
    must(c.ai.call<string[]>('beam.create', { storeyId: c.storeyId, status: 'existing', ...p })[0]);
  return { ...c, beams, create };
}

describe('AI scénář: krov S4a (trámy, řez vazbou, kopie s polem)', () => {
  it('S4a: typy trámů z knihovny, trám s rolí a průřezem, dotaz beam.list', () => {
    const c = setup();
    const types = c.ai.call<TypeRow[]>('beamType.list');
    expect(types.find((t) => t.width === 160 && t.height === 200)?.name).toBe('160/200 C24');
    const id = c.create({ role: 'rafter', start: { x: 0, y: 0, z: 800 }, end: { x: 0, y: 4000, z: 4800 } });
    const row = must(c.beams().find((b) => b.id === id));
    expect([row.role, row.ifcClass, row.typeName, row.status]).toEqual([
      'rafter',
      'IfcMember',
      '80/160 C24',
      'existing',
    ]);
    expect(row.slope).toBe(45);
    expect(row.length).toBe(5656.9);
  });

  it('S4a: zaměřená vazba v příčném řezu – bod řezu (u, z) → bod modelu → beam.create', () => {
    const c = setup();
    const [sectionId] = c.ai.call<string[]>('section.create', {
      start: { x: 3000, y: -1000 },
      end: { x: 3000, y: 9000 },
    });
    const at = (u: number, z: number) =>
      c.ai.call<{ x: number; y: number; z: number }>('section.modelPoint', { sectionId, u, z });
    const a = at(3000, 0);
    const b = at(3000, 2600);
    const post = c.create({ role: 'post', start: a, end: b });
    const row = must(c.beams().find((x) => x.id === post));
    expect(row.start).toEqual({ x: 3000, y: 2000, z: 0 });
    expect(row.end.z).toBe(2600);
    expect(row.ifcClass).toBe('IfcColumn');
  });

  it('S4a: úprava trámu (typ, natočení, konec osy), kopie vazby v rozteči, výkaz a smazání', () => {
    const c = setup();
    const post = c.create({ role: 'post', start: { x: 0, y: 2000, z: 0 }, end: { x: 0, y: 2000, z: 2600 } });
    const collar = c.create({
      role: 'collar',
      start: { x: 100, y: 1500, z: 2400 },
      end: { x: 100, y: 6500, z: 2400 },
    });
    c.ai.call('beam.update', { beamIds: [collar], rotation: 90 });
    c.ai.call('beam.moveEnd', { beamId: post, end: 'end', point: { x: 0, y: 2000, z: 2700 } });
    expect(must(c.beams().find((b) => b.id === post)).end.z).toBe(2700);
    const copies = c.ai.call<string[]>('selection.copyArray', {
      beamIds: [post, collar],
      vector: { x: 3000, y: 0 },
      count: 2,
    });
    expect(copies).toHaveLength(4);
    expect(c.beams('post').map((b) => b.start.x)).toEqual([0, 3000, 6000]);
    const table = c.ai.call<{ rows: { cells: Record<string, unknown> }[] }>('schedule.table', {
      scheduleId: 'schedule-beams',
    });
    expect(table.rows.find((r) => r.cells['role'] === 'Sloupek')?.cells['count']).toBe(3);
    c.ai.call('selection.delete', { beamIds: copies });
    expect(c.beams()).toHaveLength(2);
  });

  it('S4a: vlastní typ trámu – nový, úprava průřezu, duplikát, smazat jde jen nepoužitý', () => {
    const c = setup();
    const [typeId] = c.ai.call<string[]>('beamType.create', { width: 100, height: 180 });
    const id = c.create({ typeId, start: { x: 0, y: 0, z: 0 }, end: { x: 2000, y: 0, z: 0 } });
    c.ai.call('beamType.update', { typeId, height: 200, name: 'Trám 100/200' });
    const t = must(c.ai.call<TypeRow[]>('beamType.list').find((x) => x.id === typeId));
    expect([t.name, t.height, t.usage]).toEqual(['Trám 100/200', 200, 1]);
    expect(c.ai.raw('beamType.delete', { typeId }).ok).toBe(false);
    const [dup] = c.ai.call<string[]>('beamType.duplicate', { typeId });
    c.ai.call('beam.update', { beamIds: [id], typeId: dup });
    c.ai.call('beamType.delete', { typeId });
    expect(c.ai.call<TypeRow[]>('beamType.list').some((x) => x.id === typeId)).toBe(false);
  });
});

describe('AI scénář: kreslení krokve v řezu (hlášení uživatele 2026-11-28)', () => {
  it('řez: přichycení ke spodnímu líci nosné vrstvy střechy, krokev spodním lícem na čáře, svislé řezy', () => {
    const c = setup();
    const typeId = must(
      c.ai.call<{ id: string; mark: string }[]>('roofType.list').find((t) => t.mark === 'R1'),
    ).id;
    c.ai.call('roof.create', {
      storeyId: c.storeyId,
      typeId,
      rect: { a: { x: 0, y: 0 }, b: { x: 10000, y: 8000 } },
      shape: 'gable',
      slope: 45,
      refOffset: 800,
    });
    const [sectionId] = c.ai.call<string[]>('section.create', {
      start: { x: 3000, y: -2000 },
      end: { x: 3000, y: 10000 },
    });
    const origin = c.ai.call<{ y: number }>('section.modelPoint', { sectionId, u: 0, z: 0 });
    const u = (y: number) => y - origin.y;
    // Bod těsně pod spodním lícem nosné vrstvy (ref. rovina: z = 800 + y u levé roviny).
    const snap = c.ai.call<{ u: number; z: number; label: string; snapped: boolean }>('section.snapPoint', {
      sectionId,
      u: u(2000),
      z: 2806,
      tolerance: 30,
    });
    expect(snap.snapped).toBe(true);
    expect(snap.label).toContain('Krokve');
    expect(snap.z - (800 + (u(2000) - u(0)))).toBeLessThan(15);
    const a = c.ai.call<{ x: number; y: number; z: number }>('section.modelPoint', {
      sectionId,
      u: u(0),
      z: 800,
    });
    const b = c.ai.call<{ x: number; y: number; z: number }>('section.modelPoint', {
      sectionId,
      u: u(4000),
      z: 4800,
    });
    const id = c.create({
      role: 'rafter',
      start: a,
      end: b,
      vAlign: 'bottom',
      startCut: { kind: 'vertical' },
      endCut: { kind: 'vertical' },
    });
    const row = must(
      c.ai
        .call<(BeamRow & { cutLength: number; endCut: { kind: string } })[]>('beam.list')
        .find((r) => r.id === id),
    );
    expect(row.endCut.kind).toBe('vertical');
    // Svislé řezy: délka řeziva = osa + výška průřezu × tg 45° (spodní líc na čáře).
    expect(Math.round(row.cutLength)).toBe(Math.round(row.length + 160));
  });
});
