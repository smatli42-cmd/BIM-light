// Omezená paměť podle libovolného klíče: při zaplnění vypadne nejdéle nepoužitý záznam. Pro výsledky podle modelu je
// ModelLru (model-memo.ts).

export class Recent<K, V> {
  private readonly entries = new Map<K, V>();

  constructor(private readonly limit: number) {}

  /** Uložená hodnota, nebo nová z `make`; použitá jde na konec, vypadává se od začátku. */
  take(key: K, make: () => V): V {
    const { entries } = this;
    const value = entries.has(key) ? (entries.get(key) as V) : make();
    entries.delete(key);
    entries.set(key, value);
    for (const k of entries.keys()) {
      if (entries.size <= this.limit) break;
      entries.delete(k);
    }
    return value;
  }
}
