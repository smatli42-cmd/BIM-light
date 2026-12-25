// Menu nábytku, etapa 1 (docs/maketa-menu-nabytku.md, schváleno 26. 12. 2026): Sloučit zruší jen kliknutou přepážku.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { boardBox } from './frame.ts';
import { planJoin } from './inside-plan.ts';
import { laidSpaces } from './spaces.ts';
import type { Cabinet } from './types.ts';

const P = 'maketa-menu-nabytku 2 Vnitřek / Sloučit přihrádky';

/** Skříň s vnitřkem 1 800 × 2 200 mm a dvěma příčkami naráz. */
function three() {
  const f = fixture();
  const size = { width: 1836, height: 2236, depth: 600, plinth: 0, shelves: 0, doors: 0 };
  const [id] = f.run('cabinet.create', { storeyId: f.storeyId, point: vec(0, 0), ...size });
  const cid = id as string;
  const c = () => f.model.cabinets[cid] as Cabinet;
  const add = (kind: string, x: number, z: number, more: Record<string, unknown> = {}) =>
    f.run('cabinet.addInside', { cabinetId: cid, kind, point: { x, z }, ...more });
  const widths = () => laidSpaces(c()).spaces.map((s) => Math.round(s.rect.x1 - s.rect.x0));
  const join = (x: number, z: number) => {
    const plan = planJoin(c(), { x, z });
    if (typeof plan === 'string') throw new Error(plan);
    f.run('cabinet.joinSpaces', { cabinetId: cid, boardId: plan.boardId });
  };
  return { f, id: cid, c, add, widths, join };
}
const xOf = (c: Cabinet, id: string) =>
  boardBox(c.boards.find((b) => b.id === id) as Cabinet['boards'][number]).x;

describe(P, () => {
  it(`${P}: zmizí jen kliknutá příčka, druhá zůstane stát i se svým id`, () => {
    const s = three();
    const [, right] = s.add('several', 900, 1000, { count: 2 });
    const was = xOf(s.c(), right as string);
    s.join(600, 1000);
    expect(s.widths()).toEqual([1194, 588]);
    expect(xOf(s.c(), right as string)).toBe(was);
    s.join(1200, 1000);
    expect(s.widths()).toEqual([1800]);
    s.f.editor.undo();
    expect(s.widths()).toEqual([1194, 588]);
  });

  it(`${P}: vnořená příčka vedle zůstane, police ve vedlejší přihrádce se nehnou`, () => {
    const s = three();
    s.add('divider', 618, 1000);
    s.add('divider', 1218, 1000);
    const [shelf] = s.add('shelf', 1500, 700);
    const z = s.c().boards.find((b) => b.id === shelf)?.z;
    s.join(618, 500);
    expect(s.widths()).toEqual([1191, 591]);
    expect(s.c().boards.find((b) => b.id === shelf)?.z).toBe(z);
  });

  it(`${P}: zdvojená příčka zmizí celá; bez přepážky řekne proč`, () => {
    const s = three();
    s.add('divider', 918, 1000);
    s.add('double', 918, 1000);
    s.join(930, 1000);
    expect(s.widths()).toEqual([1800]);
    expect(planJoin(s.c(), { x: 900, z: 900 })).toMatch(/není příčka/);
  });
});
