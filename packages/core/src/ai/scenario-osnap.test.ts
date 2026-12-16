// AI scénář: jedno Přesunout / Kopírovat / Zrcadlit pro celý výběr (STAV-editor-2d, ED 46; AutoCAD MOVE /
// COPY / MIRROR, Revit Přesunout / Kopírovat / Zrcadlit). Smíšený výběr stěn a 2D kresby = jedno volání
// selection.move / selection.copy / selection.transform = jeden krok Zpět; tlačítko v liště půdorysu volá totéž.
import { describe, expect, it } from 'vitest';
import { must, start } from './scenario-helpers.ts';

interface WallPath {
  id: string;
  path: { start: { x: number; y: number }; end: { x: number; y: number } };
}
interface DraftRow {
  id: string;
  vertices: { x: number; y: number }[];
}

const T = 'STAV-editor-2d / ED 46: jedno Přesunout / Kopírovat / Zrcadlit';

function setup() {
  const c = start();
  const [wallId] = c.ai.call<string[]>('wall.create', {
    storeyId: c.storeyId,
    typeId: c.typeId,
    path: { kind: 'line', start: { x: 0, y: 0 }, end: { x: 4000, y: 0 } },
  });
  const [draftId] = c.ai.call<string[]>('draft.create', {
    storeyId: c.storeyId,
    shape: { kind: 'line', a: { x: 0, y: 1000 }, b: { x: 2000, y: 1000 } },
  });
  const walls = () => c.ai.call<WallPath[]>('wall.list', { storeyId: c.storeyId });
  const drafts = () => c.ai.call<DraftRow[]>('draft.list', { storeyId: c.storeyId });
  const sel = { wallIds: [must(wallId)], draftIds: [must(draftId)] };
  return { ...c, sel, walls, drafts, wallId: must(wallId), draftId: must(draftId) };
}

describe(`AI scénář: ${T}`, () => {
  it(`${T}: přesun stěny i čáry jedním příkazem`, () => {
    const c = setup();
    c.ai.call('selection.move', { ...c.sel, vector: { x: 500, y: 300 } });
    expect(must(c.walls()[0]).path.start).toEqual({ x: 500, y: 300 });
    expect(must(c.drafts()[0]).vertices[0]).toEqual({ x: 500, y: 1300 });
  });

  it(`${T}: kopie stěny i čáry jedním příkazem (originály stojí)`, () => {
    const c = setup();
    const made = c.ai.call<string[]>('selection.copy', { ...c.sel, vector: { x: 0, y: 3000 } });
    expect(made.length).toBeGreaterThanOrEqual(2);
    expect(c.walls()).toHaveLength(2);
    expect(c.drafts()).toHaveLength(2);
    expect(
      c
        .drafts()
        .map((d) => must(d.vertices[0]).y)
        .sort(),
    ).toEqual([1000, 4000]);
  });

  it(`${T}: zrcadlení s kopií nechá originál (AutoCAD MIRROR „Ne“)`, () => {
    const c = setup();
    const mirror = { a: { x: 0, y: 2000 }, b: { x: 1000, y: 2000 } };
    c.ai.call('selection.transform', { ...c.sel, mirror, copy: true });
    expect(c.walls()).toHaveLength(2);
    const ys = c.drafts().map((d) => must(d.vertices[0]).y);
    expect(ys.sort()).toEqual([1000, 3000]);
  });
});
