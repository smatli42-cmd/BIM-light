// Kóty 2D po příkazu (kontrola rozdílu ED3/ED4): vazba kóty je pořadové číslo úseku nebo úchytu. Když kótovaná
// položka zmizí, změní druh nebo počet úseků / úchytů (Oříznout, Rozdělit, Spojit, Rozložit, Zaoblit…),
// číslo by tiše ukázalo na jiný úsek – kóta se proto odpojí a zůstane, jak byla vidět před příkazem
// (AutoCAD: kóta ztratí asociativitu). Patří do navázaných přepočtů (commands/follow.ts).
import type { Model } from '../model/types.ts';
import { liveDimPoints } from './dim2d-live.ts';
import { shapeSegments } from './path.ts';
import { shapeVertices } from './transform.ts';
import type { DraftDimRef, DraftItem } from './types.ts';

/** Otisk kótované položky: druh, počet úseků a úchytů (null = chybí nebo je to kóta). */
function print(d: DraftItem | undefined): string | null {
  if (!d || d.shape.kind === 'dim') return null;
  return `${d.shape.kind}|${shapeSegments(d.shape).length}|${shapeVertices(d.shape).length}`;
}

const sameOwner = (a: DraftItem, b: DraftItem) => JSON.stringify(a.owner) === JSON.stringify(b.owner);

/** Platí vazby kóty `d` po příkazu? (položka existuje, stejný vlastník, nepřečíslovaná). */
function holds(b: Model, after: Model, d: DraftItem, refs: readonly DraftDimRef[]): boolean {
  return refs.every((r) => {
    if (!('draftId' in r)) return true;
    const t = after.drafts[r.draftId];
    const now = print(t);
    if (!t || now === null || !sameOwner(t, d)) return false;
    const was = b.drafts[r.draftId];
    return !was || print(was) === now;
  });
}

/** Model `after`, ve kterém jsou kóty s neplatnou nebo přečíslovanou vazbou odpojené (`b` = před příkazem). */
export function followDims(b: Model, after: Model): Model {
  if (after.drafts === b.drafts) return after;
  let drafts = after.drafts;
  for (const d of Object.values(after.drafts)) {
    const s = d.shape;
    if (s.kind !== 'dim' || !s.refs?.length || holds(b, after, d, s.refs)) continue;
    // Kóta příkazem nedotčená: body, jak byla vidět před příkazem; jinak její uložené body.
    const before = b.drafts[d.id];
    const points = before && before.shape === s ? liveDimPoints(b, before, s) : s.points;
    const { refs: _drop, ...rest } = s;
    void _drop;
    drafts = { ...drafts, [d.id]: { ...d, shape: { ...rest, points } } };
  }
  return drafts === after.drafts ? after : { ...after, drafts };
}
