// Mezipaměť hotové kresby půdorysu a řezu (revize 54-1, 61-2). Kresba se počítá jen z modelu (základ 4),
// model je neměnný a každý příkaz vrací nový objekt – stejný objekt modelu a stejný klíč tedy vždy dají
// stejnou kresbu. Při pohybu myši, posunu a zoomu se proto kresba nepočítá znovu, jen se vykreslí.
// Jádro nezná plátno: mezipaměť drží seznam primitiv, vykreslení je věc aplikace.
import type { Drawing } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { drawSection } from '../section/draw.ts';
import { drawView, type DrawOptions } from '../view/draw-view.ts';

/** Kolik hotových kreseb se drží nejvýš (okna × trasování × několik posledních kroků pro Zpět / Znovu). */
export const DRAWING_CACHE_LIMIT = 12;
/** Kolik kreseb náhledu rozdělaného nástroje se drží (půdorys + trasování + řez jednoho zkušebního modelu). */
export const PREVIEW_CACHE_LIMIT = 4;

/**
 * Klíč kresby půdorysu v rámci jednoho modelu. Do kresby vstupuje:
 * - model (identita objektu): prvky, typy, materiály, šrafy, podlaží, tabulka per, styly, pravidla grafiky
 *   a sám pohled – jeho podlaží, měřítko, styl, podrobnost, rovina řezu, filtr fází, stavy vrstev a skupin
 *   anotací, skryté a dočasně skryté prvky. To vše jsou data modelu, mění je jen příkazy (nový objekt);
 * - pohled (`viewId`);
 * - volby okna, které v modelu nejsou: průchozí materiál a konstrukční zobrazení (`DrawOptions`).
 * Nevstupuje nic, co se uplatní až při vykreslení: posun a zoom výřezu, podklad, vlasové čáry, izolace
 * popisů, odhalení skrytých, režim úprav skupiny, výběr a kurzor. Trasování je kresba jiného pohledu
 * (vlastní klíč); jeho intenzita a pořadí se uplatní až při vykreslení.
 */
export function viewDrawingKey(viewId: Id, options: DrawOptions = {}): string {
  return `view|${viewId}|${(options.mergeMaterials ?? true) ? 1 : 0}|${options.structure ?? 'all'}`;
}

/** Klíč kresby řezu / pohledu: do kresby vstupuje jen model a řez (měřítko, styl i rozsah jsou data řezu). */
export function sectionDrawingKey(sectionId: Id): string {
  return `section|${sectionId}`;
}

interface Entry {
  readonly model: Model;
  readonly key: string;
  readonly drawing: Drawing;
}

/** Omezený seznam kreseb; při zaplnění vypadne ta nejdéle nepoužitá. */
class Store {
  private entries: Entry[] = [];

  constructor(private readonly limit: number) {}

  get size(): number {
    return this.entries.length;
  }

  get(model: Model, key: string): Drawing | undefined {
    const i = this.entries.findIndex((e) => e.model === model && e.key === key);
    const hit = this.entries[i];
    if (!hit) return undefined;
    this.entries.splice(i, 1);
    this.entries.push(hit);
    return hit.drawing;
  }

  put(entry: Entry) {
    this.entries.push(entry);
    if (this.entries.length > this.limit) this.entries.splice(0, this.entries.length - this.limit);
  }
}

/** Počty od založení mezipaměti: kolikrát se kresba počítala z modelu a kolikrát stačila hotová. */
export interface DrawingCacheStats {
  view: number;
  section: number;
  hits: number;
}

export interface DrawingCacheLimits {
  readonly limit?: number;
  readonly previewLimit?: number;
}

/**
 * Mezipaměť kreseb jednoho sezení. Kresby náhledu (`preview` = zkušební model rozdělaného nástroje, při
 * každém pohybu myši jiný) mají vlastní malou přihrádku, takže kresbu skutečného modelu nikdy nevytlačí.
 * Vrácená kresba je sdílená – příjemce ji nesmí měnit.
 */
export class DrawingCache {
  readonly stats: DrawingCacheStats = { view: 0, section: 0, hits: 0 };
  private readonly main: Store;
  private readonly previews: Store;

  constructor(limits: DrawingCacheLimits = {}) {
    this.main = new Store(Math.max(1, limits.limit ?? DRAWING_CACHE_LIMIT));
    this.previews = new Store(Math.max(1, limits.previewLimit ?? PREVIEW_CACHE_LIMIT));
  }

  /** Počet držených kreseb (skutečný model + náhledy); nikdy víc než součet obou limitů. */
  get size(): number {
    return this.main.size + this.previews.size;
  }

  /** Kresba pohledu; z modelu se počítá jen poprvé pro daný model, pohled a volby okna. */
  view(model: Model, viewId: Id, options: DrawOptions = {}, preview = false): Drawing {
    return this.cached(model, viewDrawingKey(viewId, options), preview, () => {
      this.stats.view++;
      return drawView(model, viewId, options);
    });
  }

  /** Kresba řezu / pohledu; z modelu se počítá jen poprvé pro daný model a řez. */
  section(model: Model, sectionId: Id, preview = false): Drawing {
    return this.cached(model, sectionDrawingKey(sectionId), preview, () => {
      this.stats.section++;
      return drawSection(model, sectionId);
    });
  }

  private cached(model: Model, key: string, preview: boolean, build: () => Drawing): Drawing {
    const store = preview ? this.previews : this.main;
    const hit = store.get(model, key);
    if (hit) {
      this.stats.hits++;
      return hit;
    }
    const drawing = build();
    store.put({ model, key, drawing });
    return drawing;
  }
}
