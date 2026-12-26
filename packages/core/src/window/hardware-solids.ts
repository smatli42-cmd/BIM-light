// Kování ve 3D (katalog okna-dveře 6b, pokyn uživatele 2026-12-26): klika s rozetou nebo štítem, koule, madlo a mušle
// ve skutečném tvaru (handle-mesh.ts) na místě podle otevírání pole (handle-spot.ts). Vidět je v každé podrobnosti.
// Okenní klika je jen ze strany otvírání. Stejné kusy bere 3D, export IFC i náhled v Editoru typů.
import type { Vec3 } from '../covering/frame.ts';
import type { Vec2 } from '../geometry/index.ts';
import { meshBuffers, type MeshPlacement } from '../mesh/shade.ts';
import type { TriMesh } from '../mesh/types.ts';
import type { Model } from '../model/types.ts';
import type { Opening } from '../opening/types.ts';
import * as shape from './handle-mesh.ts';
import { handleSpot, isSolidPanel, type HandlePanel, type HandleSpot } from './handle-spot.ts';
import { shapedGrid, viewedType } from './outline.ts';
import { fillPlace, worldPoint, type FillPlace } from './place.ts';
import { GLASS_HALF, SASH_SETBACK } from './prisms.ts';
import type { FillMap } from './solid-geom.ts';
import { FILL_COLORS, fillSolidsAt, part, type FillPart } from './solids.ts';
import type { WindowType } from './types.ts';

/** Líce křídla: hloubka v ze strany otvírání a z druhé strany. */
export interface SashFaces {
  readonly inner: number;
  readonly outer: number;
}

/** Kus kování v rovině okna: tvar, osa na líci `v`, směr jeho osy z a strana (1 = strana otvírání). */
export interface HardwarePiece {
  readonly mesh: TriMesh;
  readonly x: number;
  readonly z: number;
  readonly v: number;
  readonly side: 1 | -1;
  readonly axis: Vec2;
}

const DOWN: Vec2 = { x: 0, y: -1 };
const PULL = 800;
const SLIDE = 400;

interface Side {
  readonly t: WindowType;
  readonly p: HandlePanel;
  readonly at: HandleSpot;
  readonly v: number;
  readonly side: 1 | -1;
}

const pieces = (s: Side, meshes: readonly TriMesh[], axis: Vec2): HardwarePiece[] =>
  meshes.map((mesh) => ({ mesh, x: s.at.x, z: s.at.z, v: s.v, side: s.side, axis }));

function windowHandle(s: Side): HardwarePiece[] {
  const rose = s.t.hardware.rosette !== 'none';
  return pieces(s, [...(rose ? shape.windowRose() : []), ...shape.windowLever(rose)], s.at.lever);
}

/** Dveřní klika nebo koule s rozetou či štítem. */
function doorHandle(s: Side, grip: (rose: boolean) => readonly TriMesh[]): HardwarePiece[] {
  const kind = s.t.hardware.rosette;
  const base = kind === 'plate' ? shape.doorPlate() : kind === 'rosette' ? shape.doorRose() : [];
  return [...pieces(s, base, DOWN), ...pieces(s, grip(kind !== 'none'), s.at.lever)];
}

/** Trubkové madlo, u nízkého křídla kratší. */
function bar(s: Side, length: number): HardwarePiece[] {
  const { z0, z1 } = s.p.rect;
  const room = 2 * Math.min(s.at.z - z0, z1 - s.at.z) - 40;
  return pieces(s, shape.pullBar(Math.round(Math.max(120, Math.min(length, room)))), DOWN);
}

function panelPieces(t: WindowType, p: HandlePanel, at: HandleSpot, f: SashFaces): HardwarePiece[] {
  const inner: Side = { t, p, at, v: f.inner, side: 1 };
  const outer: Side = { t, p, at, v: f.outer, side: -1 };
  if (!at.side) return windowHandle(inner);
  switch (t.hardware.handle) {
    case 'window':
      return windowHandle(inner);
    case 'lever':
      return [...doorHandle(inner, shape.doorLever), ...doorHandle(outer, shape.doorLever)];
    case 'knob':
      return [...doorHandle(inner, shape.doorLever), ...doorHandle(outer, shape.doorKnob)];
    case 'pull':
      return [...doorHandle(inner, shape.doorLever), ...bar(outer, PULL)];
    case 'slide':
      return bar(inner, SLIDE);
    case 'flush':
      return [inner, outer].flatMap((s) => pieces(s, shape.flushShell(), DOWN));
    default:
      return [];
  }
}

/** Kusy kování všech polí; `faces` = líce křídla pole (náhled v Editoru typů má křídlo jinak hluboko). */
export function hardwarePieces(
  t: WindowType,
  panels: readonly HandlePanel[],
  mirror: boolean,
  faces: (p: HandlePanel) => SashFaces,
): HardwarePiece[] {
  return panels.flatMap((p) => {
    const at = handleSpot(t, p, panels, mirror);
    return at ? panelPieces(t, p, at, faces(p)) : [];
  });
}

const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
};
const cross = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

/** Umístění kusu bez zkreslení (i v obloukové stěně): osa z podle okna, osa y kolmo ven z líce. */
export function piecePlacement(k: HardwarePiece, map: FillMap): MeshPlacement {
  const [ox, oy, oz] = map(k.x, k.v, k.z);
  const to = (x: number, v: number, z: number): Vec3 => {
    const q = map(k.x + x, k.v + v, k.z + z);
    return unit({ x: q[0] - ox, y: q[1] - oy, z: q[2] - oz });
  };
  const axis = to(k.axis.x, 0, k.axis.y);
  const [out, plane] = [to(0, k.side, 0), to(-k.axis.y, 0, k.axis.x)];
  // Kolmo k rovině okna; znaménko podle toho, kterým směrem je líc.
  const n = unit(cross(plane, axis));
  const s = n.x * out.x + n.y * out.y + n.z * out.z < 0 ? -1 : 1;
  const y: Vec3 = { x: n.x * s, y: n.y * s, z: n.z * s };
  const x = cross(y, axis);
  const dir = (q: Vec3): Vec3 => ({
    x: x.x * q.x + y.x * q.y + axis.x * q.z,
    y: x.y * q.x + y.y * q.y + axis.y * q.z,
    z: x.z * q.x + y.z * q.y + axis.z * q.z,
  });
  const point = (q: Vec3): Vec3 => {
    const d = dir(q);
    return { x: ox + d.x, y: oy + d.y, z: oz + d.z };
  };
  return { key: '', point, dir, mirror: false };
}

/** Kusy kování jako díly výplně. */
export function hardwareParts(list: readonly HardwarePiece[], map: FillMap): FillPart[] {
  return list.map((k) => {
    const place = piecePlacement(k, map);
    const { positions, normals } = meshBuffers(k.mesh, place);
    const pts = k.mesh.points.map(place.point);
    const edges = k.mesh.edges.flatMap((line) =>
      line.slice(1).flatMap((b, i) => {
        const [p, q] = [pts[line[i] as number] as Vec3, pts[b] as Vec3];
        return [p.x, p.y, p.z, q.x, q.y, q.z];
      }),
    );
    return { ...part('hardware', FILL_COLORS.hardware, { mesh: [...positions], edges }), normals };
  });
}

/** Líce křídla pole ve stěně: plné křídlo, křídlo s rámem, sklo bez rámu (jako window/prisms.ts). */
function facesOf(p: FillPlace, q: HandlePanel): SashFaces {
  const [d0, d1] = [p.frameDepth, p.frameDepth + p.type.frame.depth];
  if (isSolidPanel(q.panel)) return { inner: d1, outer: d1 - p.type.door.leaf };
  if (p.type.frame.sash > 0) return { inner: d1, outer: d0 + SASH_SETBACK };
  const mid = (d0 + d1) / 2;
  return { inner: mid + GLASS_HALF, outer: mid - GLASS_HALF };
}

/** Kování výplně v dané poloze. */
export function hardwareSolidsAt(p: FillPlace): FillPart[] {
  const v = viewedType(p.type, p.fill.mirror, p.width, p.height);
  const list = hardwarePieces(p.type, shapedGrid(v).panels, p.fill.mirror, (q) => facesOf(p, q));
  return hardwareParts(list, (x, d, z) => worldPoint(p, x, d, z));
}

/** Tělesa výplně i s kováním (3D, IFC). */
export function fillSolidsWithHardware(model: Model, o: Opening): FillPart[] {
  const p = fillPlace(model, o);
  return p ? [...fillSolidsAt(p), ...hardwareSolidsAt(p)] : [];
}
