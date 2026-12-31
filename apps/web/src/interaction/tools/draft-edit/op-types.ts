// Popis jedné úpravy 2D kresby pro motor úprav (engine.ts): kroky (klik na položku / bod), pole trackeru,
// volby klávesou a příkaz jádra, který z kroků vznikne (náhled i provedení – stejně jako AI, základ 6).
import type { DraftItem, Id, Vec2 } from '@bim-light/core';
import type { NumberRule } from '../../../session/typed-check.ts';

/** Zadaný krok: bod (přichycený) a položka kresby pod kurzorem. */
export interface EditInput {
  readonly point: Vec2;
  readonly id: Id | null;
}

export interface EditCmd {
  readonly name: string;
  readonly params: Record<string, unknown>;
}

export interface OpView {
  /** Hotové kroky. */
  readonly inputs: readonly EditInput[];
  /** Zapnuté volby (písmeno volby). */
  readonly opt: ReadonlySet<string>;
  /** Shift držený při najetí / kliku (Oříznout ↔ Prodloužit). */
  readonly shift?: boolean;
  /** Vybraná kresba plochy. */
  readonly sel: readonly Id[];
  /** Všechna kresba plochy (Protáhnout bez výběru). */
  readonly owned: () => readonly Id[];
  /** Položka kresby (null / neznámé id = undefined). */
  draft(id: Id | null): DraftItem | undefined;
  /** Hodnota pole i: napsaná, jinak zapamatovaná (jen `remember`); null = vezme se z kurzoru. */
  num(i: number): number | null;
  /** Bylo pole i napsané (ne jen zapamatované)? */
  typed(i: number): boolean;
  /**
   * Parametry nové kresby (ED3, ED4): vlastník plochy (storeyId / sectionId / sheetId / titleBlockId /
   * blockId) a vlastnosti z info boxu (tloušťka, typ čáry, barva; u šrafy šrafa a výplň).
   */
  create(hatch?: boolean): Record<string, unknown>;
}

export interface EditStep {
  readonly kind: 'pick' | 'point';
  readonly hint: string;
  /** Bod bez přichycení (šrafa klikem do oblasti – bod nemá skočit na čáru). */
  readonly free?: boolean;
  /** Bod, který nese i položku pod kurzorem (kóta: klik na čáru = čára, standard 2.20). */
  readonly withId?: boolean;
}

export interface EditOp {
  /** Kroky (podle voleb); příkaz se provede kliknutím na poslední. */
  steps(v: OpView): readonly EditStep[];
  /** Příkaz pro náhled a provedení; `next` = kandidát posledního kroku (kurzor). */
  command(v: OpView, next: EditInput): EditCmd | null;
  /**
   * Náhled mezikroku (kóta 2D od prvního kliku): příkaz, který se jen ukáže; klik pokračuje dalším krokem.
   */
  peek?(v: OpView, next: EditInput): EditCmd | null;
  /** Popisky polí trackeru pro aktuální krok (nejvýš 2); null = nic se nepíše. */
  fields?(v: OpView): readonly string[] | null;
  /** Která čísla pole berou (katalog-kresleni 2.5); neuvedené = kladné. */
  readonly rules?: readonly NumberRule[];
  /** Výchozí hodnoty polí, která myš nezadá (počet, řady); s `remember` se napsané zapamatují. */
  readonly defaults?: readonly (number | null)[];
  readonly remember?: boolean;
  /** Živé hodnoty polí podle kurzoru (tracker ukazuje, co klik provede). */
  live?(v: OpView, next: EditInput): readonly (number | null)[];
  /** Volby klávesou: písmeno → název (nápověda). */
  readonly options?: Readonly<Record<string, string>>;
  /** Pracuje s výběrem: 'before' = nejdřív vybrat (Enter), 'toggle' = klik vždy přidá / ubere. */
  readonly selection?: 'before' | 'toggle';
  /** Nápověda, když úprava nemá kroky (Spojit). */
  idleHint?(v: OpView): string;
  /** Enter mimo poslední krok (Spojit vybrané, Rozdělit jedním bodem). */
  enter?(v: OpView): EditCmd | null;
  /** Dotaz místo příkazu (Měřit): výsledek se ukáže v nápovědě. */
  query?(v: OpView, next: EditInput): EditCmd | null;
  /** Po provedení zůstane tolik kroků (Kopírovat vlastnosti drží zdroj). */
  readonly keep?: number;
}
