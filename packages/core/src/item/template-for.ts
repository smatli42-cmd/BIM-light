// Šablona typu předmětu podle modelu (navrh-p2b-sablony PS2): vestavěná (`source.template`), nebo vlastní
// šablona projektu (`source.custom` → `model.itemTemplates`) přes adaptér. Chybějící vlastní šablona
// (poškozený soubor) dá náhradní kvádr s chybou – program se nezastaví (základ 35).
import { customItemTemplate } from '../item-template/adapter.ts';
import type { CustomTemplate } from '../item-template/custom-types.ts';
import type { TemplateProfiles } from '../item-template/shapes.ts';
import type { Id } from '../ids/index.ts';
import { rect, type ItemTemplate } from './templates/spec.ts';
import { TEMPLATES } from './templates/index.ts';
import { ITEM_TEMPLATES, type ItemSource, type ItemTemplateId, type ItemType } from './types.ts';

/** Model, ze kterého stačí vlastní šablony (dotazy a kresba dostávají celý model). */
export interface TemplateHolder {
  readonly itemTemplates?: Readonly<Record<Id, CustomTemplate>>;
  /** Profily projektu (obrys a profil po dráze vlastní šablony, PS3). */
  readonly profiles?: TemplateProfiles;
}

/** Klíč vestavěné šablony, nebo undefined u vlastní. */
export const builtinOf = (s: ItemSource | undefined): ItemTemplateId | undefined =>
  s && 'template' in s ? s.template : undefined;

/** Klíč zdroje pro porovnání typů: klíč vestavěné šablony nebo id vlastní. */
export const sourceKey = (s: ItemSource): string => ('custom' in s ? s.custom : s.template);

export const isBuiltinItemTemplate = (key: string): key is ItemTemplateId =>
  (ITEM_TEMPLATES as readonly string[]).includes(key);

/** Zdroj podle klíče: vestavěná šablona, nebo id vlastní šablony modelu; neznámý = undefined. */
export function sourceOf(m: TemplateHolder, key: string): ItemSource | undefined {
  if (isBuiltinItemTemplate(key)) return { template: key };
  return m.itemTemplates?.[key] ? { custom: key } : undefined;
}

const missing = (id: string): ItemTemplate => ({
  id,
  name: `Chybějící šablona ${id}`,
  markPrefix: 'X',
  ifcPredefined: 'NOTDEFINED',
  params: [],
  roles: [],
  custom: true,
  check: () => `šablona ${id} v projektu chybí`,
  build: () => {
    const r = rect(0, 0, 500, 500, 'outline');
    return { width: 500, depth: 500, height: 500, boxes: [], plan: { coarse: [r], medium: [r], fine: [r] } };
  },
});

/** Šablona zdroje (vestavěná nebo adaptér vlastní). */
export function templateFor(m: TemplateHolder, s: ItemSource): ItemTemplate {
  if ('template' in s) return TEMPLATES[s.template];
  const c = m.itemTemplates?.[s.custom];
  return c ? customItemTemplate(c, m.profiles) : missing(s.custom);
}

/** Šablona typu předmětu. */
export const typeTemplate = (m: TemplateHolder, t: ItemType): ItemTemplate => templateFor(m, t.source);
