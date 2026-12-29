// Předstěna po příkazu (základ 4): záda leží na líci stěny za ní a jdou s ním. Kopie, rozdělená nebo sloučená stěna:
// předstěna přejde na líc, který za ní opravdu je. Nezbyl-li žádný, zůstane jako samostatná stěna a příkaz to řekne.
import { faceRun } from '../fixture/run.ts';
import { followOffset } from '../electro/follow.ts';
import type { FaceLine } from '../fixture/face-line.ts';
import { dist, dot, nearestOnPath } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { putElements } from '../model/update.ts';
import { findWall } from '../wall/queries.ts';
import type { Wall } from '../wall/types.ts';
import {
  allFronts,
  hostLine,
  isFlipped,
  lineBehind,
  offLine,
  seat,
  spanOn,
  type FrontSpan,
  type FrontWall,
} from './place.ts';
import { withoutWalls } from './without.ts';

/** Předstěna odtažená od stěny dál už u ní nestojí (mm; jako předmět na stěně). */
const REACH = 300;
/** Kopie a rozdělená stěna: líc musí být přímo za zády (mm). */
const TOUCH = 5;
const SAME = 0.01;

/** Konec, který stál v rohu, v něm zůstane i po posunu boční stěny. */
function cornered(
  before: Model,
  m: Model,
  was: FaceLine,
  line: FaceLine,
  id: string,
  a: FrontSpan,
  b: FrontSpan,
) {
  const [r0, r1] = [
    faceRun(withoutWalls(before, [id]), was, (a.lo + a.hi) / 2),
    faceRun(withoutWalls(m, [id]), line, (b.lo + b.hi) / 2),
  ];
  const at = (side: 'left' | 'right', old: number, now: number) =>
    r0[side].kind === 'corner' && r1[side].kind === 'corner' && Math.abs(r0[side].t - old) < 1
      ? r1[side].t
      : now;
  return { lo: at('left', a.lo, b.lo), hi: at('right', a.hi, b.hi) };
}

type Place = { readonly line: FaceLine; readonly span: FrontSpan; readonly flipped: boolean };

/** Místo podle dnešní polohy předstěny. */
const placed = (line: FaceLine, w: FrontWall): Place => ({
  ...{ line, span: spanOn(line, w.path) },
  flipped: isFlipped(line, w.path),
});

/** Leží na líci aspoň polovina předstěny? */
function onMost(line: FaceLine, s: FrontSpan): boolean {
  const over = Math.min(s.hi, line.ends[1]) - Math.max(s.lo, line.ends[0]);
  return over > (s.hi - s.lo) / 2;
}

/** Změnila se stěna za předstěnou, předstěna sama se nehnula: jde s lícem. */
function carried(before: Model, m: Model, w: FrontWall, line: FaceLine): Place | null {
  const was = hostLine(before, w.front, w.storeyId);
  if (!was) return null;
  const old = spanOn(was, w.path);
  const move = (t: number) => line.toT(followOffset(was.toU(t), was.wall.path, line.wall.path));
  const [a, b] = [move(old.lo), move(old.hi)];
  const raw = { lo: Math.min(a, b), hi: Math.max(a, b) };
  const flipped = isFlipped(was, w.path);
  const span = cornered(before, m, was, line, w.id, old, raw);
  if (onMost(line, raw)) return { line, span, flipped };
  // Zkrácená stěna: předstěna mezi rohy se zkrátí s ní. Rozdělená: patří k části, která je za ní.
  return (
    behind(m, w, TOUCH) ?? (span.hi - span.lo > 1 && onMost(line, span) ? { line, span, flipped } : null)
  );
}

function behind(m: Model, w: FrontWall, reach: number): Place | null {
  const line = lineBehind(m, w, reach);
  return line && placed(line, w);
}

/** Předstěna posunutá sama, zkopírovaná nebo vložená: zůstane u svého líce, je-li opravdu za ní. */
function seated(m: Model, w: FrontWall, line: FaceLine, reach: number): Place | null {
  const { depth, parallel } = offLine(m, line, w);
  const at = placed(line, w);
  return parallel && Math.abs(depth) <= reach && onMost(line, at.span) ? at : null;
}

/** Líc za předstěnou; stěně s přehozenou stranou se líce prohodí a předstěna zůstane ve své místnosti. */
function lineOf(before: Model, m: Model, w: FrontWall): FaceLine | null {
  const line = hostLine(m, w.front, w.storeyId);
  const was = hostLine(before, w.front, w.storeyId);
  const turned = line && was && was.wall.path === line.wall.path && dot(was.at(0).out, line.at(0).out) < 0;
  return turned
    ? hostLine(m, { ...w.front, face: w.front.face === 'ref' ? 'opp' : 'ref' }, w.storeyId)
    : line;
}

/** Líc a úsek předstěny po příkazu; null = za zády už žádná stěna není. */
function placeOf(before: Model, m: Model, w: FrontWall): Place | null {
  const prev = findWall(before, w.id);
  const line = lineOf(before, m, w);
  const still = !!prev?.front && prev.path === w.path && prev.front.wallId === w.front.wallId;
  if (still) return (line && carried(before, m, w, line)) ?? behind(m, w, TOUCH);
  const reach = prev ? REACH : TOUCH;
  return (line && seated(m, w, line, reach)) ?? behind(m, w, reach);
}

const sameSeat = (w: FrontWall, s: ReturnType<typeof seat>) =>
  w.front.wallId === s.front.wallId &&
  w.front.face === s.front.face &&
  w.referenceLine === s.referenceLine &&
  w.side === s.side &&
  w.path.kind === 'line' &&
  dist(w.path.start, s.path.start) < SAME &&
  dist(w.path.end, s.path.end) < SAME;

/** Tak blízko předstěny musí být změněná stěna, aby se jí mohla týkat (mm od její čáry). */
const NEAR = 1500;

/** Změnila se stěna u předstěny? Příkaz jinde v domě nechá předstěny být a nic se nepočítá. */
function nearChange(before: Model, m: Model): (w: FrontWall) => boolean {
  if (before.wallTypes !== m.wallTypes || !allFronts(m).length) return () => true;
  const ids = new Set([...Object.keys(before.elements), ...Object.keys(m.elements)]);
  const walls = [...ids].flatMap((id): Wall[] => {
    if (before.elements[id] === m.elements[id]) return [];
    return [findWall(before, id), findWall(m, id)].flatMap((w) => w ?? []);
  });
  return (w) =>
    walls.some(
      (o) =>
        o.id === w.id ||
        o.id === w.front.wallId ||
        [w.path.start, w.path.end].some((p) => nearestOnPath(o.path, p).distance < NEAR),
    );
}

/** Předstěny po příkazu. */
export function followFronts(before: Model, m: Model, notes?: string[]): Model {
  if (before.elements === m.elements && before.wallTypes === m.wallTypes) return m;
  const touched = nearChange(before, m);
  const changed = allFronts(m).flatMap((w): Wall[] => {
    if (!touched(w)) return [];
    const at = placeOf(before, m, w);
    if (at && at.span.hi - at.span.lo > 1) {
      const s = seat(at.line, at.span, at.flipped);
      return sameSeat(w, s) ? [] : [{ ...w, ...s, front: { ...w.front, ...s.front } }];
    }
    notes?.push('Předstěna už nestojí u žádné stěny a zůstala jako samostatná stěna.');
    const { front: _front, ...rest } = w;
    return [rest];
  });
  return changed.length ? putElements(m, changed) : m;
}
