// Mřížka přihrádek nad body v rovině: rychlé hledání okolí.
export class PlaneHash<T> {
  private readonly cells = new Map<string, T[]>();
  constructor(
    items: readonly T[],
    private readonly size: number,
    private readonly at: (t: T) => readonly [number, number],
  ) {
    for (const t of items) {
      const [x, y] = at(t);
      const key = `${Math.floor(x / size)} ${Math.floor(y / size)}`;
      const list = this.cells.get(key);
      if (list) list.push(t);
      else this.cells.set(key, [t]);
    }
  }

  /** Položky do vzdálenosti r. */
  near(x: number, y: number, r: number): T[] {
    const out: T[] = [];
    const c = (v: number) => Math.floor(v / this.size);
    for (let i = c(x - r); i <= c(x + r); i++)
      for (let j = c(y - r); j <= c(y + r); j++)
        for (const t of this.cells.get(`${i} ${j}`) ?? []) {
          const [a, b] = this.at(t);
          if (Math.hypot(a - x, b - y) <= r) out.push(t);
        }
    return out;
  }
}
