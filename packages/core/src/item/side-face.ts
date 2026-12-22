// Svislý líc dílce skříně (navrh-jednotny-predmet 5.1, J6 – uložení faceSide): kus na vnějším líci boku,
// zad nebo čela, zády k dílci a čelem ven (el. zásuvka v boku skříňky). Rozhodl Code J6 3: líc = strana dílce
// odvrácená od středu skříně; u po délce dílce od jeho rohu, v = výška středu kusu od spodní hrany dílce
// (tytéž osy jako výřez v rovině dílce, cabinet/board-cutouts). Díly výřez leží za zády kusu (y < 0) a vyříznou
// se do dílce jako obdélník dx × dz; natočení v ploše svislý líc nemá.
import { cabinetBox, cabinetFrame, toPlan } from '../cabinet/frame.ts';
import { uncutBoard } from '../cabinet/plinth-cut.ts';
import type { Cutout } from '../cutout/types.ts';
import { dot, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { FaceFrame } from './face-frame.ts';
import { itemFrame, itemShape, itemToPlan } from './frame.ts';
import type { FaceMount } from './mount-types.ts';
import type { Item, ItemCut } from './types.ts';

/** Soustava svislého líce: ex = osa u, ey = vnější normála, z0 = spodní hrana dílce nad ±0. */
export interface SideFrame extends FaceFrame {
  /** Natočení kusu čelem ven (°). */
  readonly facing: number;
  readonly length: number;
  readonly height: number;
  /** O kolik je skutečná spodní hrana výš: bok zkrácený nad společný sokl (kus na něm tím nepopojede). */
  readonly low: number;
}

const rect = (l: number, w: number): Vec2[] => [
  { x: 0, y: 0 },
  { x: l, y: 0 },
  { x: l, y: w },
  { x: 0, y: w },
];

/** Svislý líc dílce; null = skříň nebo dílec zanikl, nebo dílec je vodorovný. */
export function sideFrame(m: Model, cabinetId: Id, boardId: string): SideFrame | null {
  const c = m.cabinets?.[cabinetId];
  const b = c?.boards.find((x) => x.id === boardId);
  if (!c || !b || b.orientation === 'flat') return null;
  const f = cabinetFrame(m, c);
  const whole = uncutBoard(b);
  const k = cabinetBox(c);
  const side = b.orientation === 'side';
  // Vnější líc: odvrácený od středu skříně (levý bok ven doleva, zadní stěna dozadu).
  const outward = side ? b.x + b.thickness / 2 >= k.x + k.dx / 2 : b.y + b.thickness / 2 >= k.y + k.dy / 2;
  const sign = outward ? 1 : -1;
  const at = side ? b.x + (outward ? b.thickness : 0) : b.y + (outward ? b.thickness : 0);
  const origin = side ? toPlan(f, at, b.y) : toPlan(f, b.x, at);
  const ex = side ? f.ey : f.ex;
  const normal = side ? f.ex : f.ey;
  const ey = { x: normal.x * sign, y: normal.y * sign };
  const rel = side ? (outward ? 90 : 270) : outward ? 180 : 0;
  const facing = (((c.angle + rel) % 360) + 360) % 360;
  return {
    origin,
    ex,
    ey,
    z0: f.z0 + whole.z,
    storeyId: c.storeyId,
    angle: c.angle,
    rings: [rect(whole.length, whole.width)],
    facing,
    length: b.length,
    height: whole.width,
    low: b.z - whole.z,
  };
}

const sideOf = (m: Model, mount: FaceMount) =>
  'board' in mount.host ? sideFrame(m, mount.host.board[0], mount.host.board[1]) : null;

const floorOf = (m: Model, f: SideFrame) => m.storeys[f.storeyId]?.elevation ?? 0;

/** Výřez dílu `cut` kusu v rovině dílce (střed u, v; šířka dx, výška dz). */
function cutIn(m: Model, it: Item, f: SideFrame, cut: ItemCut, n: number, width: number): Cutout {
  const p = itemToPlan(itemFrame(m, it, width), cut.x + cut.dx / 2, cut.y + cut.dy / 2);
  return {
    id: n ? `${it.id}-${n + 1}` : it.id,
    shape: 'rect',
    width: cut.dx,
    depth: cut.dz,
    radius: cut.radius,
    source: it.id,
    x: dot(sub(p, f.origin), f.ex),
    y: it.elevation + floorOf(m, f) + cut.z + cut.dz / 2 - f.z0 - f.low,
    angle: 0,
  };
}

/** Výřezy kusu na svislém líci (v dnešní poloze kusu). */
export function sideCutouts(m: Model, it: Item, mount: FaceMount): Cutout[] {
  const f = sideOf(m, mount);
  const s = itemShape(m, it);
  if (!f || !s?.cuts?.length) return [];
  return s.cuts.map((c, n) => cutIn(m, it, f, c, n, s.width));
}

const within = (f: SideFrame, c: Cutout) =>
  c.x - c.width / 2 > -0.01 &&
  c.x + c.width / 2 < f.length + 0.01 &&
  c.y - c.depth / 2 > -0.01 &&
  c.y + c.depth / 2 < f.height - f.low + 0.01;

/** Poloha kusu na svislém líci; null = dílec zanikl, střed mimo líc nebo výřez přes hranu dílce. */
export function sidePose(m: Model, it: Item, mount: FaceMount) {
  const f = sideOf(m, mount);
  if (!f || mount.u < 0 || mount.u > f.length || mount.v < f.low || mount.v > f.height) return null;
  const h = itemShape(m, { ...it, rotation: f.facing })?.height ?? 0;
  const point = toPlan(f, mount.u, 0);
  const elevation = f.z0 + mount.v - h / 2 - floorOf(m, f);
  const at = { ...it, point, rotation: f.facing, elevation };
  if (!sideCutouts(m, at, mount).every((c) => within(f, c))) return null;
  return { storeyId: f.storeyId, point, rotation: f.facing, elevation };
}

/** Uložení na svislém líci z dnešní polohy kusu (zadní hrana na líci); null = mimo líc. */
export function sideMountAt(m: Model, it: Item, host: { board: readonly [Id, string] }): FaceMount | null {
  const f = sideFrame(m, host.board[0], host.board[1]);
  if (!f) return null;
  const h = itemShape(m, it)?.height ?? 0;
  const u = dot(sub(it.point, f.origin), f.ex);
  const v = it.elevation + floorOf(m, f) + h / 2 - f.z0;
  if (u < 0 || u > f.length || v < f.low || v > f.height) return null;
  return { kind: 'face', host, side: 'side', u, v, angle: 0 };
}
