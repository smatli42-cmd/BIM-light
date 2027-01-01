// Hodnoty podmínky „kategorie“ v pravidlech grafiky: kategorie prvků a k nim druhy z registru, které se o kategorii
// dělí (kaslík na trám je v Podhledech, pracovní deska v Nábytku). Druh tak jde vybrat sám, jako filtr v Revitu.
import { CATEGORIES } from '../model/categories.ts';
import { ELEMENT_KINDS, rulesFor } from './cross-rules.ts';

const isCategory = (k: string): boolean => (CATEGORIES as readonly string[]).includes(k);

/** Druhy bez vlastní grafiky: vpusť se kreslí grafikou desky, ve které je. */
const DRAWN_BY_HOST: readonly string[] = ['drain'];

/** Druhy, na které se pravidlo může ptát vedle kategorií. */
export const RULE_KINDS: readonly string[] = ELEMENT_KINDS.filter(
  (k) => rulesFor(k).category && !isCategory(k) && !DRAWN_BY_HOST.includes(k),
);

export const RULE_CATEGORIES: readonly string[] = [...CATEGORIES, ...RULE_KINDS];

export const isRuleCategory = (v: unknown): boolean => (RULE_CATEGORIES as readonly unknown[]).includes(v);
