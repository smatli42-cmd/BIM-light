// Přichycení kusu na ploše při ručním umístění (docs/maketa-menu-nabytku.md 5: „Přichytí se na hrany a osy desky a na
// sousední panel“): kraje a osa plochy, kraje a osy kusů, které na ní už jsou. Kus drží uvnitř plochy, větší než
// plocha jde na její střed; s Alt (tol = 0) platí přesně místo kurzoru a kus smí přesahovat.
import type { Model } from '../model/types.ts';
import { worktopCabinets } from '../worktop/geometry.ts';
import { cabinetBox, cabinetFrame, toLocal, toPlan } from '../cabinet/frame.ts';
import { faceFrame } from './face-frame.ts';
import { faceExtent, type FaceRange } from './face-edges.ts';
import type { FaceSpot } from './face-spot.ts';
import { faceOf, hostKey, type FaceMount } from './mount-types.ts';
import type { Item } from './types.ts';

/** Čára přichycení přes celou plochu: stálé u (svislá) nebo stálé v (vodorovná). */
export interface FaceGuide {
  readonly axis: 'u' | 'v';
  readonly at: number;
}

export interface FaceSnap {
  readonly mount: FaceMount;
  readonly guides: readonly FaceGuide[];
  readonly label: string | null;
  /** Kolik míst je v dosahu (klávesa C je střídá). */
  readonly count: number;
}

interface Mark {
  /** Střed kusu po přichycení a čára, ke které se přichytil. */
  readonly to: number;
  readonly line: number;
  readonly label: string;
}

/** Kusy na téže straně téhož hostitele. */
export const itemsOnFace = (m: Model, mount: Pick<FaceMount, 'host' | 'side'>, except?: string): Item[] =>
  Object.values(m.items).filter((x) => {
    const f = faceOf(x);
    return (
      x.id !== except &&
      x.status !== 'demolished' &&
      f?.side === mount.side &&
      hostKey(f.host) === hostKey(mount.host)
    );
  });

/** Místa pro střed kusu velikosti `size` mezi `a` a `b`. */
const edgesOf = (a: number, b: number, size: number): Mark[] => [
  { to: (a + b) / 2, line: (a + b) / 2, label: 'osa' },
  { to: a + size / 2, line: a, label: 'hrana' },
  { to: b - size / 2, line: b, label: 'hrana' },
];

/** Sousední kus: zarovnat kraj nebo osu, nebo přiložit hned vedle. */
const besideOf = (a: number, b: number, size: number): Mark[] => [
  { to: (a + b) / 2, line: (a + b) / 2, label: 'osa sousedního kusu' },
  { to: a + size / 2, line: a, label: 'kraj sousedního kusu' },
  { to: b - size / 2, line: b, label: 'kraj sousedního kusu' },
  { to: a - size / 2, line: a, label: 'těsně k sousednímu' },
  { to: b + size / 2, line: b, label: 'těsně k sousednímu' },
];

interface Along {
  readonly at: number;
  readonly from: number;
  readonly to: number;
  readonly size: number;
  readonly beside: readonly (readonly [number, number])[];
  /** Osy skříněk pod pracovní deskou. */
  readonly axes: readonly number[];
}

const near = (a: Along, tol: number): Mark[] => {
  const all = [
    ...edgesOf(a.from, a.to, a.size),
    ...a.axes.map((x): Mark => ({ to: x, line: x, label: 'osa skříňky' })),
    ...a.beside.flatMap(([p, q]) => besideOf(p, q, a.size)),
  ];
  const seen = new Set<number>();
  return all
    .filter((x) => Math.abs(x.to - a.at) <= tol)
    .sort((x, y) => Math.abs(x.to - a.at) - Math.abs(y.to - a.at))
    .filter((x) => !seen.has(Math.round(x.to * 10)) && !!seen.add(Math.round(x.to * 10)));
};

/** Kus uvnitř plochy; větší než plocha na její střed. */
function inside(a: Along): number {
  if (a.size >= a.to - a.from) return (a.from + a.to) / 2;
  return Math.min(a.to - a.size / 2, Math.max(a.from + a.size / 2, a.at));
}

export interface SnapOpts {
  readonly angle: number;
  /** Dosah přichycení v mm; 0 = přesně místo kurzoru. */
  readonly tol: number;
  /** Kolikáté místo v dosahu (klávesa C). */
  readonly pick?: number;
  /** Směr, kterým se kus nehýbe (tah v pohledu, který ho neukazuje) – zůstane, jak je. */
  readonly keep?: 'u' | 'v' | undefined;
}

/** Osy skříněk pod pracovní deskou v její rozvinuté ploše: řada podél dává osy v u, řada kolmá osy ve v. */
function cabinetAxes(m: Model, mount: FaceMount): { u: number[]; v: number[] } {
  const out: { u: number[]; v: number[] } = { u: [], v: [] };
  const w = 'worktop' in mount.host ? m.worktops[mount.host.worktop] : undefined;
  const f = w && faceFrame(m, mount.host, mount.side);
  if (!w || !f) return out;
  for (const c of worktopCabinets(m, w)) {
    const [k, fr] = [cabinetBox(c), cabinetFrame(m, c)];
    const mid = toLocal(f, toPlan(fr, k.x + k.dx / 2, k.y + k.dy / 2));
    const along = Math.abs(fr.ex.x * f.ex.x + fr.ex.y * f.ex.y);
    if (along > 0.999) out.u.push(mid.x);
    else if (along < 0.001) out.v.push(mid.y);
  }
  return out;
}

/** Uložení kusu v místě kurzoru s přichycením; null = plocha neexistuje. */
export function snapOnFace(m: Model, it: Item, spot: FaceSpot, o: SnapOpts): FaceSnap | null {
  const base: FaceMount = {
    kind: 'face',
    host: spot.host,
    side: spot.side,
    u: spot.u,
    v: spot.v,
    angle: o.angle,
  };
  const x = faceExtent(m, it, base);
  if (!x) return null;
  const beside = itemsOnFace(m, base, it.id).flatMap((n): FaceSpan[] => {
    const own = faceOf(n) as FaceMount;
    const e = faceExtent(m, n, own);
    return e ? [{ u: [own.u - e.w / 2, own.u + e.w / 2], v: [own.v - e.h / 2, own.v + e.h / 2] }] : [];
  });
  if (!o.tol) return { mount: base, guides: [], label: null, count: 0 };
  const { u, v, ...rest } = snapRect(x, beside, spot, o, cabinetAxes(m, base));
  return { mount: { ...base, u, v }, ...rest };
}

/** Obsazené místo na ploše: rozsah v obou osách. */
export interface FaceSpan {
  readonly u: readonly [number, number];
  readonly v: readonly [number, number];
}

/**
 * Střed obdélníku w × h na ploše v místě kurzoru s přichycením ke krajům, ose a sousedům – kus, háčky i výřez stejně.
 * S dosahem 0 platí přesně místo kurzoru.
 */
export function snapRect(
  x: FaceRange & { readonly w: number; readonly h: number },
  beside: readonly FaceSpan[],
  spot: { readonly u: number; readonly v: number },
  o: Omit<SnapOpts, 'angle'>,
  axes: { readonly u: readonly number[]; readonly v: readonly number[] } = { u: [], v: [] },
): Omit<FaceSnap, 'mount'> & { readonly u: number; readonly v: number } {
  if (!o.tol) return { u: spot.u, v: spot.v, guides: [], label: null, count: 0 };
  const us: Along = {
    at: spot.u,
    from: x.u0,
    to: x.u1,
    size: x.w,
    beside: beside.map((b) => b.u),
    axes: axes.u,
  };
  const vs: Along = {
    at: spot.v,
    from: x.v0,
    to: x.v1,
    size: x.h,
    beside: beside.map((b) => b.v),
    axes: axes.v,
  };
  const [mu, mv] = [o.keep === 'u' ? [] : near(us, o.tol), o.keep === 'v' ? [] : near(vs, o.tol)];
  const free = (axis: 'u' | 'v', a: Along) => (o.keep === axis ? a.at : Math.round(inside(a)));
  const turn = o.pick ?? 0;
  const [pu, pv] = [mu[turn % (mu.length || 1)], mv[turn % (mv.length || 1)]];
  const label = [pu && `vodorovně ${pu.label}`, pv && `svisle ${pv.label}`].filter(Boolean).join(', ');
  return {
    ...{ u: pu?.to ?? free('u', us), v: pv?.to ?? free('v', vs) },
    guides: [
      ...(pu ? [{ axis: 'u' as const, at: pu.line }] : []),
      ...(pv ? [{ axis: 'v' as const, at: pv.line }] : []),
    ],
    label: label || null,
    count: Math.max(mu.length, mv.length),
  };
}
