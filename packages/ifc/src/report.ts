// Zpráva o exportu IFC (revize 48-1): každý prvek se zapisuje v zachycení chyby, takže jedno nečíslo
// v geometrii jednoho prvku nezastaví celý export. Počítá zapsané prvky a sbírá vynechané s důvodem
// (chybí podlaží nebo typ, geometrii nešlo spočítat, zápis spadl). Hlášku z toho skládá aplikace.
import type { ElementKind, Id } from '@bim-light/core';

/** Druh prvku v exportu: prvky z registru a obsah pozemku, který v registru druhů není. */
export type IfcKind = ElementKind | 'terrain' | 'parcel' | 'utility' | 'siteImage';

export interface IfcSkipped {
  /** Druh prvku z registru druhů jádra (wall, slab, opening…). */
  readonly kind: IfcKind;
  readonly id: Id;
  readonly reason: string;
}

/** Výsledek exportu: text souboru, počet zapsaných prvků a vynechané prvky. */
export interface IfcExportResult {
  readonly text: string;
  /** Zapsané prvky stavby: stěny, desky, střechy, trámy, schodiště, zábradlí, okna a dveře, otvory, místnosti, předměty, skříně, pracovní desky, základy, terén a parcely. */
  readonly written: number;
  readonly skipped: readonly IfcSkipped[];
  /** Prvky, které do IFC podle své funkce nepatří (doplněk a štafáž, letecký snímek) – není to chyba. */
  readonly omitted: readonly IfcSkipped[];
}

export class ExportReport {
  written = 0;
  readonly skipped: IfcSkipped[] = [];
  readonly omitted: IfcSkipped[] = [];

  /**
   * Zapíše jeden prvek. `write` vrátí důvod (text), když prvek zapsat nejde; výjimka = prvek se vynechá
   * s textem chyby. Entity, které prvek stihl zapsat před chybou, v souboru zůstanou bez vazby – soubor je
   * dál platný (odkazy vedou jen na už zapsané entity).
   */
  attempt(kind: IfcKind, id: Id, write: () => string | undefined): void {
    try {
      const reason = write();
      if (typeof reason === 'string') this.skipped.push({ kind, id, reason });
      else this.written++;
    } catch (e) {
      this.skipped.push({ kind, id, reason: e instanceof Error ? e.message : String(e) });
    }
  }
}
