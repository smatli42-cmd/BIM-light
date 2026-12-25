// Stejné čalouněné panely mají stejné označení (STAV-nabytek-atyp / panel 7; rozhodnutí uživatele 2026-12-22 „Stejné
// skříně budou mít stejnou popisku“): výpis nábytku je pak sečte do jednoho řádku. Stejný = týž typ a míry.
import type { Id } from '../ids/index.ts';
import { itemTemplateOf } from '../item/frame.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { formatMark, furnitureMarks, furniturePieces, withMarks } from './marks.ts';

const keyOf = (it: Item) => JSON.stringify([it.typeId, Object.entries(it.params).sort()]);

/** Skupiny stejných panelů (funkce nábytek) v pořadí přidání. */
function panelGroups(m: Model): Map<string, Item[]> {
  const own = new Set(furniturePieces(m).map((p) => p.id));
  const out = new Map<string, Item[]>();
  for (const it of Object.values(m.items ?? {})) {
    if (!own.has(it.id) || !itemTemplateOf(m, it)?.panel) continue;
    const key = keyOf(it);
    out.set(key, [...(out.get(key) ?? []), it]);
  }
  return out;
}

/** Označení skupiny: nově zapsané, pak to, které drží nezměněný kus, jinak jiné vlastní, jinak nejmenší volné. */
function claimed(b: Model, group: readonly Item[], used: ReadonlySet<string>): string | undefined {
  const was = (it: Item) => b.items?.[it.id];
  const same = group.filter((it) => was(it) && keyOf(was(it) as Item) === keyOf(it));
  // Přepsané označení jednoho kusu platí pro všechny stejné (furniture.setMark, label.setMark).
  const written = same.filter((it) => was(it)?.mark !== it.mark);
  const kept = same.filter((it) => was(it)?.mark === it.mark);
  // Ručně zapsané přežije hromadné číslování.
  const byHand = [...written, ...kept].filter((it) => it.manualMark);
  return [...byHand, ...written, ...kept, ...group]
    .map((it) => it.mark?.trim())
    .find((x) => !!x && !used.has(x));
}

/** Model se společným označením stejných panelů; `b` = model před příkazem. */
export function followPanelMarks(b: Model, m: Model): Model {
  if (b.items === m.items && b.itemTypes === m.itemTypes) return m;
  const groups = [...panelGroups(m).values()];
  if (!groups.length) return m;
  const panels = new Set(groups.flatMap((g) => g.map((it) => it.id)));
  const used = new Set([...furnitureMarks(m)].flatMap(([id, v]) => (panels.has(id) ? [] : [v])));
  const out = new Map<Id, string>();
  let n = 1;
  // Skupina s nezměněným kusem si označení drží, upravený kus dostane nové.
  const held = (g: readonly Item[]) =>
    g.some((it) => b.items?.[it.id] && keyOf(b.items[it.id] as Item) === keyOf(it)) ? 0 : 1;
  for (const g of groups.sort((x, y) => held(x) - held(y))) {
    let mark = claimed(b, g, used);
    while (!mark) {
      const next = formatMark('item', n++);
      if (!used.has(next)) mark = next;
    }
    used.add(mark);
    for (const it of g) if (it.mark !== mark) out.set(it.id, mark);
  }
  return withMarks(m, out);
}
