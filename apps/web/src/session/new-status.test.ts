// Stav nových prvků podle pohledu a fáze nového řezu (návrhy 12-30 B3).
import { describe, expect, it } from 'vitest';
import { toolBench } from '../testing/tool-bench.ts';
import { electroDefaults } from './electro-defaults.ts';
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
