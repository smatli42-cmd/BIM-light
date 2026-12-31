// Obrys, který příkaz otočil celý (návrhy 30. 12., B2): body mají dál stejná čísla. Přepočet kót a zábradlí
// (dimension/outline-follow.ts, railing/edge-remap.ts) pozná přečíslování podle polohy bodů – a obdélník
// otočený o 180° kolem svého středu by měl za přečíslovaný. Porovnává se proto s obrysem po otočení.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

const PARTS = ['elements', 'slabOpenings', 'drafts'] as const;
type Rec = { readonly outline?: object; readonly shape?: object };
type Records = Readonly<Record<Id, Rec>>;

const turned = new WeakSet<object>();
const formOf = (r: Rec | undefined): object | undefined => r?.outline ?? r?.shape;

/** Zapamatuje si obrysy, které otočení (ne zrcadlení) změnilo. */
export function markTurned(before: Model, after: Model): Model {
  for (const part of PARTS) {
    const [a, b] = [before[part] as Records, after[part] as Records];
    if (a === b) continue;
    for (const [id, r] of Object.entries(b)) {
      const form = formOf(r);
      if (form && a[id] && formOf(a[id]) !== form) turned.add(form);
    }
  }
  return after;
}

/** Model před příkazem s obrysy, které příkaz `raw` jen otočil, už v nové poloze (pro porovnání čísel hran). */
export function withTurnedOutlines(before: Model, raw: Model): Model {
  let m = before;
  for (const part of PARTS) {
    const [a, b] = [before[part] as Records, raw[part] as Records];
    if (a === b) continue;
    const moved = Object.entries(b).filter(([id, r]) => {
      const form = formOf(r);
      return !!form && !!a[id] && formOf(a[id]) !== form && turned.has(form);
    });
    if (moved.length) m = { ...m, [part]: { ...a, ...Object.fromEntries(moved) } };
  }
  return m;
}
