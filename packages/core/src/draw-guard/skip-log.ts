// Odolnost kresby (revize 34-1): vadný prvek nesmí zrušit kresbu celého podlaží nebo řezu. Kresba každého
// prvku běží v zachycení chyby – prvek, jehož kresba spadne, se přeskočí a zapíše do seznamu nevykreslených
// prvků (druh, id, důvod). Seznam jde s kresbou (`Drawing.skipped`), takže ho drží i mezipaměť kresby.
// Bez záznamníku (generátor volaný samostatně) se obaly chovají jako dřív: chyba letí dál.
import type { SkippedItem } from '../drawing/primitives.ts';
import type { Id } from '../ids/index.ts';
import type { ElementKind } from '../rules/kind-types.ts';

const reasonOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** Záznamník nevykreslených prvků jedné kresby; stejný prvek zapíše jen jednou (první důvod). */
export class SkipLog {
  private readonly seen = new Map<string, SkippedItem>();

  /** `id` null = spadla kresba celého druhu (nešlo určit, který prvek ji působí). */
  add(kind: ElementKind, id: Id | null, error: unknown): void {
    const key = `${kind}|${id ?? ''}`;
    if (!this.seen.has(key)) this.seen.set(key, { kind, id, reason: reasonOf(error) });
  }

  get items(): SkippedItem[] {
    return [...this.seen.values()];
  }
}

/**
 * Obal kresby jednoho prvku (pro `map` / `flatMap`): chyba = prvek se přeskočí a zapíše. `idOf` řekne id,
 * když položka není sám záznam prvku.
 */
export function each<T, R>(
  log: SkipLog | undefined,
  kind: ElementKind,
  draw: (item: T) => R[],
  idOf: (item: T) => Id = (item) => (item as { id: Id }).id,
): (item: T) => R[] {
  if (!log) return draw;
  return (item) => {
    try {
      return draw(item);
    } catch (e) {
      log.add(kind, idOf(item), e);
      return [];
    }
  };
}

/** Obal kresby celého druhu (společný výpočet všech prvků druhu): chyba = druh se vynechá a zapíše bez id. */
export function group<R>(log: SkipLog | undefined, kind: ElementKind, draw: () => R[]): R[] {
  if (!log) return draw();
  try {
    return draw();
  } catch (e) {
    log.add(kind, null, e);
    return [];
  }
}
