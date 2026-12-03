// Kontrola celistvosti modelu (revize 41-1): tvar jednoho porušení. Kontrola nic neopravuje, jen hlásí –
// jako Audit v Revitu. Používá ji dotaz `model.integrity`, testy po scénářích a ukázkách a otevření souboru.
import type { Id } from '../ids/index.ts';

/** Druh porušení. */
export type IntegrityKind =
  /** Chybí celá část modelu (např. `stairs`) nebo není objekt. */
  | 'missing-part'
  /** Záznam má poškozený tvar (chybí povinné pole, kontrolu nešlo provést). */
  | 'malformed'
  /** Klíč záznamu v části modelu se liší od jeho `id`. */
  | 'id-mismatch'
  /** Stejné id je ve dvou částech modelu. */
  | 'duplicate-id'
  /** Odkaz míří na záznam, který v modelu není. */
  | 'dangling-ref'
  /** Odkaz míří na existující záznam jiného druhu (např. hostitel otvoru není stěna). */
  | 'wrong-kind'
  /** Dva generované prvky se stejným klíčem téhož generátoru (zdvojený díl). */
  | 'duplicate-generated'
  /** Dvě okna / dveře se stejným označením (O01). */
  | 'duplicate-tag'
  /** Prvek je členem dvou skupin. */
  | 'duplicate-member'
  /** Číslo, které není konečné (NaN, nekonečno) – v souboru by se uložilo jako null. */
  | 'not-a-number'
  /** Neškodný zbytek: odkaz na smazaný prvek v seznamu skrytých prvků nebo přepisů pohledu. */
  | 'stale-ref';

export const INTEGRITY_KINDS: readonly IntegrityKind[] = [
  'missing-part',
  'malformed',
  'id-mismatch',
  'duplicate-id',
  'dangling-ref',
  'wrong-kind',
  'duplicate-generated',
  'duplicate-tag',
  'duplicate-member',
  'not-a-number',
  'stale-ref',
];

export interface IntegrityIssue {
  readonly kind: IntegrityKind;
  /** `error` = data jsou poškozená (kresba nebo výkaz může být špatně); `warning` = neškodný zbytek. */
  readonly severity: 'error' | 'warning';
  /** Část modelu, ve které záznam leží (klíč v `Model`, např. „stairs“; u nastavení „display.styles“). */
  readonly part: string;
  /** Id záznamu s porušením (prázdné u chybějící části). */
  readonly id: Id;
  /** Pole záznamu, které porušení nese (např. „storeyId“, „memberIds“). */
  readonly field: string;
  /** Na co odkaz míří: část modelu a id, které v ní chybí; null, když porušení není odkaz. */
  readonly target: { readonly part: string; readonly id: Id } | null;
  /** Srozumitelný český popis pro uživatele. */
  readonly message: string;
}
