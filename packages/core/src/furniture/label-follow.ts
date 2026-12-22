// Popiska nábytku jde se svým kusem (základ 4: geometrie k hostiteli): `tip` navázané popisky = střed kusu na
// výkrese, kolečko (`elbow`) se po změně kusu posune o stejný vektor. Popiska, kterou příkaz sám posunul,
// nebo vložil, zůstane, kde je, a jen se jí obnoví střed kusu.
import type { DraftItem } from '../drafting/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { pieceOutline } from './piece-outline.ts';
import { isTagShape } from './tag.ts';

const same = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y) < 1e-6;

/** Popiska v `before` se stejnou polohou – poloha je tedy od minula, ne z příkazu. */
function untouched(before: Model, d: DraftItem): boolean {
  const old = before.drafts[d.id]?.shape;
  if (!old || !isTagShape(old) || !isTagShape(d.shape)) return false;
  return same(old.elbow, d.shape.elbow) && same(old.tip, d.shape.tip);
}

export function followLabels(before: Model, m: Model): Model {
  if (before === m) return m;
  const moved: Record<string, DraftItem> = {};
  for (const d of Object.values(m.drafts)) {
    const s = d.shape;
    if (!isTagShape(s) || !s.link) continue;
    const c = pieceOutline(m, s.link.elementId, d.owner)?.center;
    if (!c || same(c, s.tip)) continue;
    const elbow = untouched(before, d)
      ? { x: s.elbow.x + c.x - s.tip.x, y: s.elbow.y + c.y - s.tip.y }
      : s.elbow;
    moved[d.id] = { ...d, shape: { ...s, tip: c, elbow } };
  }
  return Object.keys(moved).length ? { ...m, drafts: { ...m.drafts, ...moved } } : m;
}
