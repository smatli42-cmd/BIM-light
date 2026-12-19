// Úrovně podlaží v řezu jako ovladatelné čáry (správa podlaží 2026-12-01, vzor Revit Levels): čára úrovně
// se chytá u značek na koncích (praporek a dva řádky „2.NP“ / „+3,000“, mimo budovu, kde nic jiného není).
// Tažení mění úroveň podlaží (storey.update elevation), klik na výšku ji dá přepsat, dvojklik na název
// přejmenuje (storey.update name) – jen příkazy, stejně jako AI.
import type { Id } from '../ids/index.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import type { Primitive } from '../drawing/primitives.ts';
import { drawSection } from './draw.ts';
import { LEVEL_LEFT, STOREY_LEVEL_ROLE } from './levels.ts';
import { STOREY_NAME_ROLE, STOREY_VALUE_ROLE } from './storey-mark.ts';

/** Značka úrovně na jednom konci čáry: kde je a co píše. */
export interface StoreyLevelMark {
  readonly side: 'left' | 'right';
  /** Kotva textů (mm výkresu) – vnitřní okraj textu u praporku. */
  readonly x: number;
  readonly nameY: number;
  readonly valueY: number;
  readonly name: string;
  readonly value: string;
}

export interface StoreyLevelHit {
  readonly storeyId: Id;
  /** Úroveň podlaží (mm nad ±0,000) = výška čáry na výkrese. */
  readonly z: number;
  /** Začátek a konec čáry (mm výkresu) – kreslení náhledu při tažení. */
  readonly x0: number;
  readonly x1: number;
  readonly marks: readonly StoreyLevelMark[];
  /** Jen u zásahu: čeho se bod dotkl – názvu, výšky, nebo praporku / čáry. */
  readonly part?: 'name' | 'value' | 'mark';
}

type Text = Extract<Primitive, { kind: 'text' }>;

function marksOf(texts: readonly Text[], id: Id): StoreyLevelMark[] {
  const mine = texts.filter((t) => t.source.elementId === id);
  return mine
    .filter((t) => t.source.role === STOREY_NAME_ROLE)
    .flatMap((n) => {
      const v = mine.find((t) => t.source.role === STOREY_VALUE_ROLE && t.at.x === n.at.x);
      if (!v) return [];
      const side = n.align === 'right' ? ('left' as const) : ('right' as const);
      return [{ side, x: n.at.x, nameY: n.at.y, valueY: v.at.y, name: n.text, value: v.text }];
    });
}

/** Úrovně podlaží, které řez kreslí (čáry přes celý výkres a značky na koncích). */
export function sectionStoreyLevels(model: Model, sectionId: Id): StoreyLevelHit[] {
  const prims = drawSection(model, sectionId).primitives;
  const texts = prims.filter((p): p is Text => p.kind === 'text');
  const out: StoreyLevelHit[] = [];
  for (const p of prims) {
    if (p.kind !== 'line' || p.source.role !== STOREY_LEVEL_ROLE || !p.source.elementId) continue;
    const [a, b] = p.points;
    const id = p.source.elementId;
    if (a && b) out.push({ storeyId: id, z: a.y, x0: a.x, x1: b.x, marks: marksOf(texts, id) });
  }
  return out;
}

/** Pás značky na konci čáry: od konce čáry ven i dovnitř o šířku místa pro značku (texty rostou ven). */
function inBand(l: StoreyLevelHit, m: StoreyLevelMark, x: number, w: number, tol: number): boolean {
  const end = m.side === 'left' ? l.x0 : l.x1;
  return x >= end - w - tol && x <= end + w + tol;
}

/** Čára úrovně podlaží pod bodem `p` v pásu značky na některém konci (tolerance `tol` v mm výkresu), nebo null. */
export function sectionStoreyLevelAt(
  model: Model,
  sectionId: Id,
  p: Vec2,
  tol: number,
): StoreyLevelHit | null {
  const w = LEVEL_LEFT * (model.sections[sectionId]?.scale ?? 100);
  let best: StoreyLevelHit | null = null;
  for (const l of sectionStoreyLevels(model, sectionId)) {
    const m = l.marks.find((x) => inBand(l, x, p.x, w, tol));
    if (!m) continue;
    // Praporek a texty leží nad čarou: pás sahá od čáry po horní okraj názvu.
    const top = m.nameY + (m.nameY - m.valueY) * 0.7;
    if (p.y < l.z - tol || p.y > top) continue;
    if (best && Math.abs(p.y - l.z) >= Math.abs(p.y - best.z)) continue;
    const mid = (m.nameY + m.valueY) / 2;
    const textFrom = m.valueY - (m.nameY - m.valueY) * 0.6;
    const part = p.y >= mid ? 'name' : p.y >= textFrom ? 'value' : 'mark';
    best = { ...l, part };
  }
  return best;
}
