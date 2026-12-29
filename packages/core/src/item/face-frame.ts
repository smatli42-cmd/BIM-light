// Soustava plochy hostitele (navrh-jednotny-predmet 3.2, etapa J1): jedna funkce pro pracovní desku, desku
// stolu a vodorovný dílec skříně, horní i spodní líc. Soustava = soustava skříně (x po čele doprava, y dozadu),
// u dílce posunutá do jeho rohu (u po délce, v po šířce jako výřez v rovině dílce), u pracovní desky soustava
// skříňky, na které kus leží (`host.cabinet`; chybí = první skříňka desky). Kus na ploše: (u, v) = střed kusu, angle = natočení v ploše; poloha v půdorysu a výška
// se z toho dopočítají (základ 4: geometrie k hostiteli).
import { boardOutlinePolygon } from '../cabinet/board-outline.ts';
import { cabinetBox, cabinetFrame, toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { insideRing } from '../covering/clip-line.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { allWorktops, worktopCabinets, worktopGeometry } from '../worktop/geometry.ts';
import { cutsInside } from './face-cuts.ts';
import { sideFrame, sideMountAt, sidePose } from './side-face.ts';
import { itemShape, itemTemplateOf } from './frame.ts';
import { faceOf, isUpright, type FaceHost, type FaceMount, type MountSide } from './mount-types.ts';
import { holds, type PanelSpot } from './panel-area.ts';
import { faceHeight } from './seating/shape.ts';
import { softLift } from './soft-lift.ts';
import type { Item } from './types.ts';

/** Soustava plochy: počátek a osy v půdorysu, z0 = výška líce nad ±0, obrys plochy v (u, v). */
export interface FaceFrame extends CabinetFrame {
  readonly storeyId: Id;
  /** Natočení osy u (°), = natočení skříně. */
  readonly angle: number;
  readonly rings: readonly (readonly Vec2[])[];
}

const norm = (a: number) => {
  const r = ((a % 360) + 360) % 360;
  return Math.abs(r - 360) < 1e-9 ? 0 : r;
};

function worktopFrame(m: Model, id: Id, side: MountSide, anchor?: Id): FaceFrame | null {
  const w = m.worktops?.[id];
  const g = w && worktopGeometry(m, w);
  const cabs = w ? worktopCabinets(m, w) : [];
  const c = cabs.find((x) => x.id === anchor) ?? cabs[0];
  if (!w || !g || !c) return null;
  const f = cabinetFrame(m, c);
  const rings = g.outline.map((o) => o.outer.map((p) => toLocal(f, p)));
  return { ...f, z0: side === 'top' ? g.z1 : g.z0, storeyId: w.storeyId, angle: c.angle, rings };
}

function boardFrame(m: Model, cabinetId: Id, boardId: string, side: MountSide): FaceFrame | null {
  const c = m.cabinets?.[cabinetId];
  const b = c?.boards.find((x) => x.id === boardId);
  if (!c || !b || b.orientation !== 'flat') return null;
  const f = cabinetFrame(m, c);
  const z0 = f.z0 + b.z + (side === 'top' ? b.thickness : 0);
  const origin = toPlan(f, b.x, b.y);
  return { ...f, origin, z0, storeyId: c.storeyId, angle: c.angle, rings: [boardOutlinePolygon(b)] };
}

/**
 * Soustava plochy hostitele; null = hostitel zanikl (smazaná deska, dílec nebo stěna), nebo tuhle stranu nemá.
 * `u` = místo na obloukové stěně.
 */
export function faceFrame(m: Model, host: FaceHost, side: MountSide, u?: number): FaceFrame | null {
  if (isUpright(side)) return sideFrame(m, host, side, u);
  if ('worktop' in host) return worktopFrame(m, host.worktop, side, host.cabinet);
  return 'board' in host ? boardFrame(m, host.board[0], host.board[1], side) : null;
}

const inside = (f: FaceFrame, l: Vec2) => f.rings.some((r) => insideRing(l, r));

/** Drží kus na vodorovné ploše: panel částí svého rubu (smí přesahovat), ostatní středem. */
function onFlat(m: Model, it: Item, f: FaceFrame, at: PanelSpot): boolean {
  if (!itemTemplateOf(m, it)?.panel) return inside(f, { x: at.u, y: at.v });
  const s = itemShape(m, it);
  return !!s && holds(f.rings, at, s.width, s.depth);
}

/** Střed kusu v půdorysu (bod je střed zadní hrany, čelo ve směru natočení). */
function centreOf(m: Model, it: Item): Vec2 {
  const d = (itemShape(m, it)?.depth ?? 0) / 2;
  const a = (it.rotation * Math.PI) / 180;
  return { x: it.point.x + Math.sin(a) * d, y: it.point.y - Math.cos(a) * d };
}

/**
 * Výška spodku kusu na ploše nad podlažím: na horním líci leží spodek, má-li model díl výřez, leží na líci
 * horní podstava výřezu (dřez o vanu níž, J2), u jiného osazení líc podle něj; kus osazený pod desku má okraj
 * na jejím spodním líci. Pod spodním lícem visí o výšku kusu níž.
 */
function faceElevation(m: Model, it: Item, f: FaceFrame, { host, side }: FaceMount): number {
  const floor = m.storeys[f.storeyId]?.elevation ?? 0;
  const s = itemShape(m, it);
  if (side === 'bottom') return f.z0 - (s?.height ?? 0) - floor;
  const z = s?.seat?.kind === 'under' ? (faceFrame(m, host, 'bottom')?.z0 ?? f.z0) : f.z0;
  return z - (s ? faceHeight(s) : 0) - floor;
}

/**
 * Poloha kusu z uložení na ploše; null = hostitel zanikl, střed kusu už na ploše neleží, nebo jeho výřez
 * přesahuje plochu (J3).
 */
export function facePose(m: Model, it: Item, mount: FaceMount) {
  if (isUpright(mount.side)) return sidePose(m, it, mount);
  const f = faceFrame(m, mount.host, mount.side);
  if (!f) return null;
  const rotation = norm(f.angle + mount.angle);
  // Tvar kusu závisí na uložení (osazení platí jen na horním líci).
  const at = { ...it, mount, rotation };
  if (!onFlat(m, at, f, mount)) return null;
  const c = toPlan(f, mount.u, mount.v);
  const back = centreOf(m, { ...at, point: { x: 0, y: 0 } });
  const point = { x: c.x - back.x, y: c.y - back.y };
  const lift = softLift(m, at, mount) * (mount.side === 'top' ? 1 : -1);
  const elevation = faceElevation(m, at, f, mount) + lift;
  if (mount.side === 'top' && !cutsInside(m, { ...at, point, elevation }, f)) return null;
  return { storeyId: f.storeyId, point, rotation, elevation };
}

/** Skříňka pracovní desky pod bodem (v jejím půdorysu); žádná = dosavadní, jinak první skříňka desky. */
function anchorUnder(m: Model, h: { worktop: Id; cabinet?: Id }, p: Vec2): FaceHost {
  const w = m.worktops?.[h.worktop];
  const cabs = w ? worktopCabinets(m, w) : [];
  const under = cabs.find((c) => {
    const k = cabinetBox(c);
    const l = toLocal(cabinetFrame(m, c), p);
    return l.x >= k.x && l.x <= k.x + k.dx && l.y >= k.y && l.y <= k.y + k.dy;
  });
  const c = under ?? cabs.find((x) => x.id === h.cabinet) ?? cabs[0];
  return c ? { worktop: h.worktop, cabinet: c.id } : { worktop: h.worktop };
}

/**
 * O kolik se kus v místě (u, v) pracovní desky otočí, aby stál čelem jako skříňka pod ním (°); deska do L má druhou
 * řadu kolmo, varná deska i dřez tam patří čelem do místnosti (zkušební stavby 5-6). Jiná plocha neotáčí.
 */
export function turnUnder(m: Model, host: FaceHost, side: MountSide, at: { u: number; v: number }): number {
  const f = 'worktop' in host ? faceFrame(m, host, side) : null;
  if (!f || !('worktop' in host)) return 0;
  const under = anchorUnder(m, host, toPlan(f, at.u, at.v));
  const c = 'cabinet' in under ? m.cabinets[under.cabinet ?? ''] : undefined;
  return c ? norm(Math.round((c.angle - f.angle) * 1e6) / 1e6) : 0;
}

/**
 * Uložení na ploše z dnešní polohy kusu; null = hostitel neexistuje nebo kus leží mimo plochu. Na svislé ploše
 * z půdorysu nejde poznat otočení v ní – platí `angle`, jinak dosavadní.
 */
export function faceMountAt(
  m: Model,
  it: Item,
  host: FaceHost,
  side: MountSide,
  angle = faceOf(it)?.angle ?? 0,
): FaceMount | null {
  if (isUpright(side)) return sideMountAt(m, it, host, side, angle);
  // Tvar pro střed: panel na vodorovné ploše leží, i když dosud stál jinde.
  const lying = { ...it, mount: { kind: 'face' as const, host, side, u: 0, v: 0, angle: 0 } };
  const centre = centreOf(m, lying);
  const h = 'worktop' in host ? anchorUnder(m, host, centre) : host;
  const f = faceFrame(m, h, side);
  if (!f) return null;
  const l = toLocal(f, centre);
  const at = { u: l.x, v: l.y, angle: norm(it.rotation - f.angle) };
  return onFlat(m, lying, f, at) ? { kind: 'face', host: h, side, ...at } : null;
}

/** Kandidát plochy pod bodem: hostitel a výška líce. */
interface Hit {
  readonly host: FaceHost;
  readonly z: number;
}

/** Vodorovné dílce skříně pro líc: horní = nejvyšší dílce skříně, spodní = nejnižší. */
function edgeBoards(c: Cabinet, side: MountSide) {
  const flat = c.boards.filter((b) => b.orientation === 'flat');
  if (side === 'top') {
    const top = Math.max(...flat.map((b) => b.z + b.thickness));
    return flat.filter((b) => b.z + b.thickness >= top - 1);
  }
  const low = Math.min(...flat.map((b) => b.z));
  return flat.filter((b) => b.z <= low + 1);
}

function boardHits(m: Model, storeyId: Id, p: Vec2, side: MountSide): Hit[] {
  return Object.values(m.cabinets ?? {})
    .filter((c) => c.storeyId === storeyId)
    .flatMap((c) =>
      edgeBoards(c, side).flatMap((b): Hit[] => {
        const f = boardFrame(m, c.id, b.id, side);
        return f && inside(f, toLocal(f, p)) ? [{ host: { board: [c.id, b.id] }, z: f.z0 }] : [];
      }),
    );
}

/**
 * Plocha pod bodem při vkládání (klik vybere plochu, Rozhodl Code 4 – jen jednou): horní líc = pracovní
 * deska, jinak nejvyšší horní dílec skříně nebo deska stolu; spodní líc = nejvyšší spodní dílec skříně
 * (digestoř pod horní skříňkou). null = pod bodem žádná plocha.
 */
export function faceUnder(m: Model, storeyId: Id, p: Vec2, side: MountSide): FaceHost | null {
  if (isUpright(side)) return null; // svislý líc jen se zadaným hostitelem (J6)
  if (side === 'top')
    for (const w of allWorktops(m)) {
      const f = w.storeyId === storeyId ? worktopFrame(m, w.id, side) : null;
      if (f && inside(f, toLocal(f, p))) return { worktop: w.id };
    }
  const hits = boardHits(m, storeyId, p, side).sort((a, b) => b.z - a.z);
  return hits[0]?.host ?? null;
}

/** Střed kusu v půdorysu (pro výběr plochy pod kusem). */
export const itemCentre = centreOf;
