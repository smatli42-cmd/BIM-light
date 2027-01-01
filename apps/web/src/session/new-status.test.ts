// Stav nových prvků podle pohledu a fáze nového řezu (návrhy 12-30 B3).
import { describe, expect, it } from 'vitest';
import { toolBench } from '../testing/tool-bench.ts';
import { electroDefaults } from './electro-defaults.ts';
import {
  footingParams,
  lineParams,
  openUnderWalls,
  padParams,
  underWalls,
  underWallsParams,
} from './footing-state.ts';
import { newStatusChoice, pickNewStatus } from './new-status.ts';
import type { Session } from './session.ts';

const B3 = 'návrhy 12-30 / B3';

function phase(s: Session, name: string | null) {
  const id = Object.values(s.model.display.overrideCombinations).find((c) => c.name === `Fáze – ${name}`)?.id;
  expect(name === null || !!id).toBe(true);
  expect(s.run('view.setPhaseFilter', { viewId: s.viewId, filterId: id ?? null }).ok).toBe(true);
  return id ?? null;
}

/** Stěna nakreslená myší v pohledu s fází. */
function drawn(name: string | null) {
  const b = toolBench();
  phase(b.s, name);
  b.s.setTool('wall');
  b.click(0, 0);
  b.click(6000, 0);
  b.key('Escape');
  return { ...b, wall: b.walls()[0]! };
}

describe(B3, () => {
  it(`${B3}: ve fázi stávající stav je nová stěna stávající a je vidět, jinde nová`, () => {
    const { wall, s } = drawn('stávající stav');
    expect(wall.status).toBe('existing');
    expect(s.toasts).toEqual([]);
    for (const name of ['bourací práce', 'plánovaný stav', 'nový stav', 'srovnávací', null])
      expect(drawn(name).wall.status, String(name)).toBe('new');
  });

  it(`${B3}: stejně okno, místnost, zásuvka i schodiště`, () => {
    const b = toolBench();
    phase(b.s, 'stávající stav');
    b.s.setTool('rect');
    b.click(0, 0);
    b.click(8000, 5000);
    expect(b.walls().map((w) => w.status)).toEqual(Array(4).fill('existing'));
    b.s.setTool('window');
    b.click(4000, 0);
    b.s.setTool('room');
    b.click(6500, 4000);
    b.s.setTool('electro');
    electroDefaults(b.s).typeId = 'et-socket';
    b.click(7000, 100);
    b.s.setTool('stair');
    b.click(1500, 1000);
    b.click(1500, 4500);
    b.key('Enter');
    const { openings, rooms, electroElements, stairs } = b.s.model;
    for (const [part, records] of Object.entries({ openings, rooms, electroElements, stairs }))
      expect(
        Object.values(records).map((x) => x.status),
        part,
      ).toEqual(['existing']);
  });

  it(`${B3}: stejně všechny druhy základů – pod stěnou, čarou, patka i Založit pod stěnami s deskou`, () => {
    for (const [name, status] of [
      ['stávající stav', 'existing'],
      ['nový stav', 'new'],
    ] as const) {
      const { s, wall } = drawn(name);
      const own = s.run('wall.create', {
        ...{ storeyId: s.storeyId, typeId: wall.typeId, status },
        path: { kind: 'line', start: { x: 0, y: 9000 }, end: { x: 6000, y: 9000 } },
      });
      expect(own.ok).toBe(true);
      const line = { kind: 'line', start: { x: 0, y: -4000 }, end: { x: 4000, y: -4000 } } as const;
      for (const params of [
        footingParams(s, wall.id),
        lineParams(s, line),
        padParams(s, { at: { x: 3000, y: -7000 } }),
      ])
        expect(s.run('footing.create', params).ok).toBe(true);
      openUnderWalls(s);
      const params = underWallsParams(s, underWalls(s)!);
      expect(params?.status).toBe(status);
      expect(s.run('foundation.createUnderWalls', params!).ok).toBe(true);
      const made = Object.values(s.model.footings);
      expect(made).toHaveLength(4);
      expect(new Set(made.map((f) => f.status))).toEqual(new Set([status]));
    }
  });

  it(`${B3}: ruční volba platí i pro pas pod stávající stěnou, stav hotového jde změnit`, () => {
    const { s, wall } = drawn('stávající stav');
    pickNewStatus(s, 'new');
    expect(s.run('footing.create', footingParams(s, wall.id)).ok).toBe(true);
    const footing = () => Object.values(s.model.footings)[0]!;
    expect([wall.status, footing().status]).toEqual(['existing', 'new']);
    s.run('footing.update', { footingIds: [footing().id], status: 'existing' });
    expect(footing().status).toBe('existing');
  });

  it(`${B3}: pracovní deska a sestava mají stav svých skříněk`, () => {
    const { s } = toolBench();
    const r = s.run('cabinet.create', {
      ...{ storeyId: s.storeyId, point: { x: 0, y: 0 }, width: 600, height: 820, depth: 560, doors: 1 },
      status: 'existing',
    });
    if (!r.ok) throw new Error(r.error.message);
    expect(s.run('worktop.create', { cabinetIds: r.created, assembly: true }).ok).toBe(true);
    const { worktops, furnitureAssemblies } = s.model;
    for (const records of [worktops, furnitureAssemblies])
      expect(Object.values(records).map((x) => x.status)).toEqual(['existing']);
  });

  it(`${B3}: ruční bourání platí do přepnutí pohledu, po návratu je zase podle pohledu`, () => {
    const { s } = toolBench();
    const first = s.viewId;
    expect(s.run('storey.duplicate', { storeyId: s.storeyId, name: '2.NP' }).ok).toBe(true);
    expect(newStatusChoice(s)).toBe('view');
    pickNewStatus(s, 'demolished');
    s.setTool('wall');
    expect([newStatusChoice(s), s.options.newStatus]).toEqual(['demolished', 'demolished']);
    const other = Object.values(s.model.views).find((v) => v.storeyId !== s.storeyId)!.id;
    s.setView(other);
    expect([newStatusChoice(s), s.options.newStatus]).toEqual(['view', 'new']);
    s.setView(first);
    expect([newStatusChoice(s), s.options.newStatus]).toEqual(['view', 'new']);
  });

  it(`${B3}: řez z půdorysu ve fázi bourací práce má stejnou fázi, z půdorysu bez fáze ji nemá`, () => {
    const cut = (name: string | null) => {
      const b = toolBench();
      const id = phase(b.s, name);
      b.s.setTool('section');
      b.click(0, 0);
      b.click(6000, 0);
      b.click(3000, 1000);
      const made = Object.values(b.s.model.sections).find((x) => x.kind === 'section')!;
      return { id, phaseFilterId: made.phaseFilterId };
    };
    const demolition = cut('bourací práce');
    expect(demolition.phaseFilterId).toBe(demolition.id);
    expect(cut(null).phaseFilterId).toBeNull();
  });
});
