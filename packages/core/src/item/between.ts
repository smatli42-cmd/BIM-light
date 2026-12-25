// Panel mezi dvěma kusy nábytku (STAV-nabytek-atyp / panel 5): sedák nebo opěrák drží na bocích obou skříní. Mezera se
// měří mezi dílci, které v jeho výšce a hloubce opravdu stojí (ustoupený sokl ani deska nad ním ji nezúží); šířka
// se z ní převezme s vůlí na každé straně. Skříně musí stát vedle sebe čelem stejným směrem.
import { boardBox, cabinetFrame, toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import { isFront } from '../cabinet/roles.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { itemTemplateOf, ownShape } from './frame.ts';
import type { BetweenMount } from './mount-types.ts';
import { fieldCount, gridOf } from './panel-grid.ts';
import { fullParams, paramsProblem } from './templates/spec.ts';
import type { Item, ItemParams } from './types.ts';

/** Vůle mezi panelem a bokem skříně na každé straně (mm) – potah se nedře. */
export const BETWEEN_CLEARANCE = 2;
/** O kolik smí být pevný panel užší než mezera, aby ještě držel na podpěrách (mm). */
export const BETWEEN_SLACK = 10;
const TOUCH = 1;

interface Box {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  readonly z0: number;
  readonly z1: number;
}

/** Dva kusy v soustavě levého: dílce s výškami nad podlahou, společná přední a zadní hrana, nižší horní hrana. */
interface Pair {
  readonly f: CabinetFrame;
  readonly angle: number;
  readonly storeyId: Id;
  readonly left: readonly Box[];
  readonly right: readonly Box[];
  readonly front: number;
  readonly back: number;
  readonly top: number;
}

/** Poloha panelu mezi skříněmi a míry převzaté z mezery. */
export interface BetweenPlace {
  readonly storeyId: Id;
  readonly point: { readonly x: number; readonly y: number };
  readonly rotation: number;
  readonly elevation: number;
  readonly params: ItemParams;
}

export interface BetweenState {
  /** Světlá šířka mezery v místě panelu (mm); chybí = nejde změřit. */
  readonly gap?: number;
  /** Délka podpěry na jednom boku (mm): hloubka sedáku nebo výška opěráku. */
  readonly support?: number;
  readonly place?: BetweenPlace;
  /** Proč panel mezi skříněmi nedrží; chybí = sedí. */
  readonly problem?: string;
}

const label = (c: Cabinet) => c.mark || c.name || 'bez označení';
const mm = (n: number) => String(Math.round(n * 10) / 10);

function boxesOf(m: Model, c: Cabinet, base: CabinetFrame): Box[] {
  const f = cabinetFrame(m, c);
  return c.boards
    .filter((b) => !isFront(b))
    .map((b) => {
      const k = boardBox(b);
      const p = toLocal(base, toPlan(f, k.x, k.y));
      const z = c.elevation + k.z;
      return { x0: p.x, x1: p.x + k.dx, y0: p.y, y1: p.y + k.dy, z0: z, z1: z + k.dz };
    });
}

const lowest = (l: readonly Box[], k: keyof Box) => Math.min(...l.map((b) => b[k]));
const highest = (l: readonly Box[], k: keyof Box) => Math.max(...l.map((b) => b[k]));

function pairOf(m: Model, ids: BetweenMount['cabinets']): Pair | string {
  const [a, b] = ids.map((id) => (id ? m.cabinets?.[id] : undefined));
  if (!a || !b)
    return 'skříň vedle něj byla smazaná – dej ho mezi jiné dvě skříně (mount.cabinets), nebo ho uvolni';
  if (a.id === b.id) return 'panel potřebuje dvě různé skříně';
  if (a.storeyId !== b.storeyId) return `skříně ${label(a)} a ${label(b)} jsou v různých podlažích`;
  const turn = (((b.angle - a.angle) % 360) + 360) % 360;
  if (Math.min(turn, 360 - turn) > 0.5)
    return `skříně ${label(a)} a ${label(b)} nestojí vedle sebe čelem stejným směrem`;
  const f = cabinetFrame(m, a);
  const [own, other] = [boxesOf(m, a, f), boxesOf(m, b, f)];
  if (!own.length || !other.length) return `skříň ${label(own.length ? b : a)} nemá dílce`;
  const mid = (l: readonly Box[]) => lowest(l, 'x0') + highest(l, 'x1');
  const [left, right] = mid(own) <= mid(other) ? [own, other] : [other, own];
  return {
    ...{ f, angle: a.angle, storeyId: a.storeyId, left, right },
    front: Math.max(lowest(own, 'y0'), lowest(other, 'y0')),
    back: Math.min(highest(own, 'y1'), highest(other, 'y1')),
    top: Math.min(highest(own, 'z1'), highest(other, 'z1')),
  };
}

/** Pás, ve kterém panel leží: hloubka y a výška z v soustavě dvojice. */
type Band = Pick<Box, 'y0' | 'y1' | 'z0' | 'z1'>;

function bandOf(p: Pair, mount: BetweenMount, size: { t: number; other: number }): Band {
  const both = mount.fit === 'both';
  if (mount.pose === 'seat') {
    const y0 = p.front + mount.offset;
    return { y0, y1: both ? p.back : y0 + size.other, z0: mount.level - size.t, z1: mount.level };
  }
  const y1 = p.back - mount.offset;
  return { y0: y1 - size.t, y1, z0: mount.level, z1: both ? p.top : mount.level + size.other };
}

/** Líce boků v pásu panelu; text = na které straně panel nemá na čem držet. */
function gapIn(m: Model, mount: BetweenMount, p: Pair, k: Band): { x0: number; x1: number } | string {
  const meets = (b: Box) =>
    Math.min(b.y1, k.y1) - Math.max(b.y0, k.y0) > TOUCH &&
    Math.min(b.z1, k.z1) - Math.max(b.z0, k.z0) > TOUCH;
  const [l, r] = [p.left.filter(meets), p.right.filter(meets)];
  if (!l.length || !r.length) {
    const what =
      mount.pose === 'seat' ? `ve výšce sedu ${mm(mount.level)} mm` : `ve výšce ${mm(mount.level)} mm`;
    const names = mount.cabinets
      .map((id) => (id ? m.cabinets?.[id] : undefined))
      .map((c) => (c ? label(c) : ''));
    return `${what} nemá panel na ${l.length || r.length ? 'jedné straně' : 'žádné straně'} bok, na kterém by držel (skříně ${names.join(', ')})`;
  }
  const [x0, x1] = [highest(l, 'x1'), lowest(r, 'x0')];
  return x1 - x0 > TOUCH ? { x0, x1 } : 'mezi skříněmi není žádná mezera';
}

function widthProblem(width: number, gap: number): string | null {
  const over = width - gap;
  if (over > 0.01) return `panel je o ${mm(over)} mm širší než mezera ${mm(gap)} mm`;
  if (-over > BETWEEN_SLACK)
    return `panel je o ${mm(-over)} mm užší než mezera ${mm(gap)} mm – nedrží na bocích`;
  return null;
}

/** Míry, poloha a problém panelu mezi skříněmi podle jejich dnešního místa. */
export function betweenState(m: Model, it: Item, mount: BetweenMount): BetweenState {
  const t = itemTemplateOf(m, it);
  if (!t?.panel) return { problem: 'mezi skříně jde vložit jen čalouněný panel' };
  const p = pairOf(m, mount.cabinets);
  if (typeof p === 'string') return { problem: p };
  const own = ownShape(m, it);
  if (!own) return { problem: 'typ panelu neexistuje' };
  const band = bandOf(p, mount, { t: own.depth, other: own.height });
  const gap = gapIn(m, mount, p, band);
  if (typeof gap === 'string') return { problem: gap };
  const wide = gap.x1 - gap.x0;
  const other = mount.pose === 'seat' ? band.y1 - band.y0 : band.z1 - band.z0;
  const full = fullParams(t, it.params);
  // Sedák z víc polí potřebuje pod sebou jednu desku, jinak by prostřední pole neměla na čem ležet.
  const whole = fieldCount(gridOf(t, full)) > 1 ? { ...full, joined: true } : full;
  const params = t.panel.fit(whole, {
    ...(mount.fit !== 'none' && { width: Math.floor(wide - 2 * BETWEEN_CLEARANCE + 1e-6) }),
    ...(mount.fit === 'both' && { height: Math.floor(other + 1e-6) }),
  });
  const why = paramsProblem(t, params);
  const s = why ? own : (ownShape(m, { ...it, params }) ?? own);
  const [x, y1] = [(gap.x0 + gap.x1) / 2, mount.pose === 'seat' ? band.y0 + s.height : band.y1];
  const place = {
    ...{ storeyId: p.storeyId, point: toPlan(p.f, x, y1), rotation: p.angle },
    elevation: mount.pose === 'seat' ? mount.level - s.depth : mount.level,
    params: why ? it.params : params,
  };
  const problem = why ?? widthProblem(s.width, wide);
  return { gap: wide, support: s.height, place, ...(problem && { problem }) };
}

/** Uložení po posunu panelu samotného: posun do hloubky mění odsazení, svislý výšku; do strany drží mezera. */
export function movedBetween(m: Model, it: Item, mount: BetweenMount): BetweenMount | null {
  const at = betweenState(m, it, mount).place;
  const c = m.cabinets?.[mount.cabinets[0] ?? ''];
  if (!at || !c) return null;
  // Otočený samotný panel se nikam neposunul – natočení mu dávají skříně.
  const turn = (((it.rotation - at.rotation) % 360) + 360) % 360;
  if (Math.min(turn, 360 - turn) > 0.5) return mount;
  const f = cabinetFrame(m, c);
  const [was, now] = [toLocal(f, at.point), toLocal(f, it.point)];
  const width = ownShape(m, it)?.width ?? 0;
  if (Math.abs(now.x - was.x) > width / 2) return null;
  const r = (v: number) => Math.round(v * 100) / 100;
  const deep = now.y - was.y;
  return {
    ...mount,
    offset: r(mount.offset + (mount.pose === 'seat' ? deep : -deep)),
    level: r(mount.level + it.elevation - at.elevation),
  };
}
