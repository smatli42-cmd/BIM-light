// Výběr položek v dialogu Převzít nastavení / Uložit do šablony: část → id vybraných položek. Čisté funkce
// (bez rozhraní), aby šly testovat; co výběr udělá, počítá jádro (dotaz project.standardsPreview).
import type { StandardsPreview, StandardsPreviewPart, StandardsState } from '@bim-light/core';

/** Vybrané položky po částech (klíč části → id položek zdroje). */
export type Picked = Readonly<Record<string, readonly string[]>>;

/** Parametr `parts` příkazu: jen části s aspoň jednou položkou (prázdný objekt = nic). */
export const partsParam = (picked: Picked): Record<string, string[]> =>
  Object.fromEntries(
    Object.entries(picked)
      .filter(([, ids]) => ids.length)
      .map(([k, ids]) => [k, [...ids]]),
  );

export function toggleItem(picked: Picked, part: string, id: string): Picked {
  const now = picked[part] ?? [];
  return { ...picked, [part]: now.includes(id) ? now.filter((x) => x !== id) : [...now, id] };
}

/** Zaškrtnutí části: vše, nebo nic (když už je vybrané všechno). */
export function togglePart(picked: Picked, part: StandardsPreviewPart): Picked {
  const all = part.items.map((i) => i.id);
  const full = all.length > 0 && all.every((id) => picked[part.key]?.includes(id));
  return { ...picked, [part.key]: full ? [] : all };
}

/** Stav zaškrtávátka části: none / some / all. */
export function partCheck(picked: Picked, part: StandardsPreviewPart): 'none' | 'some' | 'all' {
  const n = part.items.filter((i) => picked[part.key]?.includes(i.id)).length;
  return n === 0 ? 'none' : n === part.items.length ? 'all' : 'some';
}

/** Výběr všech položek v daných stavech (rychlé volby „vše, co se liší“, „jen nové“, „změny šablony“). */
export function pickByState(preview: StandardsPreview, states: readonly StandardsState[]): Picked {
  const out: Record<string, string[]> = {};
  for (const part of preview.parts) {
    const ids = part.items.filter((i) => states.includes(i.state)).map((i) => i.id);
    if (ids.length) out[part.key] = ids;
  }
  return out;
}

/** Stavy, které má smysl převzít ze šablony projektu samy: novinky a změny jen na straně šablony. */
export const TEMPLATE_NEWS: readonly StandardsState[] = ['new', 'template-changed'];
export const ANY_CHANGE: readonly StandardsState[] = [
  'new',
  'differs',
  'template-changed',
  'project-changed',
  'both-changed',
  'removed',
];

const STATE_TEXT: Record<StandardsState, string> = {
  new: 'nové',
  same: 'stejné',
  differs: 'liší se',
  'template-changed': 'změna v šabloně',
  'project-changed': 'změna v projektu',
  'both-changed': 'změněno na obou stranách',
  removed: 'v projektu smazáno',
};
export const stateText = (s: StandardsState): string => STATE_TEXT[s];

const plural = (n: number, one: string, few: string, many: string) =>
  `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;

/** Co se s vybranou položkou stane, slovy; `target` = „projekt“ nebo „šablona“. */
export function actionText(
  i: { action: string | null; as: string; name: string; elements?: number; views?: number; sheets?: number },
  target: string,
): string {
  if (i.action === 'add') return 'přidá se';
  if (i.action === 'rename') return `přidá se jako „${i.as}“`;
  if (i.action === 'skip') return `zůstane (${target} má jiný obsah)`;
  if (i.action === 'same') return i.as !== i.name ? `stejné jako „${i.as}“` : 'beze změny';
  if (i.action !== 'overwrite') return '';
  const warn = [
    i.elements ? `změní ${plural(i.elements, 'prvek', 'prvky', 'prvků')}` : '',
    i.views ? `změní ${plural(i.views, 'pohled', 'pohledy', 'pohledů')}` : '',
    i.sheets ? `změní ${plural(i.sheets, 'výkres', 'výkresy', 'výkresů')}` : '',
  ].filter(Boolean);
  return warn.length ? `přepíše se ⚠ ${warn.join(', ')}` : 'přepíše se';
}

/** Shrnutí pod seznamem: „Přibude 3, přepíše se 2 (změní 14 prvků), kopie 1.“ */
export function summaryText(
  p: Pick<StandardsPreview, 'counts' | 'elementsChanged' | 'viewsChanged'> & { sheetsChanged?: number },
): string {
  const c = p.counts;
  if (c.add + c.overwrite + c.rename === 0) return 'Není vybráno nic, co by se změnilo.';
  const touched = [
    p.elementsChanged ? `změní ${plural(p.elementsChanged, 'prvek', 'prvky', 'prvků')}` : '',
    p.viewsChanged ? `${plural(p.viewsChanged, 'pohled', 'pohledy', 'pohledů')}` : '',
    p.sheetsChanged ? `${plural(p.sheetsChanged, 'výkres', 'výkresy', 'výkresů')}` : '',
  ].filter(Boolean);
  const parts = [
    c.add ? `přibude ${c.add}` : '',
    c.overwrite ? `přepíše se ${c.overwrite}${touched.length ? ` (${touched.join(', ')})` : ''}` : '',
    c.rename ? `jako kopie ${c.rename}` : '',
    c.skip ? `zůstane ${c.skip}` : '',
  ].filter(Boolean);
  const text = parts.join(', ');
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}
