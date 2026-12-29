// Elektro prvek jde se svou stěnou (koncepce 3, základ 4), stejně jako otvor (opening/follow.ts):
// po každém příkazu se poloha po stěně přepočítá podle změny referenční čáry hostitele. Když hostitel
// zmizí nebo se zkrátí a pod prvkem stojí jiná stěna (nová i dřívější – revize 39-1), prvek se do ní
// přenese; jinak zaniká se stěnou (průřezová pravidla: stěna → onDelete 'electro') a příkaz to ohlásí.
import { usableModel } from '../draw-guard/drawable.ts';
import { dist, dot, nearestOnPath, pathLength, sub, type Path, type Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { lengthAt, stationAt } from '../opening/along.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import { allWalls, findWall, wallSection } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import { electroBehind } from '../wall-front/electro.ts';
import { electroFrame } from './place.ts';
import type { ElectroElement } from './types.ts';
import { fracAt } from '../wall/taper.ts';

const TOL = 1e-6;

/** Nová vzdálenost po stěně (stejná pravidla jako u otvoru, prvek má nulovou šířku). */
export function followOffset(s: number, before: Path, after: Path): number {
  const sameStart = dist(before.start, after.start) < TOL;
  const sameEnd = dist(before.end, after.end) < TOL;
  const lb = pathLength(before);
  const la = pathLength(after);
  if (sameStart || Math.abs(la - lb) < TOL) return s;
  if (sameEnd) return la - (lb - s);
  return lengthAt(after, stationAt(before, s).point);
}

/** Přenese prvek na stěnu `w` tak, aby zůstal na stejném místě a na stejné straně. */
export function hostOnWall(m: Model, el: ElectroElement, w: Wall, p: Vec2): ElectroElement {
  const offset = lengthAt(w.path, p);
  const st = stationAt(w.path, offset);
  const o = dot(sub(p, st.point), st.normal);
  const f = wallSection(m, w, undefined, fracAt(w, offset)).faces;
  const side = Math.abs(o - f.ref) <= Math.abs(o - f.opp) ? 'ref' : 'opp';
  return { ...el, storeyId: w.storeyId, host: { kind: 'wall', wallId: w.id, offset, side } };
}

/** Leží bod v těle stěny (mezi líci a konci, s tolerancí 1 mm)? */
function inBody(m: Model, w: Wall, p: Vec2): boolean {
  const s = lengthAt(w.path, p);
  if (s < -1 || s > pathLength(w.path) + 1) return false;
  const st = stationAt(w.path, s);
  const o = dot(sub(p, st.point), st.normal);
  const f = wallSection(m, w, undefined, fracAt(w, s)).faces;
  return o >= Math.min(f.ref, f.opp) - 1 && o <= Math.max(f.ref, f.opp) + 1;
}

/**
 * Náhradní hostitel pod bodem prvku (revize 39-1): stěna vzniklá tímto příkazem, na jejíž referenční čáře
 * (do tloušťky) bod leží, má přednost; jinak stěna, která už stála a bod leží v jejím těle. `skip` = dosavadní
 * hostitel (zkrácená stěna).
 */
export function hostAt(
  before: Model,
  after: Model,
  el: Pick<ElectroElement, 'storeyId'>,
  p: Vec2,
  skip?: string,
): Wall | undefined {
  let best: { w: Wall; d: number; fresh: boolean } | undefined;
  for (const w of allWalls(usableModel(after))) {
    if (w.id === skip || w.storeyId !== el.storeyId || w.outline) continue;
    const fresh = !before.elements[w.id];
    const d = nearestOnPath(w.path, p).distance;
    const hit = fresh ? d <= wallSection(after, w).thickness + 1 : inBody(after, w, p);
    if (!hit || (best && (best.fresh ? !fresh || d >= best.d : !fresh && d >= best.d))) continue;
    best = { w, d, fresh };
  }
  return best?.w;
}

/** Hláška o prvcích, které zanikly se stěnou (česká čísla: 1 prvek, 2–4 prvky, 5 prvků). */
export function lostElectroNote(n: number): string {
  if (n === 1) return 'Se stěnou zanikl 1 elektro prvek (Zpět ho vrátí).';
  const few = n >= 2 && n <= 4;
  return `Se stěnou ${few ? 'zanikly' : 'zaniklo'} ${n} elektro ${few ? 'prvky' : 'prvků'} (Zpět je vrátí).`;
}

/**
 * Přepočítá elektro prvky po příkazu: poloha po stěně, nový hostitel, zánik se stěnou. Prvek, pod kterým po
 * zániku nebo zkrácení hostitele žádná stěna nezbyla, zanikne (průřezová pravidla: stěna → elektro) a počet
 * se zapíše do `notes` (upozornění příkazu) – nikdy potichu.
 */
export function followElectro(before: Model, after: Model, notes?: string[]): Model {
  const els = after.electroElements;
  if (!els || !Object.keys(els).length) return after;
  const cascade = rulesFor('wall').onDelete.includes('electro');
  const next: Record<string, ElectroElement> = { ...els };
  const gone = new Set<string>();
  let changed = false;
  for (const el of Object.values(els)) {
    const h = el.host;
    if (h.kind !== 'wall') continue;
    const a = findWall(after, h.wallId);
    const b = findWall(before, h.wallId);
    const prev = before.electroElements?.[el.id];
    if (a && b && a.path !== b.path && prev?.host.kind === 'wall' && prev.host.wallId === h.wallId) {
      const offset = followOffset(h.offset, b.path, a.path);
      // Prvek za koncem stěny (rozdělení, zkrácení, oříznutí): přejde na stěnu, která pod ním stojí.
      const out = offset < -1 || offset > pathLength(a.path) + 1;
      const p = out && electroFrame(before, el)?.origin;
      const w = p && hostAt(before, after, el, p, a.id);
      const back = out && !w && b.front ? electroBehind(before, after, el, b.front) : null;
      if (w && p) next[el.id] = hostOnWall(after, el, w, p);
      else if (back) next[el.id] = back;
      else if (out && cascade) gone.add(el.id);
      else if (Math.abs(offset - h.offset) > 1e-9) next[el.id] = { ...el, host: { ...h, offset } };
      changed ||= next[el.id] !== el || gone.has(el.id);
    } else if (!a) {
      const p = b && electroFrame(before, el)?.origin;
      // Smazaná předstěna: prvek se vrátí na stěnu za ní, stejně jako předmět.
      const back = b?.front ? electroBehind(before, after, el, b.front) : null;
      const w = p && !back && hostAt(before, after, el, p);
      if (back) next[el.id] = back;
      else if (w && p) next[el.id] = hostOnWall(after, el, w, p);
      else if (cascade) gone.add(el.id);
      changed = true;
    }
  }
  if (!changed) return after;
  if (gone.size) notes?.push(lostElectroNote(gone.size));
  const kept = Object.entries(next).filter(([id]) => !gone.has(id));
  return { ...after, electroElements: Object.fromEntries(kept) };
}
