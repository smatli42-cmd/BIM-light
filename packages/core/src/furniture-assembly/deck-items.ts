// Co ke kuchyňské lince patří kromě kusů: pracovní desky, věci na nich, spotřebiče v přihrádkách a digestoř nad deskou.
// Výběr celé linky jsou jen její kusy; kopie proto zbytek doplní sama (průchod nábytkem 2026-12-27).
import { faceOf, slotOf } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import { sourceKey } from '../item/template-for.ts';
import type { Model } from '../model/types.ts';
import type { SelectionIds } from '../transform/types.ts';
import { worktopGeometry } from '../worktop/geometry.ts';
import type { Worktop } from '../worktop/types.ts';
import { worktopsOfAssembly } from './assembly-worktops.ts';
import type { FurnitureAssembly } from './types.ts';

/** Věci ležící na desce. */
export const itemsOnTop = (m: Model, w: Worktop): Item[] =>
  Object.values(m.items ?? {}).filter((it) => {
    const h = faceOf(it)?.host;
    return !!h && 'worktop' in h && h.worktop === w.id;
  });

/** Digestoř stojí sama: patří k desce, je-li její bod nad deskou. */
export function hoodsOver(m: Model, w: Worktop): Item[] {
  const pts = worktopGeometry(m, w)?.outline.flatMap((o) => o.outer) ?? [];
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  return Object.values(m.items ?? {}).filter((it) => {
    const t = m.itemTypes[it.typeId];
    return (
      it.storeyId === w.storeyId &&
      !!t &&
      sourceKey(t.source) === 'hood' &&
      it.point.x > Math.min(...xs) - 100 &&
      it.point.x < Math.max(...xs) + 100 &&
      it.point.y > Math.min(...ys) - 100 &&
      it.point.y < Math.max(...ys) + 100
    );
  });
}

function belongings(m: Model, a: FurnitureAssembly) {
  const tops = worktopsOfAssembly(m, a);
  const inside = Object.values(m.items ?? {}).filter((it) => {
    const slot = slotOf(it);
    return !!slot && a.memberIds.includes(slot.cabinetId);
  });
  return { tops, items: [...inside, ...tops.flatMap((w) => [...itemsOnTop(m, w), ...hoodsOver(m, w)])] };
}

/** Věci linky, které nejsou její kusy: spotřebiče v přihrádkách, věci na deskách a digestoř (3D editoru sestavy). */
export const assemblyBelongings = (m: Model, a: FurnitureAssembly): Item[] => belongings(m, a).items;

/** Výběr ke kopii: ke každé sestavě vybrané celé přidá její desky, věci na nich a spotřebiče. */
export function withAssemblyDecks(m: Model, sel: SelectionIds): SelectionIds {
  const own = new Set(sel.cabinetIds ?? []);
  const whole = own.size
    ? Object.values(m.furnitureAssemblies ?? {}).filter(
        (a) => a.memberIds.length > 0 && a.memberIds.every((id) => own.has(id)),
      )
    : [];
  const all = whole.map((a) => belongings(m, a));
  const worktopIds = all.flatMap((x) => x.tops.map((w) => w.id));
  const itemIds = all.flatMap((x) => x.items.map((it) => it.id));
  return {
    ...sel,
    ...(worktopIds.length && { worktopIds: [...new Set([...(sel.worktopIds ?? []), ...worktopIds])] }),
    ...(itemIds.length && { itemIds: [...new Set([...(sel.itemIds ?? []), ...itemIds])] }),
  };
}
