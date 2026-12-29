// Home v půdorysu základů: celý obsah pohledu i s patkami a pasy mimo dům, týž výřez dá AI (app_view zoomTo all).
import { allWallGeometry, solvedFooting, viewDimensionLayouts, type Id, type Vec2 } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import { runLiveCall } from '../ai/live/live-runner.ts';
import { drawingPoints } from '../render/drawing-points.ts';
import type { Session } from '../session/session.ts';
import { openInActive } from '../session/windows.ts';
import { sampleSession } from '../testing/section-driver.ts';
import { must } from '../testing/tiny-dom.ts';
import { handleKey } from './keyboard.ts';
import { zoomOpened } from './surface.ts';

const P = 'pokyn 2026-12-28 / Home v základech';
const SCENES = ['zaklady-patky', 'zaklady-vykres', 'zaklady-zkosene', 'zaklady-kontrola', 'teren-vykresy'];

function plan(scene: string, kind: 'foundation' | undefined): Session {
  const s = sampleSession(scene);
  s.viewport.resize(1200, 800);
  openInActive(s, must(Object.values(s.model.views).find((v) => v.kind === kind)).id);
  return s;
}

const home = (s: Session) => handleKey(s, { key: 'Home', shift: false, ctrl: false, alt: false });
const look = ({ viewport: v }: Session) => [v.s, v.ox, v.oy];
const outside = (s: Session, pts: readonly Vec2[]) =>
  pts
    .map((p) => s.viewport.toScreen(p))
    .filter((p) => p.x < 0 || p.y < 0 || p.x > s.viewport.width || p.y > s.viewport.height);

const footing = (s: Session, id: Id) =>
  solvedFooting(s.model, id)?.bodies.flatMap((b) => b.shape.flatMap((p) => p.outer)) ?? [];
const walls = (s: Session) =>
  [...allWallGeometry(s.model, s.storeyId).values()].flatMap((g) => g.outlines.flat());

describe(P, () => {
  it.each(SCENES)(
    `${P}: %s – vejdou se všechny patky, pasy, stěny i kresba; AI dá stejný výřez`,
    async (scene) => {
      const s = plan(scene, 'foundation');
      home(s);
      const feet = Object.keys(s.model.footings ?? {}).flatMap((id) => footing(s, id));
      expect(feet.length).toBeGreaterThan(0);
      expect(outside(s, [...feet, ...walls(s), ...drawingPoints(s, null)])).toEqual([]);
      const byKey = look(s);
      s.viewport.zoomToBox(0, 0, 500, 500);
      expect((await runLiveCall(s, 'app.view', { zoomTo: 'all' })).ok).toBe(true);
      expect(look(s)).toEqual(byKey);
    },
  );

  it(`${P}: běžný půdorys se nemění – Home přiblíží na stěny`, () => {
    const s = plan('zaklady-patky', undefined);
    home(s);
    const byKey = look(s);
    const pts = walls(s);
    const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
    s.viewport.zoomToBox(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
    expect(look(s)).toEqual(byKey);
  });
});

it('zkušební stavby 1 / po otevření projektu: v okně jsou i celé řetězce kót', () => {
  const s = sampleSession('kota-cela-stena');
  s.viewport.resize(700, 700);
  zoomOpened(s);
  const lines = viewDimensionLayouts(s.model, s.view).flatMap((d) => d.layout.line);
  expect(lines.length).toBeGreaterThan(0);
  expect(outside(s, [...lines, ...walls(s)])).toEqual([]);
});
