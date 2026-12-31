// Co z šablony projektu převzít samo (návrh šablon a pohledů 5.3): novinky a položky změněné jen v šabloně.
// Předvolba okna Převzít nastavení a výběr dotazu project.templateStatus pro AI – jedna funkce, stejný výsledek.
import { partOf } from './parts.ts';
import type { StandardsPreview } from './preview.ts';
import type { StandardsState } from './types.ts';

/** Stavy, které má smysl převzít ze šablony projektu samy. */
export const TEMPLATE_NEWS: readonly StandardsState[] = ['new', 'template-changed'];

export interface TemplateUpdate {
  /** Výběr `parts` příkazu project.applyStandards. */
  readonly parts: Readonly<Record<string, readonly string[]>>;
  /**
   * Režim k výběru: knihovny a typy jsou jinak „jen nové“ a jejich změna v šabloně by zůstala stát. Část, kde
   * se v šabloně nic nezměnilo, si nechá svůj režim.
   */
  readonly modes: Readonly<Record<string, 'overwrite'>>;
}

export function templateUpdate(preview: Pick<StandardsPreview, 'parts'>): TemplateUpdate {
  const parts: Record<string, string[]> = {};
  const modes: Record<string, 'overwrite'> = {};
  for (const part of preview.parts) {
    const news = part.items.filter((i) => TEMPLATE_NEWS.includes(i.state));
    if (news.length) parts[part.key] = news.map((i) => i.id);
    if (partOf(part.key)?.slot && news.some((i) => i.state === 'template-changed'))
      modes[part.key] = 'overwrite';
  }
  return { parts, modes };
}
