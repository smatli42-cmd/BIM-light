// Náhled převzetí nastavení (dotaz project.standardsPreview, dialog Soubor › Převzít nastavení): po částech
// všechny položky zdroje se stavem proti projektu a u vybraných přesně to, co s nimi udělá příkaz – náhled
// i příkaz počítá tatáž funkce (apply.ts), liší se jen tím, že náhled výsledek zahodí.
import type { IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { Template } from '../template/types.ts';
import { applyStandards, mergeIntoTemplate } from './apply.ts';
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

/**
 * Náhled z běhu sloučení: `run(o, check)` vrátí zprávu pro dané volby; přesný běh s výběrem a kontrolou
 * celistvosti, druhý přes všechny části kvůli stavu nevybraných položek.
 */
function previewOf(
  o: StandardsOptions,
  run: (o: StandardsOptions, check: boolean) => StandardsReport,
): StandardsPreview {
  const exact = run(o, true);
  const { parts: _sel, ...rest } = o;
  const all = o.parts ? run(rest, false) : exact;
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

/** Náhled převzetí do projektu: `ids` dává pro každý běh čerstvý generátor zástupných id (model se nemění). */
export function previewStandards(
  project: Model,
  source: StandardsSource,
  o: StandardsOptions,
  ids: () => IdGenerator,
): StandardsPreview {
  return previewOf(o, (opts, check) => applyStandards(project, source, opts, ids(), check).report);
}

/** Náhled uložení do šablony (obrácený směr): položky projektu se stavem proti šabloně. */
export function previewMerge(
  template: Template,
  project: Model,
  o: StandardsOptions,
  ids: () => IdGenerator,
): StandardsPreview {
  return previewOf(o, (opts, check) => mergeIntoTemplate(template, project, opts, ids(), check).report);
}
