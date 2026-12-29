// Svislá plocha pod kusem (navrh-jednotny-predmet 5.1, J6; STAV-nabytek-atyp / panel 2): kterákoli strana dílce skříně
// (bok, příčka, záda, dvířka – zvenku i zevnitř) nebo líc stěny místnosti. Kus drží zády k ploše a čelem od ní.
// Osy: u po délce dílce od jeho rohu (u stěny po její referenční čáře), v = výška středu kusu od spodní hrany dílce
// (u stěny od podlahy) – tytéž osy jako výřez v rovině dílce. Díly výřez leží za zády kusu (y < 0) a vyříznou se
// do dílce jako obdélník dx × dz.
import { cabinetBox, cabinetFrame, toPlan } from '../cabinet/frame.ts';
import { uncutBoard } from '../cabinet/plinth-cut.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import type { Cutout } from '../cutout/types.ts';
import { faceLine, hollowGap } from '../fixture/face-line.ts';
import { onWallFace } from '../fixture/follow.ts';
import { isWallFixture } from '../fixture/kind.ts';
import { dot, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { FaceFrame } from './face-frame.ts';
import { itemFrame, itemShape, itemTemplateOf, itemToPlan, ownShape } from './frame.ts';
import type { FaceHost, FaceMount, MountSide } from './mount-types.ts';
import { holds } from './panel-area.ts';
import { softLift } from './soft-lift.ts';
import type { Item, ItemCut } from './types.ts';
import { behindFrame } from './behind-face.ts';
import { wallFrame } from './wall-face.ts';

/** Soustava svislé plochy: ex = osa u, ey = normála od plochy, z0 = spodní hrana dílce (podlaha u stěny) nad ±0. */
export interface SideFrame extends FaceFrame {
  /** Natočení kusu čelem od plochy (°). */
  readonly facing: number;
  readonly length: number;
  readonly height: number;
  /** O kolik je skutečná spodní hrana výš: bok zkrácený nad společný sokl (kus na něm tím nepopojede). */
  readonly low: number;
}

export const sideRect = (l: number, w: number): Vec2[] => [
  { x: 0, y: 0 },
  { x: l, y: 0 },
  { x: l, y: w },
  { x: 0, y: w },
];

type BoardSide = Exclude<MountSide, 'top' | 'bottom'>;

/** Natočení kusu na straně dílce vůči skříni (°). */
const FACING: Readonly<Record<BoardSide, number>> = { front: 0, right: 90, back: 180, left: 270 };

/** Svislé strany dílce; vodorovný dílec žádnou nemá. */
export const uprightSides = (b: Pick<Board, 'orientation'>): readonly BoardSide[] =>
  b.orientation === 'flat' ? [] : b.orientation === 'side' ? ['left', 'right'] : ['front', 'back'];

/** Vnější strana dílce: odvrácená od středu skříně (levý bok doleva, záda dozadu, dvířka dopředu). */
export function outerSide(c: Cabinet, b: Board): MountSide | null {
  const [near, far] = uprightSides(b);
  if (!near || !far) return null;
  const k = cabinetBox(c);
  const mid = b.thickness / 2;
  if (b.orientation === 'side') return b.x + mid >= k.x + k.dx / 2 ? far : near;
  return b.y + mid >= k.y + k.dy / 2 ? far : near;
}

const turn = (a: number) => ((a % 360) + 360) % 360;

/** Strana dílce; null = skříň nebo dílec zanikl, nebo tuhle stranu nemá. */
function boardSide(m: Model, cabinetId: Id, boardId: string, side: MountSide): SideFrame | null {
  const c = m.cabinets?.[cabinetId];
  const b = c?.boards.find((x) => x.id === boardId);
  const own = b && uprightSides(b).find((x) => x === side);
  if (!c || !b || !own) return null;
  const f = cabinetFrame(m, c);
  const whole = uncutBoard(b);
  const across = b.orientation === 'side';
  const far = own === 'right' || own === 'back';
  const at = (across ? b.x : b.y) + (far ? b.thickness : 0);
  const normal = across ? f.ex : f.ey;
  const sign = far ? 1 : -1;
  return {
    origin: across ? toPlan(f, at, b.y) : toPlan(f, b.x, at),
    ex: across ? f.ey : f.ex,
    ey: { x: normal.x * sign, y: normal.y * sign },
    z0: f.z0 + whole.z,
    storeyId: c.storeyId,
    angle: c.angle,
    rings: [sideRect(whole.length, whole.width)],
    facing: turn(c.angle + FACING[own]),
    length: b.length,
    height: whole.width,
    low: b.z - whole.z,
  };
}

/** Svislá plocha hostitele; `u` = místo na obloukové stěně, kde plocha platí. */
export function sideFrame(m: Model, host: FaceHost, side: MountSide, u?: number): SideFrame | null {
  if ('board' in host) return boardSide(m, host.board[0], host.board[1], side);
  if ('behind' in host) return behindFrame(m, host.behind);
  return 'wall' in host ? wallFrame(m, host, u) : null;
}

const floorOf = (m: Model, f: SideFrame) => m.storeys[f.storeyId]?.elevation ?? 0;

/** Je osa u při pohledu na plochu zprava doleva? */
export const mirroredU = (f: Pick<SideFrame, 'ex' | 'ey'>): boolean => f.ex.y * f.ey.x - f.ex.x * f.ey.y < 0;

/** Výřez dílu `cut` kusu v rovině dílce (střed u, v; šířka dx, výška dz). */
function cutIn(m: Model, it: Item, f: SideFrame, cut: ItemCut, n: number, width: number): Cutout {
  const fr = itemFrame(m, it, width);
  const p = itemToPlan(fr, cut.x + cut.dx / 2, cut.y + cut.dy / 2);
  const turned = (cut.angle ?? 0) * (dot(fr.ex, f.ex) < 0 ? -1 : 1);
  return {
    id: n ? `${it.id}-${n + 1}` : it.id,
    shape: 'rect',
    width: cut.dx,
    depth: cut.dz,
    radius: cut.radius,
    source: it.id,
    x: dot(sub(p, f.origin), f.ex),
    y: it.elevation + floorOf(m, f) + cut.z + cut.dz / 2 - f.z0 - f.low,
    angle: turned,
  };
}

/** Výřezy kusu na svislé straně dílce (v dnešní poloze kusu); stěna se nevyřezává. */
export function sideCutouts(m: Model, it: Item, mount: FaceMount): Cutout[] {
  const f = 'board' in mount.host ? sideFrame(m, mount.host, mount.side) : null;
  const s = itemShape(m, it);
  if (!f || !s?.cuts?.length) return [];
  return s.cuts.map((c, n) => cutIn(m, it, f, c, n, s.width));
}

function within(f: SideFrame, c: Cutout): boolean {
  const a = (c.angle * Math.PI) / 180;
  const [cos, sin] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
  const [w, h] = [(c.width * cos + c.depth * sin) / 2, (c.width * sin + c.depth * cos) / 2];
  return c.x - w > -0.01 && c.x + w < f.length + 0.01 && c.y - h > -0.01 && c.y + h < f.height - f.low + 0.01;
}

/** Odstup zad předmětu od vyduté stěny, aby jeho rohy nebyly ve zdi; jiný kus drží zády přímo na ploše. */
function hollowOff(m: Model, it: Item, h: FaceHost, width: number): number {
  return 'wall' in h && isWallFixture(m, it) ? hollowGap(faceLine(m, h.wall, h.face), width) : 0;
}

/** Drží kus na ploše: panel částí svého rubu, ostatní středem. */
function onSide(m: Model, it: Item, mount: FaceMount, f: SideFrame): boolean {
  if (!itemTemplateOf(m, it)?.panel) {
    const wall = 'wall' in mount.host && isWallFixture(m, it);
    const past = wall && 'wall' in mount.host && onWallFace(m, mount.host, mount.u);
    const along = past || (mount.u >= 0 && mount.u <= f.length);
    // Předmět stojící nebo visící u stěny drží, dokud na ni dosáhne spodkem (radiátor u nízké předstěny).
    const reach = wall ? mount.v - (itemShape(m, it)?.height ?? 0) / 2 : mount.v;
    return along && mount.v >= f.low && reach <= f.height - (wall ? 1 : 0);
  }
  const s = ownShape(m, it);
  const rings = f.low
    ? [sideRect(f.length, f.height).map((p) => ({ x: p.x, y: Math.max(p.y, f.low) }))]
    : f.rings;
  const angle = mirroredU(f) ? -mount.angle : mount.angle;
  return !!s && holds(rings, { ...mount, angle }, s.width, s.height);
}

/** Poloha kusu na svislé ploše; null = plocha zanikla, kus na ní nedrží nebo výřez jde přes hranu dílce. */
export function sidePose(m: Model, it: Item, mount: FaceMount) {
  const f = sideFrame(m, mount.host, mount.side, mount.u);
  if (!f) return null;
  const on = { ...it, mount, rotation: f.facing };
  if (!onSide(m, on, mount, f)) return null;
  const s = itemShape(m, on);
  const h = s?.height ?? 0;
  const point = toPlan(f, mount.u, softLift(m, on, mount) + hollowOff(m, on, mount.host, s?.width ?? 0));
  const elevation = f.z0 + mount.v - h / 2 - floorOf(m, f);
  const pose = { storeyId: f.storeyId, point, rotation: f.facing, elevation };
  if (!sideCutouts(m, { ...on, ...pose }, mount).every((c) => within(f, c))) return null;
  return pose;
}

/** Uložení na svislé ploše z dnešní polohy kusu (zadní hrana na líci) s natočením `angle`; null = nedrží na ní. */
export function sideMountAt(
  m: Model,
  it: Item,
  host: FaceHost,
  side: MountSide,
  angle: number,
): FaceMount | null {
  const at = { kind: 'face' as const, host, side, angle };
  const u = 'wall' in host ? wallFrame(m, host)?.along(it.point) : undefined;
  const f = sideFrame(m, host, side, u);
  if (!f) return null;
  const h = itemShape(m, { ...it, mount: { ...at, u: 0, v: 0 } })?.height ?? 0;
  const mount: FaceMount = {
    ...at,
    u: u ?? dot(sub(it.point, f.origin), f.ex),
    v: it.elevation + floorOf(m, f) + h / 2 - f.z0,
  };
  return onSide(m, { ...it, mount }, mount, f) ? mount : null;
}
