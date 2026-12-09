// Náhled převzetí nastavení (dotaz project.standardsPreview, dialog Soubor › Převzít nastavení): po částech
// všechny položky zdroje se stavem proti projektu a u vybraných přesně to, co s nimi udělá příkaz – náhled
// i příkaz počítá tatáž funkce (apply.ts), liší se jen tím, že náhled výsledek zahodí.
import type { IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { applyStandards } from './apply.ts';
import { STANDARDS_PARTS, type StandardsGroup } from './parts.ts';
import type {
  CollisionMode,
  StandardsAction,
  StandardsItem,
  StandardsOptions,
  StandardsReport,
  StandardsSkipped,
  StandardsSource,
} from './types.ts';

export interface StandardsPreviewItem extends Omit<StandardsItem, 'part' | 'action' | 'dependency'> {
  /** Položka je ve výběru (nebo jde jako závislost) – příkaz s ní udělá `action`. */
  readonly selected: boolean;
  readonly dependency: boolean;
  /** Co příkaz udělá; null = položka není vybraná. */
  readonly action: StandardsAction | null;
}

export interface StandardsPreviewPart {
  readonly key: string;
  readonly label: string;
  readonly group: StandardsGroup;
  /** Režim, který pro část platí (z parametrů, jinak výchozí části). */
  readonly mode: CollisionMode;
  readonly items: readonly StandardsPreviewItem[];
  /** Položky zdroje, které převzít nejde (pohled k podlaží, které projekt nemá). */
  readonly unavailable: readonly StandardsSkipped[];
}

export interface StandardsPreview extends Omit<StandardsReport, 'items'> {
  readonly parts: readonly StandardsPreviewPart[];
}

const keyOf = (i: StandardsItem) => `${i.part}/${i.id}`;

/** Náhled: `ids` dává pro každý běh čerstvý generátor zástupných id (model se nemění). */
export function previewStandards(
  project: Model,
  source: StandardsSource,
  o: StandardsOptions,
  ids: () => IdGenerator,
): StandardsPreview {
  const exact = applyStandards(project, source, o, ids()).report;
  const { parts: _sel, ...rest } = o;
  const all = o.parts ? applyStandards(project, source, rest, ids(), false).report : exact;
  const chosen = new Map(exact.items.map((i) => [keyOf(i), i]));
  const parts = STANDARDS_PARTS.map((part): StandardsPreviewPart => {
    const items = all.items
      .filter((i) => i.part === part.key)
      .map(({ part: _p, action: _a, dependency: _d, ...item }): StandardsPreviewItem => {
        const hit = chosen.get(`${part.key}/${item.id}`);
        return {
          ...item,
          ...(hit && { as: hit.as, targetId: hit.targetId }),
          selected: !!hit,
          dependency: hit?.dependency ?? false,
          action: hit?.action ?? null,
        };
      });
    return {
      key: part.key,
      label: part.label,
      group: part.group,
      mode: o.modes?.[part.key] ?? o.mode ?? part.defaultMode,
      items,
      unavailable: all.skipped.filter((s) => s.part === part.key),
    };
  }).filter((p) => p.items.length || p.unavailable.length);
  const { items: _items, ...summary } = exact;
  return { ...summary, parts };
}
