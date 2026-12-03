// Náhled rozdělaného nástroje na úrovni oken (revize 51-1, 52-4, 53-2): nástroj Přesun po kliknutí základního
// bodu ukazuje při pohybu myši model po zkušebním příkazu. Hlídá se správnost (náhled podle aktuálního
// modelu) i to, že stejný náhled se nepočítá znovu.
import { allWalls, findWall, workCounts, workSince, type Model } from '@bim-light/core';
import { describe, expect, it } from 'vitest';
import type { Session } from '../session/session.ts';
import { setLayout } from '../session/windows.ts';
import { at, attachPlan, houseSession } from '../testing/house-session.ts';
import { drawStats, viewDrawing } from './drawings.ts';

const SLOW = { timeout: 60_000 };
type Plan = ReturnType<typeof attachPlan>;
const walls = (s: Session) => allWalls(s.model).filter((w) => w.storeyId === s.storeyId);
const preview = (s: Session) => s.tool.overlay().previewModel ?? null;
const calls = (p: Plan) => Object.values(p.ctx.calls).reduce((a, b) => a + b, 0);

/** Vybere první stěnu podlaží, spustí Přesun, klikne základní bod a pohne myší (náhled posunu). */
function startMove(s: Session, plan: Plan) {
  const wall = walls(s)[0]!.id;
  s.selection.only('wallIds', [wall]);
  s.setTool('move');
  plan.controller.down(at(300, 300));
  plan.controller.up(at(300, 300));
  plan.controller.move(at(300, 320));
  return wall;
}

describe('revize 51-1: náhled nástroje v okně', SLOW, () => {
  it('revize 51-1 / a: po příkazu, Zpět a Znovu ukazuje náhled posun nad aktuálním modelem', () => {
    const s = houseSession();
    const plan = attachPlan(s);
    const wall = startMove(s, plan);
    const other = walls(s).find((w) => w.id !== wall)!.id;
    const p0 = preview(s) as Model;
    expect(p0).not.toBeNull();
    expect(findWall(p0, wall)?.path).not.toEqual(findWall(s.model, wall)?.path);
    expect(findWall(p0, other)).toBeDefined();
    // Model se změní pod rozdělaným nástrojem (např. příkaz z jiného okna nebo AI).
    s.run('selection.delete', { wallIds: [other] });
    const p1 = preview(s) as Model;
    expect(findWall(p1, other)).toBeUndefined();
    expect(findWall(p1, wall)?.path).toEqual(findWall(p0, wall)?.path);
    s.editor.undo();
    expect(findWall(preview(s) as Model, other)).toBeDefined();
    s.editor.redo();
    expect(findWall(preview(s) as Model, other)).toBeUndefined();
    // Na plátně je kresba právě tohoto zkušebního modelu.
    const drawn = viewDrawing(s, preview(s) as Model, s.viewId);
    expect(drawn.primitives.some((p) => p.source.elementId === other)).toBe(false);
  });

  it('revize 51-1 / b: jiný bod = jiný náhled hned; konec nástroje = zpět skutečný model', () => {
    const s = houseSession();
    const plan = attachPlan(s);
    const wall = startMove(s, plan);
    const p0 = preview(s) as Model;
    plan.controller.move(at(300, 340));
    const p1 = preview(s) as Model;
    expect(p1).not.toBe(p0);
    expect(findWall(p1, wall)?.path).not.toEqual(findWall(p0, wall)?.path);
    s.setTool('select');
    expect(preview(s)).toBeNull();
  });

  it('revize 51-1 / c: překreslení, posun a zoom při stojící myši náhled ani jeho kresbu nepočítají', () => {
    const s = houseSession();
    const plan = attachPlan(s);
    startMove(s, plan);
    const p0 = preview(s);
    const work = workCounts();
    const drawn = drawStats(s).view;
    for (let i = 0; i < 5; i++) plan.paint();
    plan.controller.down({ ...at(500, 500), button: 1 });
    plan.controller.move(at(520, 510));
    plan.controller.up({ ...at(520, 510), button: 1 });
    expect(workSince(work).preview).toBe(0);
    expect(drawStats(s).view).toBe(drawn);
    expect(preview(s)).toBe(p0);
  });

  it('revize 51-1 / d: náhled je jen v aktivním okně; neaktivní okno ukazuje skutečný model a nekreslí se', () => {
    const s = houseSession();
    setLayout(s, 2);
    const plan = attachPlan(s, 0);
    const passive = attachPlan(s, 1);
    startMove(s, plan);
    const before = calls(passive);
    const real = viewDrawing(s, s.model, s.viewId);
    for (let i = 0; i < 5; i++) plan.controller.move(at(300, 320 + i * 4));
    expect(calls(passive)).toBe(before);
    expect(viewDrawing(s, s.model, s.viewId)).toBe(real);
  });
});
