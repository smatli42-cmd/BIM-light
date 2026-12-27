// Tah na líci desky v editoru skříně (E4b, standard-rucni-kresleni 2.3–2.12): řada háčků, věšáková lišta
// a zrcadlo / sklo na obkladové desce se táhnou v pohledu na čelo (lokální x, z). Přichycení se značkou:
// na střed desky, k hranám desky (zrcadlo), do řady s jiným kováním (výška), jinak po 10 mm; free = po 1 mm.
// Číslo při tahu: odstup od levé hrany a od spodku desky. Jádro jen počítá – změnu dělá příkaz.
import type { Vec2 } from '../geometry/index.ts';
import { boardBox, type LocalBox } from './frame.ts';
import { fittingBoxes, FITTING_PREFIX, itemBox } from './fittings.ts';
import type { Board, Cabinet } from './types.ts';

export type FaceTarget =
  { readonly kind: 'fitting'; readonly id: string } | { readonly kind: 'board'; readonly id: string };

export interface FaceDrag {
  readonly command: { readonly name: string; readonly params: Record<string, unknown> };
  /** Přichycený bod (lokální x, z) – roh / začátek taženého. */
  readonly at: Vec2;
  readonly label: string;
  /** Vodítka v lokálních souřadnicích (x, z). */
  readonly guides: readonly (readonly [Vec2, Vec2])[];
}

const inBox = (k: LocalBox, p: Vec2, tol: number) =>
  p.x >= k.x - tol && p.x <= k.x + k.dx + tol && p.y >= k.z - tol && p.y <= k.z + k.dz + tol;

/** Tažitelná věc na líci pod bodem (lokální x, z): háček / lišta, jinak zrcadlo nebo sklo na výšku. */
export function faceTargetAt(c: Cabinet, p: Vec2, tol: number): FaceTarget | null {
  for (const f of c.fittings ?? []) {
    if (f.kind !== 'hook' && f.kind !== 'hangerRail') continue;
    // Na boku a příčce je kování v pohledu na čelo z boku – tah po hloubce tu nejde.
    if (c.boards.find((b) => b.id === f.host)?.orientation === 'side') continue;
    if (fittingBoxes(c, f).some((bs) => inBox(itemBox(bs), p, tol))) return { kind: 'fitting', id: f.id };
  }
  const b = c.boards.find(
    (x) =>
      (x.role === 'mirror' || x.role === 'glass') && x.orientation === 'front' && inBox(boardBox(x), p, tol),
  );
  return b ? { kind: 'board', id: b.id } : null;
}

/** Deska, na které věc leží: obkladová deska / dílec na výšku za ní (největší). */
function hostOf(c: Cabinet, own: LocalBox, skip: string): LocalBox | null {
  const behind = c.boards
    .filter((b) => b.id !== skip && b.orientation === 'front' && b.role !== 'mirror')
    .map(boardBox)
    .filter((k) => k.y >= own.y - 0.5 && k.x < own.x + own.dx && k.x + k.dx > own.x)
    .sort((a, z) => z.dx * z.dz - a.dx * a.dz);
  return behind[0] ?? null;
}

interface Axis {
  v: number;
  label: string | null;
  guide: number | null;
}

/** Hodnota po ose: nejbližší z kandidátů do `tol`, jinak po 10 mm (free = po 1 mm). */
function snapAxis(
  raw: number,
  cands: readonly { v: number; label: string; at: number }[],
  free: boolean,
  tol: number,
): Axis {
  if (free) return { v: Math.round(raw), label: null, guide: null };
  let best: (typeof cands)[number] | null = null;
  for (const c of cands)
    if (Math.abs(c.v - raw) <= tol && (!best || Math.abs(c.v - raw) < Math.abs(best.v - raw))) best = c;
  return best
    ? { v: Math.round(best.v), label: best.label, guide: best.at }
    : { v: Math.round(raw / 10) * 10, label: null, guide: null };
}

const mm = (v: number) => `${Math.round(v)} mm`;

/** Výsledek tahu věci `t` o posun `d` (lokální x, z). */
export function faceDrag(c: Cabinet, t: FaceTarget, d: Vec2, free: boolean, tol: number): FaceDrag | null {
  if (t.kind === 'fitting') return fittingDrag(c, t.id, d, free, tol);
  const b = c.boards.find((x) => x.id === t.id);
  return b ? boardDrag(c, b, d, free, tol) : null;
}

function fittingDrag(c: Cabinet, id: string, d: Vec2, free: boolean, tol: number): FaceDrag | null {
  const f = c.fittings?.find((x) => x.id === id);
  const items = f ? fittingBoxes(c, f) : [];
  const host = f && c.boards.find((b) => b.id === f.host);
  if (!f || !host || !items.length) return null;
  const k = boardBox(host);
  const all = itemBox(items.flat());
  const first = itemBox(items[0] ?? []);
  const zc = first.z + first.dz / 2;
  const mid = k.x + k.dx / 2;
  const x = snapAxis(first.x + d.x, [{ v: mid - all.dx / 2, label: 'na střed desky', at: mid }], free, tol);
  const others = (c.fittings ?? [])
    .filter((o) => o.id !== id && o.host === f.host && o.kind !== 'graphic')
    .flatMap((o) =>
      fittingBoxes(c, o)
        .slice(0, 1)
        .map((bs) => itemBox(bs)),
    )
    .map((o) => ({ v: o.z + o.dz / 2, label: 'v řadě s kováním', at: o.z + o.dz / 2 }));
  const z = snapAxis(zc + d.y, others, free, tol);
  const guides: [Vec2, Vec2][] = [];
  if (x.guide !== null)
    guides.push([
      { x: mid, y: k.z },
      { x: mid, y: k.z + k.dz },
    ]);
  if (z.guide !== null)
    guides.push([
      { x: k.x, y: z.v },
      { x: k.x + k.dx, y: z.v },
    ]);
  const nums = `od kraje ${mm(x.v - k.x)} · výška ${mm(z.v - k.z)}`;
  return {
    command: { name: 'cabinet.updateFitting', params: { cabinetId: c.id, fittingId: id, x: x.v, z: z.v } },
    at: { x: x.v, y: z.v },
    label: [x.label, z.label, nums].filter(Boolean).join(' · '),
    guides,
  };
}

function boardDrag(c: Cabinet, b: Board, d: Vec2, free: boolean, tol: number): FaceDrag {
  const own = boardBox(b);
  const k = hostOf(c, own, b.id) ?? own;
  const edges = (len: number, hostLo: number, hostLen: number, name: [string, string]) => [
    { v: hostLo, label: name[0], at: hostLo },
    { v: hostLo + hostLen - len, label: name[1], at: hostLo + hostLen },
    { v: hostLo + (hostLen - len) / 2, label: 'na střed desky', at: hostLo + hostLen / 2 },
  ];
  const x = snapAxis(own.x + d.x, edges(own.dx, k.x, k.dx, ['k levé hraně', 'k pravé hraně']), free, tol);
  const z = snapAxis(own.z + d.y, edges(own.dz, k.z, k.dz, ['ke spodní hraně', 'k horní hraně']), free, tol);
  const guides: [Vec2, Vec2][] = [];
  if (x.guide !== null)
    guides.push([
      { x: x.guide, y: k.z },
      { x: x.guide, y: k.z + k.dz },
    ]);
  if (z.guide !== null)
    guides.push([
      { x: k.x, y: z.guide },
      { x: k.x + k.dx, y: z.guide },
    ]);
  const nums = `od kraje ${mm(x.v - k.x)} · od spodku ${mm(z.v - k.z)}`;
  return {
    command: { name: 'cabinet.setBoard', params: { cabinetId: c.id, boardId: b.id, x: x.v, z: z.v } },
    at: { x: x.v, y: z.v },
    label: [x.label, z.label, nums].filter(Boolean).join(' · '),
    guides,
  };
}

/** Id výběru taženého (pro zvýraznění). */
export const faceTargetId = (t: FaceTarget) => (t.kind === 'fitting' ? FITTING_PREFIX + t.id : t.id);
