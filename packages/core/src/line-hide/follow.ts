// Skryté čáry po změně modelu (rozhodl Code 4): prvek posunutý jako celek vezme skrytý úsek s sebou, posun čáry řezu
// taky. Po otočení nebo změně tvaru zůstane úsek na místě – když tam prvek čáru nekreslí, čára se zase ukáže.
import { dist, dot, sub, type Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { rulesFor } from '../rules/cross-rules.ts';
import { hostIdsOf, itemOf, itemStorey, type ModelItem } from '../rules/items.ts';
import { effectiveFrame } from '../section/frame.ts';
import type { Section } from '../section/types.ts';
import { MOVERS } from '../transform/registry.ts';
import type { Vec3 } from '../transform/types.ts';
import type { View } from '../view/types.ts';
import { pathSegs, SAME, segLength } from './edges.ts';
import type { HiddenLine, HiddenLinePart } from './types.ts';

const SAME_SPOT = 0.01;
const NONE: Vec3 = { x: 0, y: 0, z: 0 };

/** Úroveň, od které se měří výška úchytů prvku. */
function levelOf(m: Model, it: ModelItem): number {
  const host = hostIdsOf(it)[0];
  const at = itemStorey(m, it) ?? (host ? itemStorey(m, itemOf(m, host) ?? it) : null);
  return (at && m.storeys[at]?.elevation) || 0;
}

function gripsOf(m: Model, id: Id): Vec3[] {
  const it = itemOf(m, id);
  const key = it && rulesFor(it.kind).selectionKey;
  const mover = key && MOVERS.find((x) => x.key === key);
  if (!it || !mover) return [];
  const z = levelOf(m, it);
  return mover.grips(m, id).map((p) => ({ ...p, z: p.z + z }));
}

/** O kolik se prvek posunul jako celek; změna tvaru nebo otočení = nula. */
export function wholeMove(before: Model, after: Model, id: Id): Vec3 {
  const [was, now] = [gripsOf(before, id), gripsOf(after, id)];
  const [p, q] = [was[0], now[0]];
  if (!p || !q || was.length !== now.length) return NONE;
  const v = { x: q.x - p.x, y: q.y - p.y, z: q.z - p.z };
  const rigid = was.every((a, i) => {
    const b = now[i] as Vec3;
    return Math.hypot(b.x - a.x - v.x, b.y - a.y - v.y, b.z - a.z - v.z) < SAME_SPOT;
  });
  return rigid ? v : NONE;
}

type Shift = (id: Id) => Vec2;

/** Posun kresby prvku v řezu: posun prvku a čáry řezu dohromady; null = řez se díval jinam, čáry nesedí. */
function sectionShiftOf(before: Model, after: Model, was: Section, now: Section, move: (id: Id) => Vec3) {
  const [a, b] = [effectiveFrame(before.sectionPresets, was), effectiveFrame(after.sectionPresets, now)];
  const turned = dist(a.right, b.right) > 1e-6 || dist(a.look, b.look) > 1e-6;
  // Pohled kusu se otáčí s kusem, takže jeho kresba zůstane stejná.
  if (turned) return now.piece ? () => ({ x: 0, y: 0 }) : null;
  const o = sub(a.origin, b.origin);
  return (id: Id): Vec2 => {
    const v = move(id);
    return {
      x: dot(v, b.right) + dot(o, b.right),
      y: b.turn === undefined ? v.z : dot(v, b.look) + dot(o, b.look),
    };
  };
}

/** Posune se díl i podél své čáry? */
const slides = (p: HiddenLinePart, v: Vec2): boolean =>
  pathSegs(p.points).some((s) => Math.abs(dot(v, sub(s[1], s[0]))) > SAME * segLength(s));

function movedLine(line: HiddenLine, m: Model, shift: Shift): HiddenLine | null {
  let same = true;
  const parts = line.parts.flatMap((p): HiddenLinePart[] => {
    if (!itemOf(m, p.elementId)) {
      same = false;
      return [];
    }
    const v = shift(p.elementId);
    if (Math.hypot(v.x, v.y) < 1e-6) return [p];
    same = false;
    const points = p.points.map((q) => ({ x: q.x + v.x, y: q.y + v.y }));
    return [{ ...p, points, ...(slides(p, v) && { slid: true as const }) }];
  });
  if (same) return line;
  return parts.length ? { ...line, parts } : null;
}

/** „1 skrytá čára“, „3 skryté čáry“, „5 skrytých čar“. */
export const hiddenLinesText = (n: number): string =>
  n === 1 ? '1 skrytá čára' : n < 5 ? `${n} skryté čáry` : `${n} skrytých čar`;

/** Záznam bez pole, když žádná čára skrytá není. */
export function withHiddenLines<T extends View | Section>(v: T, lines: readonly HiddenLine[]): T {
  const { hiddenLines: _, ...rest } = v;
  return (lines.length ? { ...rest, hiddenLines: lines } : rest) as T;
}

function followed<T extends View | Section>(v: T, m: Model, shift: Shift | null, notes: string[]): T {
  const lines = v.hiddenLines ?? [];
  if (!shift) {
    notes.push(`„${v.name}“ se dívá jinam: ${hiddenLinesText(lines.length)} se zase kreslí.`);
    return withHiddenLines(v, []);
  }
  const next = lines.map((l) => movedLine(l, m, shift));
  if (next.every((l, i) => l === lines[i])) return v;
  const left = next.filter((l) => l !== null);
  const gone = lines.length - left.length;
  if (gone) notes.push(`„${v.name}“: ${hiddenLinesText(gone)} – záznam zanikl se smazaným prvkem.`);
  return withHiddenLines(v, left);
}

/** Záznamy, které příkaz sám neměnil (skrytí, vrácení a už provedený přepočet zůstanou). */
const own = <T extends View | Section>(before: Readonly<Record<Id, T>>, after: Readonly<Record<Id, T>>) =>
  Object.values(after).filter((v) => v.hiddenLines?.length && before[v.id]?.hiddenLines === v.hiddenLines);

/** Přepočet po příkazu: posune záznamy s prvky a zahodí záznamy smazaných prvků. */
export function followHiddenLines(before: Model, after: Model, notes: string[]): Model {
  if (before === after) return after;
  const views = own(before.views, after.views);
  const sections = own(before.sections, after.sections);
  if (!views.length && !sections.length) return after;
  const moves = new Map<Id, Vec3>();
  const move = (id: Id) => {
    if (!moves.has(id)) moves.set(id, wholeMove(before, after, id));
    return moves.get(id) as Vec3;
  };
  const nextViews = views.map((v) => followed(v, after, move, notes));
  const nextSections = sections.map((s) =>
    followed(s, after, sectionShiftOf(before, after, before.sections[s.id] as Section, s, move), notes),
  );
  const put = <T extends { id: Id }>(rec: Readonly<Record<Id, T>>, was: readonly T[], now: readonly T[]) =>
    now.every((x, i) => x === was[i]) ? rec : { ...rec, ...Object.fromEntries(now.map((x) => [x.id, x])) };
  const out = {
    ...after,
    views: put(after.views, views, nextViews),
    sections: put(after.sections, sections, nextSections),
  };
  return out.views === after.views && out.sections === after.sections ? after : out;
}
