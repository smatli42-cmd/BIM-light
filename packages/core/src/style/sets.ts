// Styl jako úplná sada (návrh šablon a pohledů 2, etapa SP1): pořadí stylů v přepínači sad a v okně
// Nastavení zobrazení, styly skryté z přepínače a kdo styl používá (pohledy, 3D pohledy, řezy, pohledy
// místnosti) – podle toho se ptá mazání s náhradou a hlásí dotaz style.summary.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { DisplaySettings, Style, StylePresetKey } from './types.ts';

/** Styly v pořadí přepínače sad: podle `order`, styl bez pořadí za ostatními (v pořadí vzniku). */
export function orderedStyles(d: DisplaySettings): Style[] {
  const list = Object.values(d.styles);
  const rank = (s: Style, i: number) => s.order ?? list.length + i;
  return list
    .map((s, i) => [s, rank(s, i)] as const)
    .sort((a, b) => a[1] - b[1])
    .map(([s]) => s);
}

/** Styly v přepínači sad nahoře: bez skrytých; jsou-li skryté všechny, ukáže všechny. */
export function switcherStyles(d: DisplaySettings): Style[] {
  const all = orderedStyles(d);
  const shown = all.filter((s) => !s.hidden);
  return shown.length ? shown : all;
}

/** Pořadí 0…n-1 podle `orderedStyles`, styl `moveId` přesunutý na pozici `to` (jinak beze změny). */
export function renumberStyles(d: DisplaySettings, moveId?: Id, to?: number): Record<Id, Style> {
  const list = orderedStyles(d);
  const from = list.findIndex((s) => s.id === moveId);
  if (from >= 0 && to !== undefined) {
    const [moved] = list.splice(from, 1);
    if (moved) list.splice(Math.max(0, Math.min(to, list.length)), 0, moved);
  }
  return Object.fromEntries(list.map((s, order) => [s.id, { ...s, order }]));
}

const PRESET_BY_NAME: Readonly<Record<string, StylePresetKey>> = { Studie: 'study', Projekt: 'project' };

/** Nový projekt: styly dostanou pořadí, předlohu (Studie / Projekt / Elektro) a výchozí fázi „vše“. */
export function withStyleSets(d: DisplaySettings): DisplaySettings {
  const styles = Object.values(d.styles).map((s, order): Style => {
    const presetOf = s.id === 'style-electro' ? 'electro' : (PRESET_BY_NAME[s.name] ?? null);
    return { phaseFilterId: null, order, presetOf, ...s };
  });
  return { ...d, styles: Object.fromEntries(styles.map((s) => [s.id, s])) };
}

/** Co styl používá: uložené pohledy a pracovní okna podlaží, 3D pohledy, řezy a pohledy místnosti. */
export interface StyleUsers {
  readonly views: readonly Id[];
  readonly views3d: readonly Id[];
  readonly sections: readonly Id[];
  readonly roomElevations: readonly Id[];
}

export function styleUsers(m: Model, styleId: Id): StyleUsers {
  const ids = (rec: Readonly<Record<Id, { id: Id; styleId: Id }>>) =>
    Object.values(rec)
      .filter((v) => v.styleId === styleId)
      .map((v) => v.id);
  return {
    views: ids(m.views),
    views3d: ids(m.views3d),
    sections: ids(m.sections),
    roomElevations: ids(m.roomElevations),
  };
}

/** Počet pohledů všeho druhu, které styl používají. */
export const styleUserCount = (u: StyleUsers): number =>
  u.views.length + u.views3d.length + u.sections.length + u.roomElevations.length;
