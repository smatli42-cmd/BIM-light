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
  const entries: Entry<T>[] = [];
  const get = (model: Model, ...args: A): T => {
    const key = keyOf(...args);
    const i = entries.findIndex((e) => e.model === model && e.key === key);
    const hit = entries[i];
    if (hit) {
      // Naposledy použitý jde na konec, vypadává se od začátku.
      if (i < entries.length - 1) entries.push(...entries.splice(i, 1));
      return hit.value;
    }
    const value = build(model, ...args);
    entries.push({ model, key, value });
    if (entries.length > Math.max(1, limit)) entries.splice(0, entries.length - Math.max(1, limit));
    return value;
  };
  return Object.assign(get, { size: () => entries.length });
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
