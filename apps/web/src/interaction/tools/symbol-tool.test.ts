// Náhled značky 2D pod myší má stejnou velikost jako vložená značka (kontrola editorů 2026-12-29).
import { buildSample, findSample, sequentialIds } from '@bim-light/core';
import { expect, it } from 'vitest';
import { setLibraryUi } from '../../session/library-state.ts';
import { Session } from '../../session/session.ts';
import { at, attachPlan } from '../../testing/house-session.ts';

it('navrh-znacky-2d Z1 / kontrola editorů: náhled značky se zvětší podle Poměru z panelu', () => {
  const sample = findSample('znacky-dxf');
  if (!sample) throw new Error('chybí ukázka');
  const s = new Session(buildSample(sample, sequentialIds()));
  const made = s.run('block.create', { name: 'Šipka', purpose: 'symbol', units: 'paper' });
  const blockId = made.ok ? made.created[0] : '';
  s.run('draft.create', { blockId, shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 10, y: 10 } } });
  const plan = attachPlan(s);
  s.setTool('symbol');
  const p = s.viewport.toScreen({ x: 1000, y: 1000 });
  plan.controller.move(at(p.x, p.y));
  const width = () => {
    const xs = (s.tool.overlay().ghosts ?? []).flat().map((q) => q.x);
    return Math.max(...xs) - Math.min(...xs);
  };
  const before = width();
  expect(before).toBeGreaterThan(0);
  setLibraryUi(s, { symScale: 3 });
  expect(width() / before).toBeCloseTo(3, 3);
});
