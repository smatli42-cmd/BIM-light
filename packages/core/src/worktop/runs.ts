// Řady skříněk pod pracovní deskou (E4e, Rozhodl Code 1–3): skříňky stejného natočení s překrývající se
// hloubkou tvoří řadu; obdélník řady s přesahy (boční jen na volném konci, v rohu dosah k zadní hraně).
import { cabinetBox, cabinetFrame, toLocal, toPlan, type CabinetFrame } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Worktop } from './types.ts';

/** Obdélník v lokální soustavě řady (x po čele, y dozadu). */
export interface Run {
  readonly frame: CabinetFrame;
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  /** Skříňky řady (pro spoj rohu, E4f / 2). */
  readonly ids: readonly string[];
  /** Skříňka na levém / pravém konci řady (nabídka spojů v info boxu). */
  readonly startId: string;
  readonly endId: string;
}

const angleKey = (a: number) => (((Math.round(a * 100) / 100) % 360) + 360) % 360;

/** Obálka skříně v soustavě `f` (x0..x1 po čele, y0..y1 do hloubky). */
export function boxIn(m: Model, c: Cabinet, f: CabinetFrame) {
  const own = cabinetFrame(m, c);
  const k = cabinetBox(c);
  const [a, b] = [toPlan(own, k.x, k.y), toPlan(own, k.x + k.dx, k.y + k.dy)].map((p) => toLocal(f, p)) as [
    Vec2,
    Vec2,
  ];
  return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) };
}

/** Řady skříněk: stejné natočení a překrývající se hloubka. */
export function runs(m: Model, cabs: readonly Cabinet[]): Run[] {
  const byAngle = new Map<number, Cabinet[]>();
  for (const c of cabs) byAngle.set(angleKey(c.angle), [...(byAngle.get(angleKey(c.angle)) ?? []), c]);
  return [...byAngle.values()].flatMap((list) => {
    const frame = cabinetFrame(m, list[0] as Cabinet);
    const boxes = list
      .map((c) => ({ ...boxIn(m, c, frame), ids: [c.id], startId: c.id, endId: c.id }))
      .sort((a, b) => a.y0 - b.y0);
    const out: Run[] = [];
    for (const k of boxes) {
      const last = out[out.length - 1];
      if (last && k.y0 < last.y1 - 1)
        out[out.length - 1] = {
          frame,
          x0: Math.min(last.x0, k.x0),
          x1: Math.max(last.x1, k.x1),
          y0: Math.min(last.y0, k.y0),
          y1: Math.max(last.y1, k.y1),
          ids: [...last.ids, ...k.ids],
          startId: k.x0 < last.x0 ? k.startId : last.startId,
          endId: k.x1 > last.x1 ? k.endId : last.endId,
        };
      else out.push({ frame, ...k });
    }
    return out;
  });
}

export const runRing = (r: Run, x0 = r.x0, y0 = r.y0, x1 = r.x1, y1 = r.y1): Vec2[] => [
  toPlan(r.frame, x0, y0),
  toPlan(r.frame, x1, y0),
  toPlan(r.frame, x1, y1),
  toPlan(r.frame, x0, y1),
];

/** Řady dál od sebe už netvoří roh (revize 2026-12-24, RN-15). */
const CORNER_GAP = 1000;

/**
 * Konec řady (x = `at`) leží v rohu s řadou `o`: v pásu její hloubky a po její délce nejvýš `CORNER_GAP`
 * od jejího konce.
 */
function inCorner(r: Run, o: Run, at: number): boolean {
  const ends = [toPlan(r.frame, at, r.y0), toPlan(r.frame, at, r.y1)].map((p) => toLocal(o.frame, p));
  if (ends.some((p) => p.y < o.y0 - 1 || p.y > o.y1 + 1)) return false;
  const xs = ends.map((p) => p.x);
  const gap = Math.max(o.x0 - Math.max(...xs), Math.min(...xs) - o.x1);
  return gap <= CORNER_GAP + 0.5;
}

/**
 * Konec řady (x = `at`) je volný, když neleží v rohu s jinou řadou – v rohu kuchyně do L (konec u stěny
 * nebo na druhé řadě) se boční přesah nedává.
 */
export const freeEnd = (r: Run, others: readonly Run[], at: number): boolean =>
  !others.some((o) => inCorner(r, o, at));

/**
 * O kolik prodloužit konec řady v rohu (konec v pásu jiné řady), aby zadní přesah obešel roh bez zubu: až
 * k zadní hraně druhé řady včetně jejího přesahu vzadu (připomínka uživatele 2026-12-13). Bez přesahu vzadu 0.
 */
export function cornerReach(
  r: Run,
  others: readonly Run[],
  at: number,
  dir: 1 | -1,
  back: number,
  force = false,
): number {
  if (back <= 0 && !force) return 0;
  const p = toPlan(r.frame, at, r.y1);
  let reach = 0;
  for (const o of others) {
    if (!inCorner(r, o, at)) continue;
    const y0 = toLocal(o.frame, p).y;
    const d = toLocal(o.frame, toPlan(r.frame, at + dir, r.y1)).y - y0;
    if (Math.abs(d) < 0.5) continue;
    const t = (o.y1 + back - y0) / d;
    if (t > 0) reach = Math.max(reach, t);
  }
  return reach;
}

export function withOverhang(r: Run, all: readonly Run[], w: Worktop): Vec2[] {
  const o = w.overhang;
  const others = all.filter((x) => x !== r);
  const freeL = freeEnd(r, others, r.x0);
  const freeR = freeEnd(r, others, r.x1);
  const left = freeL ? o.left : cornerReach(r, others, r.x0, -1, o.back);
  const right = freeR ? o.right : cornerReach(r, others, r.x1, 1, o.back);
  return runRing(r, r.x0 - left, r.y0 - o.front, r.x1 + right, r.y1 + o.back);
}
