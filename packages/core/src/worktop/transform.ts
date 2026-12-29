// Pracovní deska v posunu, otočení a zrcadlení: obrys jde se skříňkami sám, ale ruční výřezy jsou v půdorysu
// a přesahy, rohy, spoje po ose a konce řad v soustavě první skříňky – ty se musí zobrazit s ní.
import { cabinetFrame, toLocal, toPlan } from '../cabinet/frame.ts';
import { mirrorSpan } from '../cabinet/mirror.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { isDerivedCutout, type Cutout } from '../cutout/types.ts';
import { apply, rotationAbout, type Similarity } from '../group/placement.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { SelectionIds } from '../transform/types.ts';
import { worktopJointRange, worktopJointSpan } from './geometry.ts';
import type { Worktop, WorktopJunction } from './types.ts';

function mapCutout(c: Cutout, t: Similarity): Cutout {
  if (isDerivedCutout(c)) return c;
  const angle = t.rotationDeg + (t.mirrored ? -c.angle : c.angle);
  const flat = c.points && t.mirrored ? [...c.points].reverse().map((p) => ({ x: p.x, y: 0 - p.y })) : null;
  return { ...c, ...apply(t, c), angle, ...(flat && { points: flat }) };
}

/** Deska s ručními výřezy zobrazenými shodností (výřezy předmětů dopočte cutout/follow.ts). */
export function withMappedCutouts(w: Worktop, t: Similarity): Worktop {
  if (!w.cutouts?.some((c) => !isDerivedCutout(c))) return w;
  return { ...w, cutouts: w.cutouts.map((c) => mapCutout(c, t)) };
}

const otherEnd = (j: WorktopJunction): WorktopJunction => ({
  ...j,
  end: j.end === 'start' ? 'end' : 'start',
});

/** Deska, jejíž skříňky v modelu `m` už jsou zrcadlené shodností `t`. */
export function mirroredWorktop(m: Model, w: Worktop, t: Similarity): Worktop {
  const first = m.cabinets[w.cabinetIds[0] as Id];
  const { left, right, ...depth } = w.overhang;
  const out: Worktop = {
    ...withMappedCutouts(w, t),
    overhang: { ...depth, left: right, right: left },
    ...(w.junctions && { junctions: w.junctions.map(otherEnd) }),
    ...(w.corners && first && { corners: w.corners.map((c) => ({ ...c, x: mirrorSpan(first) - c.x })) }),
  };
  if (!w.joints.length) return out;
  const span = worktopJointSpan(m, out);
  return {
    ...out,
    joints: w.joints
      .map((j) => Number((span - j).toFixed(6)))
      .filter((j) => j > 0)
      .reverse(),
  };
}

/**
 * Výběr doplněný o pracovní desky, jejichž všechny skříňky jsou vybrané: kopie a zrcadlení kuchyně berou desku
 * s sebou, i když sama vybraná není (Revit: prvek vázaný na hostitele; ve skupině group/worktops.ts).
 */
export function withOwnWorktops(m: Model, sel: SelectionIds): SelectionIds {
  const cabs = new Set(sel.cabinetIds ?? []);
  if (!cabs.size) return sel;
  const own = Object.values(m.worktops ?? {}).filter(
    (w) => w.cabinetIds.length && w.cabinetIds.every((id) => cabs.has(id)),
  );
  if (!own.length) return sel;
  return { ...sel, worktopIds: [...new Set([...(sel.worktopIds ?? []), ...own.map((w) => w.id)])] };
}

/** Pohyb skříňky mezi dvěma stavy modelu; null = stojí nebo zmizela. */
function motionOf(a: Cabinet | undefined, b: Cabinet | undefined): Similarity | null {
  if (!a || !b || (a.position === b.position && a.angle === b.angle)) return null;
  const r = rotationAbout({ x: 0, y: 0 }, b.angle - a.angle);
  const p = apply(r, a.position);
  return { ...r, x: b.position.x - p.x, y: b.position.y - p.y };
}

const samePlace = (a: Similarity, b: Similarity) =>
  Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01 && Math.abs(a.rotationDeg - b.rotationDeg) < 1e-6;

/** Společný pohyb všech skříněk desky; null = některá stojí nebo se hýbou různě (mění se tvar desky). */
export function worktopMotion(before: Model, m: Model, w: Worktop): Similarity | null {
  const all = w.cabinetIds.map((id) => motionOf(before.cabinets[id], m.cabinets[id]));
  const first = all[0];
  return first && all.every((x) => x && samePlace(x, first)) ? first : null;
}

/** Spoje desky `w` na stejném místě v půdorysu, když jí zbydou jen skříňky desky `to`; mimo ni zaniknou. */
function jointsOn(m: Model, w: Worktop, to: Worktop): readonly number[] {
  const [a, b] = w.joints.length ? [worktopJointRange(m, w), worktopJointRange(m, to)] : [null, null];
  if (!a || !b) return w.joints;
  return w.joints.flatMap((j) => {
    const p = toLocal(b.axis, toPlan(a.axis, a.lo + j, 0));
    const x = Number((p.x - b.lo).toFixed(6));
    // Kolmé rameno linky má vlastní osu, spoj z druhého ramene na něm není.
    const along = Math.abs(a.axis.ex.x * b.axis.ex.x + a.axis.ex.y * b.axis.ex.y) > 0.999;
    return along && x > 1 && x < b.hi - b.lo - 1 ? [x] : [];
  });
}

/** Deska s jiným seznamem skříněk: rohy převedené do soustavy nové první skříňky, spoje jen na zbylých. */
export function withCabinets(m: Model, w: Worktop, ids: readonly Id[]): Worktop {
  const [a, b] = [m.cabinets[w.cabinetIds[0] as Id], m.cabinets[ids[0] as Id]];
  const corners =
    a && b && a.id !== b.id
      ? w.corners?.map((c) => ({
          ...c,
          ...toLocal(cabinetFrame(m, b), toPlan(cabinetFrame(m, a), c.x, c.y)),
        }))
      : w.corners;
  const junctions = w.junctions?.filter((j) => ids.includes(j.cabinetId));
  const to = { ...w, cabinetIds: ids, ...(corners && { corners }), ...(junctions && { junctions }) };
  return { ...to, joints: jointsOn(m, w, to) };
}
