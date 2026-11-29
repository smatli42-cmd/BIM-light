// Kování ve 3D (doplněk uživatele 2026-11-29, katalog okna-dveře 6b): klika s rozetou / štítem, koule,
// madlo, posuvné madlo a mušle jako jednoduchá tělesa – jen v jemné podrobnosti a v náhledu editoru.
// Klika je na straně proti závěsům pole (zrcadlení instance už je v mřížce).
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import { slides, turnsSideways } from '../panel-grid/types.ts';
import type { Detail } from '../style/types.ts';
import { shapedGrid, viewedType, type ShapedPanel } from './outline.ts';
import { fillPlace, type FillPlace } from './place.ts';
import { box, FILL_COLORS, fillSolidsAt, part, type FillPart } from './solids.ts';

/** Tělesa u jednoho líce: v = líc, s = +1 do strany otvírání, −1 ven. */
type Face = { readonly v: number; readonly s: 1 | -1 };

function lever(p: FillPlace, x: number, z: number, f: Face, toHinge: number, down: boolean): FillPart[] {
  const h = p.type.hardware;
  const plate = h.rosette === 'plate' ? 110 : 30;
  const at = (a: number, b: number) =>
    [f.v + f.s * a, f.v + f.s * b].sort((m, n) => m - n) as [number, number];
  const [r0, r1] = at(0, 8);
  const [s0, s1] = at(8, 50);
  const [l0, l1] = at(50, 68);
  const tip = down ? [z - 130, z + 10] : [z - 10, z + 10];
  const lx = down ? [x - 10, x + 10] : [Math.min(x, x + toHinge * 130), Math.max(x, x + toHinge * 130)];
  return [
    box(p, x - 22, x + 22, r0, r1, z - 25 - (plate - 30), z + 25),
    box(p, x - 9, x + 9, s0, s1, z - 9, z + 9),
    box(p, lx[0] as number, lx[1] as number, l0, l1, tip[0] as number, tip[1] as number),
  ].map((g) => part('hardware', FILL_COLORS.hardware, g));
}

function pull(p: FillPlace, x: number, z: number, f: Face, len: number): FillPart[] {
  const at = (a: number, b: number) =>
    [f.v + f.s * a, f.v + f.s * b].sort((m, n) => m - n) as [number, number];
  const [b0, b1] = at(50, 80);
  const [s0, s1] = at(0, 50);
  return [
    box(p, x - 15, x + 15, b0, b1, z - len / 2, z + len / 2),
    box(p, x - 10, x + 10, s0, s1, z - len / 2 + 40, z - len / 2 + 60),
    box(p, x - 10, x + 10, s0, s1, z + len / 2 - 60, z + len / 2 - 40),
  ].map((g) => part('hardware', FILL_COLORS.hardware, g));
}

function knob(p: FillPlace, x: number, z: number, f: Face): FillPart[] {
  const [a, b] = [f.v + f.s * 15, f.v + f.s * 70].sort((m, n) => m - n) as [number, number];
  return [part('hardware', FILL_COLORS.hardware, box(p, x - 28, x + 28, a, b, z - 28, z + 28))];
}

function panelHardware(p: FillPlace, sp: ShapedPanel, d0: number, d1: number): FillPart[] {
  const h = p.type.hardware;
  const op = sp.panel.op;
  if (h.handle === 'none' || !(turnsSideways(op) || slides(op))) return [];
  const r = sp.rect;
  const door = p.type.kind === 'door';
  const solid = sp.panel.fill === 'solid';
  const inset = p.type.frame.sash > 0 && !solid ? p.type.frame.sash / 2 : 70;
  const toHinge = sp.panel.hinge === 'left' ? -1 : 1;
  const x = sp.panel.hinge === 'left' ? r.x1 - inset : r.x0 + inset;
  const z = Math.min(r.z1 - 80, Math.max(r.z0 + 80, h.handleHeight > 0 ? h.handleHeight : (r.z0 + r.z1) / 2));
  const inner: Face = { v: d1, s: 1 };
  const outer: Face = { v: door && solid ? d1 - p.type.door.leaf : d0, s: -1 };
  switch (h.handle) {
    case 'window':
      return lever(p, x, z, inner, toHinge, true);
    case 'lever':
      return [...lever(p, x, z, inner, toHinge, false), ...lever(p, x, z, outer, toHinge, false)];
    case 'knob':
      return [...lever(p, x, z, inner, toHinge, false), ...knob(p, x, z, outer)];
    case 'pull':
      return [...lever(p, x, z, inner, toHinge, false), ...pull(p, x, z, outer, 800)];
    case 'slide':
      return pull(p, x, z, inner, 400);
    default:
      return [box(p, x - 15, x + 15, d1 - 2, d1 + 3, z - 60, z + 60)].map((g) =>
        part('hardware', FILL_COLORS.hardware, g),
      );
  }
}

/** Kování výplně v dané poloze. */
export function hardwareSolidsAt(p: FillPlace): FillPart[] {
  const d0 = p.frameDepth;
  const d1 = d0 + p.type.frame.depth;
  const v = viewedType(p.type, p.fill.mirror, p.width, p.height);
  return shapedGrid(v).panels.flatMap((sp) => panelHardware(p, sp, d0, d1));
}

/** Tělesa výplně podle podrobnosti: kování jen v jemné (katalog okna-dveře 6b). */
export function fillSolidsDetailed(model: Model, o: Opening, detail: Detail): FillPart[] {
  const p = fillPlace(model, o);
  if (!p) return [];
  return detail === 'fine' ? [...fillSolidsAt(p), ...hardwareSolidsAt(p)] : fillSolidsAt(p);
}
