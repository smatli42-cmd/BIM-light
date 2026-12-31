// Skryté čáry nábytku jen jednou (připomínka 2026-12-27): čárkované obrysy dílců ležící na sobě začínají každý jinde,
// takže si vyplní mezery a vypadají jako plná čára. Překrytý úsek se nakreslí jedním čárkováním a pod plnou hranou
// téhož kusu vůbec. Čáry těsně vedle sebe (spára čel) zůstanou obě, jen začnou
// čárkovat společně, ať v malém měřítku nesplynou.
import type { Primitive } from '../drawing/primitives.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { slotOf } from '../item/mount-types.ts';
import type { Model } from '../model/types.ts';

type Line = Extract<Primitive, { kind: 'line' }>;
export type Seg = readonly [Vec2, Vec2];

/** Totožné čáry se liší nejvýš o tolik (mm); zbytek kratší než 1 mm se nekreslí. */
const SAME = 0.2;
const CRUMB = 1;
/** Takhle blízko (mm na papíře) čáry vedle sebe splývají. */
const CLOSE = 0.3;
/** Kratší společný úsek (mm na papíře) má jen pár čárek, dělit ho nemá smysl. */
const LONG = 10;

const isHidden = (p: Primitive): p is Line =>
  p.kind === 'line' && /^skrytý (dílec|spotřebič)/.test(p.source.role);
const isSolid = (p: Primitive): p is Line =>
  p.kind === 'line' && p.stroke.lineType === 'solid' && p.source.role === 'pohledová hrana';

export const segsOf = (p: Line): Seg[] =>
  p.points.flatMap((a, i): Seg[] => {
    const b = p.points[i + 1] ?? (p.closed ? p.points[0] : undefined);
    return b && Math.hypot(b.x - a.x, b.y - a.y) > 1e-6 ? [[a, b]] : [];
  });
const lengthOf = (p: Line) => segsOf(p).reduce((s, [a, b]) => s + Math.hypot(b.x - a.x, b.y - a.y), 0);

/** Úsek první úsečky, podél kterého jde `o` ve vzdálenosti od `near` do `far`, v mm od začátku; null = nejde. */
export function shared([a, b]: Seg, o: Seg, near = 0, far = SAME): [number, number] | null {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const [dx, dy] = [(b.x - a.x) / len, (b.y - a.y) / len];
  const [p, q] = o.map((v) => ({
    t: (v.x - a.x) * dx + (v.y - a.y) * dy,
    n: (v.y - a.y) * dx - (v.x - a.x) * dy,
  })) as [{ t: number; n: number }, { t: number; n: number }];
  const [from, to] = [Math.max(0, Math.min(p.t, q.t)), Math.min(len, Math.max(p.t, q.t))];
  if (to - from < SAME) return null;
  const off = (t: number) => Math.abs(p.n + ((q.n - p.n) * (t - p.t)) / (q.t - p.t));
  return [off(from), off(to)].every((d) => d >= near && d <= far) ? [from, to] : null;
}

/** Části úseku, na kterých ještě nic neleží. */
function free(s: Seg, taken: readonly Seg[]): Seg[] {
  const [a, b] = s;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const cuts = taken.flatMap((o) => [shared(s, o) ?? []].filter((c) => c.length)) as [number, number][];
  if (!cuts.length) return [s];
  const at = (t: number): Vec2 =>
    t <= 0 ? a : t >= len ? b : { x: a.x + ((b.x - a.x) * t) / len, y: a.y + ((b.y - a.y) * t) / len };
  const out: Seg[] = [];
  let done = 0;
  for (const [from, to] of [...cuts.sort((x, y) => x[0] - y[0]), [len, len] as const]) {
    if (from - done > CRUMB) out.push([at(done), at(from)]);
    done = Math.max(done, to);
  }
  return out;
}

/** Úsek rozdělený tam, kde vedle něj začíná nebo končí jiná blízká čára; `tight` = jde podél ní. */
function besideOthers(s: Seg, all: readonly Seg[], scale: number): { seg: Seg; tight: boolean }[] {
  const [a, b] = s;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const near = all.flatMap((o) => {
    const c = shared(s, o, SAME, CLOSE * scale);
    return c && c[1] - c[0] > LONG * scale ? [c] : [];
  });
  if (!near.length) return [{ seg: s, tight: false }];
  const ts = [...new Set([0, len, ...near.flat()])]
    .sort((x, y) => x - y)
    .filter((t, i, l) => !i || t - (l[i - 1] as number) > 1e-6);
  const at = ts.map((t) =>
    t <= 0 ? a : t >= len - 1e-6 ? b : { x: a.x + ((b.x - a.x) * t) / len, y: a.y + ((b.y - a.y) * t) / len },
  );
  return at.slice(1).map((q, i) => {
    const mid = ((ts[i] as number) + (ts[i + 1] as number)) / 2;
    return { seg: [at[i] as Vec2, q], tight: near.some(([x, y]) => x < mid && mid < y) };
  });
}

/** Úsečka zleva doprava, svislá zdola nahoru: dvě stejně dlouhé vedle sebe pak čárkují stejně. */
const forward = ([a, b]: Seg): Seg =>
  b.x - a.x > SAME || (b.x - a.x > -SAME && b.y > a.y) ? [a, b] : [b, a];

/** Navazující úseky v jedné lomené čáře, ať čárkování běží přes roh; úseky podél blízké čáry samostatně. */
function chained(parts: readonly { seg: Seg; tight: boolean }[]): Vec2[][] {
  const out: Vec2[][] = [];
  const alone: Vec2[][] = [];
  for (const { seg, tight } of parts) {
    const last = out.at(-1);
    if (tight) alone.push([...forward(seg)]);
    else if (last?.at(-1) === seg[0]) last.push(seg[1]);
    else out.push([...seg]);
  }
  const [first, last] = [out[0], out.at(-1)];
  if (first && last && first !== last && last.at(-1) === first[0]) {
    out.pop();
    out[0] = [...last, ...first.slice(1)];
  }
  return [...out, ...alone];
}

/** Kresba řezu, ve které je každý skrytý úsek kusu nejvýš jednou a nikdy pod jeho plnou pohledovou hranou. */
export function hiddenOnce(m: Model, ps: readonly Primitive[], scale: number): Primitive[] {
  const hidden = ps.filter(isHidden);
  if (!hidden.length) return [...ps];
  // Spotřebič v přihrádce patří ke své skříni.
  const piece = (p: Line): Id => {
    const id = p.source.elementId ?? '';
    const it = m.items?.[id];
    return (it && slotOf(it)?.cabinetId) || id;
  };
  const taken = new Map<Id, Seg[]>(hidden.map((p) => [piece(p), []]));
  const kept = new Map<Id, Seg[]>(hidden.map((p) => [piece(p), []]));
  for (const p of ps) if (isSolid(p)) taken.get(piece(p))?.push(...segsOf(p));
  const left = new Map<Line, Seg[]>();
  // Delší obrys zůstane celý, kratší přijde o společné úseky.
  for (const p of [...hidden].sort((a, b) => lengthOf(b) - lengthOf(a))) {
    const own = taken.get(piece(p)) ?? [];
    const parts = segsOf(p).flatMap((s) => free(s, own));
    left.set(p, parts);
    kept.get(piece(p))?.push(...parts);
    own.push(...segsOf(p));
  }
  return ps.flatMap((p) => {
    if (!isHidden(p)) return [p];
    const segs = segsOf(p);
    const parts = (left.get(p) ?? []).flatMap((s) => besideOthers(s, kept.get(piece(p)) ?? [], scale));
    const whole =
      parts.length === segs.length &&
      parts.every(({ seg, tight }, i) => !tight && seg[0] === segs[i]?.[0] && seg[1] === segs[i]?.[1]);
    return whole ? [p] : chained(parts).map((points): Primitive => ({ ...p, points, closed: false }));
  });
}
