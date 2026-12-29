// Mezipaměť podle skutečných vstupů: tah stěny dá v každém kroku nový model, ale obrysy a výšky ostatních stěn jsou
// v něm tytéž objekty. Výpočet, který dostane jen je, platí dál – netvrdí se, na čem závisí, porovnává se přímo to,
// z čeho se počítá. Volající musí do `inputs` dát všechno, co výpočet čte.
import { sameRefs } from './model-parts.ts';
import { Recent } from './recent.ts';

interface Entry<T> {
  readonly inputs: readonly unknown[];
  readonly value: T;
}

/** Kolik posledních výsledků drží jeden klíč (model před tahem, předchozí a nový krok). */
const PER_KEY = 3;

export class ByInputs<T> {
  private readonly keys: Recent<string, Entry<T>[]>;

  constructor(limit = 400) {
    this.keys = new Recent(limit);
  }

  /** Výsledek pro stejné vstupy (totožností, čísla hodnotou), jinak nový z `build`. */
  take(key: string, inputs: readonly unknown[], build: () => T): T {
    const list = this.keys.take(key, () => []);
    const i = list.findIndex((e) => sameRefs(e.inputs, inputs));
    const hit = i < 0 ? { inputs, value: build() } : (list[i] as Entry<T>);
    if (i >= 0) list.splice(i, 1);
    list.push(hit);
    if (list.length > PER_KEY) list.shift();
    return hit.value;
  }
}

/** Výsledek pro dvojici objektů (body stěny × obrys); zanikne s nimi. */
export function pairMemo<A extends object, B extends object, T>(build: (a: A, b: B) => T): (a: A, b: B) => T {
  const known = new WeakMap<A, WeakMap<B, { readonly value: T }>>();
  return (a, b) => {
    let of = known.get(a);
    if (!of) known.set(a, (of = new WeakMap()));
    let hit = of.get(b);
    if (!hit) of.set(b, (hit = { value: build(a, b) }));
    return hit.value;
  };
}
