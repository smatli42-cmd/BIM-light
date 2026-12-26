// Připomínka uživatele 2026-12-18 k náhledu J3 (ukázka atyp-stoly): „ve 3D nejsou vidět žádné doplňky,
// v půdorysu nejsou vidět všechny čáry podnože a kovové konstrukce a k tomu nejsou čárkované“.
import { builtinOf } from './template-for.ts';
import { describe, expect, it } from 'vitest';
import { aidCutouts, editorItems, drawCabinetEditorView } from '../cabinet/editor-view.ts';
import { cabinetSolids, cabinetTriangles } from '../cabinet/solids.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Vec3 } from '../covering/frame.ts';
import { sequentialIds } from '../ids/index.ts';
import { buildSample } from '../samples/build.ts';
import { ATYP_A4_SCENE } from '../samples/scenes-atyp-a4.ts';
import { resolveGraphics } from '../style/graphics.ts';
import { cabinetFacts } from '../cabinet/draw-view.ts';
import { isProfilePartId } from '../cabinet/profile-part.ts';
import { itemSolids } from './solids.ts';
import type { Item } from './types.ts';

const P = 'navrh-jednotny-predmet J3 / připomínka 2026-12-18';

function scene() {
  const m = buildSample(ATYP_A4_SCENE, sequentialIds());
  const c = Object.values(m.cabinets).find((x) => x.table?.shape === 'rect') as Cabinet;
  const on = editorItems(m, c.id);
  const byTemplate = (t: string) => on.find((it) => builtinOf(m.itemTypes[it.typeId]?.source) === t) as Item;
  return { m, c, on, byTemplate };
}

type Box = { lo: Vec3; hi: Vec3 };
const boxOf = (faces: readonly (readonly Vec3[])[]): Box => {
  const pts = faces.flat();
  const lo = (k: 'x' | 'y' | 'z') => Math.min(...pts.map((p) => p[k]));
  const hi = (k: 'x' | 'y' | 'z') => Math.max(...pts.map((p) => p[k]));
  return { lo: { x: lo('x'), y: lo('y'), z: lo('z') }, hi: { x: hi('x'), y: hi('y'), z: hi('z') } };
};
const overlap = (a: Box, b: Box, e = 0.5) =>
  (['x', 'y', 'z'] as const).every((k) => a.lo[k] < b.hi[k] - e && b.lo[k] < a.hi[k] - e);

describe(`${P} – 3D`, () => {
  it(`${P} 1: editor stolu ukáže ve 3D i předměty na desce (průchodka, blok, zásuvka)`, () => {
    const { m, on } = scene();
    const names = on.map((it) => builtinOf(m.itemTypes[it.typeId]?.source)).sort();
    expect(names).toEqual(['deskDrawer', 'grommet', 'powerBlock']);
  });

  it(`${P} 2: každý doplněk má 3D těleso; průchodka je kulatá a víko lícuje s deskou`, () => {
    const { m, c, byTemplate } = scene();
    for (const t of ['grommet', 'powerBlock', 'deskDrawer'])
      expect(itemSolids(m, byTemplate(t)).length, t).toBeGreaterThan(0);
    const grommet = itemSolids(m, byTemplate('grommet'));
    expect(Math.max(...grommet.map((s) => s.faces.length))).toBeGreaterThan(12);
    const top = c.boards.find((b) => b.gen === 'table:top')!;
    const face = top.z + top.thickness;
    const block = boxOf(itemSolids(m, byTemplate('powerBlock')).flatMap((s) => s.faces));
    expect(block.hi.z).toBeCloseTo(face, 3);
    expect(block.lo.z).toBeLessThan(face - 50);
  });

  it(`${P} 3: deska s výřezy bez vnitřních stěn mezi kusy (šikmé světlé čáry od průchodky)`, () => {
    const { c, m } = scene();
    const desk = cabinetSolids(m, c).filter((s) => s.boardId === 'd1');
    expect(desk.length).toBeGreaterThan(1);
    const box = boxOf(desk.flatMap((s) => s.faces));
    const tris = cabinetTriangles(desk);
    expect(tris.length).toBeGreaterThan(0);
    // Svislá stěna smí ležet jen na obrysu desky nebo na okraji výřezu (kruh ø 60, obdélník 420 × 130).
    const holes = (c.boards.find((b) => b.id === 'd1')?.cutouts ?? []).map((h) => ({
      x: box.lo.x + h.x,
      y: box.lo.y + h.y,
      w: h.width,
      d: h.depth,
      circle: h.shape === 'circle',
    }));
    const onEdge = (p: Vec3) =>
      [p.x - box.lo.x, box.hi.x - p.x, p.y - box.lo.y, box.hi.y - p.y].some((d) => d < 1) ||
      holes.some((h) =>
        h.circle
          ? Math.abs(Math.hypot(p.x - h.x, p.y - h.y) - h.w / 2) < 1
          : Math.abs(Math.abs(p.x - h.x) - h.w / 2) < 6 || Math.abs(Math.abs(p.y - h.y) - h.d / 2) < 6,
      );
    const inner = tris.filter(([a, b, q]) => {
      const nz = (b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x);
      const ctr = { x: (a.x + b.x + q.x) / 3, y: (a.y + b.y + q.y) / 3, z: (a.z + b.z + q.z) / 3 };
      return Math.abs(nz) < 1e-6 && !onEdge(ctr);
    });
    expect(inner).toEqual([]);
  });

  it(`${P} 4: ukázka – zásuvka pod deskou nekoliduje s podnoží (nohy, luby)`, () => {
    const { m, c, byTemplate } = scene();
    const drawer = boxOf(itemSolids(m, byTemplate('deskDrawer')).flatMap((s) => s.faces));
    const clash = cabinetSolids(m, c).filter(
      (s) => isProfilePartId(s.boardId) && overlap(boxOf(s.faces), drawer),
    );
    // Jekl je dutý, jeden díl tvoří víc těles stěny: počítají se díly.
    const base = cabinetSolids(m, c).filter((s) => isProfilePartId(s.boardId));
    expect(new Set(base.map((s) => s.boardId)).size).toBe(8);
    expect(clash.map((s) => s.boardId)).toEqual([]);
  });
});

describe(`${P} – půdorys editoru stolu`, () => {
  it(`${P} 5: nohy průřezem 40 × 40, celá podnož pod deskou skrytou čarou z funkce grafiky`, () => {
    const { m, c } = scene();
    const d = drawCabinetEditorView(m, c.id, 'plan');
    const parts = d.primitives.filter((p) => p.source.role?.startsWith('profilový dílec'));
    expect(parts).toHaveLength(8);
    const v = Object.values(m.views).find((x) => x.storeyId === c.storeyId)!;
    const hidden = resolveGraphics(m.display, v, cabinetFacts(c, m)).item('cabinet.hidden')?.stroke;
    expect(hidden).toBeTruthy();
    for (const p of parts) expect(p.kind === 'line' && p.stroke).toEqual(hidden);
    const area = (pts: readonly { x: number; y: number }[]) =>
      Math.abs(
        pts.reduce((s, a, i) => {
          const b = pts[(i + 1) % pts.length]!;
          return s + a.x * b.y - b.x * a.y;
        }, 0),
      ) / 2;
    const legs = parts.filter((p) => /p[1-4]:/.test(p.source.role ?? ''));
    for (const l of legs) expect(l.kind === 'line' && area(l.points)).toBeCloseTo(1600, 0);
  });

  it(`${P} 6: modrá pomůcka editoru obtahuje jen ruční výřezy – výřez doplňku kreslí doplněk (černě)`, () => {
    const { c } = scene();
    const top = c.boards.find((b) => b.gen === 'table:top')!;
    expect(top.cutouts?.filter((x) => x.source)).toHaveLength(2);
    expect(aidCutouts(top)).toEqual([]);
    const { source: _, ...hand } = top.cutouts![0]!;
    const manual = { ...top, cutouts: [...(top.cutouts ?? []), { ...hand, id: 'v9' }] };
    expect(aidCutouts(manual).map((x) => x.id)).toEqual(['v9']);
  });
});
