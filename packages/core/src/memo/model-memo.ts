// Mezipaměť výpočtu podle identity modelu (revize 52-3, 54-2; stejný princip jako mezipaměť kresby
// v draw-cache/). Model je neměnný a každý příkaz vrací nový objekt, takže stejný objekt modelu a stejný
// klíč dají vždy stejný výsledek. Co se dá spočítat jednou pro model a pohled (geometrie stěn podlaží,
// seznamy pro zásah myší, rozložení kót), se tak při pohybu myši, posunu a zoomu nepočítá znovu.
// Velikost je omezená: drží se jen několik posledních výsledků, nejdéle nepoužitý vypadne. Vrácený výsledek
// je sdílený – příjemce ho nesmí měnit.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import type { View } from '../view/types.ts';

/** Kolik výsledků (model × klíč) si jedna mezipaměť drží, když volající neřekne jinak. */
export const MODEL_MEMO_LIMIT = 12;

interface Entry<T> {
  readonly model: Model;
  readonly key: string;
  readonly value: T;
}

/** Omezený seznam výsledků podle modelu a klíče; při zaplnění vypadne nejdéle nepoužitý. */
export class ModelLru<T> {
  private readonly entries: Entry<T>[] = [];

  constructor(private readonly limit = MODEL_MEMO_LIMIT) {}

  /** Počet držených výsledků – nikdy víc než limit. */
  get size(): number {
    return this.entries.length;
  }

  /** Vrátí uložený výsledek pro model a klíč, nebo ho spočítá funkcí `build` a uloží. */
  take(model: Model, key: string, build: () => T): T {
    const { entries } = this;
    const i = entries.findIndex((e) => e.model === model && e.key === key);
    const hit = entries[i];
    if (hit) {
      // Naposledy použitý jde na konec, vypadává se od začátku.
      if (i < entries.length - 1) entries.push(...entries.splice(i, 1));
      return hit.value;
    }
    const value = build();
    entries.push({ model, key, value });
    const max = Math.max(1, this.limit);
    if (entries.length > max) entries.splice(0, entries.length - max);
    return value;
  }
}

/** Kolik modelů drží mezipaměť s výsledky po prvcích: každý řez a podlaží si z modelu odvodí vlastní. */
const PER_ELEMENT_LIMIT = 40;

/**
 * Výsledky po prvcích (klíč → výsledek) posledních modelů. WeakMap podle modelu na to nestačí: modely drží
 * historie Zpět a s nimi by v paměti zůstaly výsledky všech kroků.
 */
export function recentModels<T>(limit = PER_ELEMENT_LIMIT): (model: Model) => Map<string, T> {
  const lru = new ModelLru<Map<string, T>>(limit);
  return (model) => lru.take(model, '', () => new Map());
}

export interface ModelMemo<A extends readonly unknown[], T> {
  (model: Model, ...args: A): T;
  /** Počet držených výsledků – nikdy víc než limit. */
  readonly size: () => number;
}

/**
 * Obalí výpočet `build` mezipamětí podle modelu (identita objektu) a klíče z ostatních parametrů (`keyOf`).
 * Do klíče patří všechno, co do výsledku vstupuje a není v modelu.
 */
export function modelMemo<A extends readonly unknown[], T>(
  keyOf: (...args: A) => string,
  build: (model: Model, ...args: A) => T,
  limit = MODEL_MEMO_LIMIT,
): ModelMemo<A, T> {
  const lru = new ModelLru<T>(limit);
  const get = (model: Model, ...args: A): T => lru.take(model, keyOf(...args), () => build(model, ...args));
  return Object.assign(get, { size: () => lru.size });
}

/**
 * Mezipaměť výpočtu nad pohledem modelu. Pohled je data modelu, klíčem je tedy model a id pohledu. Pohled,
 * který v modelu není (upravená kopie), se počítá vždy znovu – mezipaměť nesmí vrátit výsledek jiného pohledu.
 */
export function viewMemo<T>(
  build: (model: Model, view: View) => T,
  limit = MODEL_MEMO_LIMIT,
): (model: Model, view: View) => T {
  const memo = modelMemo(
    (viewId: Id) => viewId,
    (model, viewId: Id) => build(model, model.views[viewId] as View),
    limit,
  );
  return (model, view) => (model.views[view.id] === view ? memo(model, view.id) : build(model, view));
}
