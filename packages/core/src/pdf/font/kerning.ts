// Vyrovnání dvojic písmen (kerning) z tabulky GPOS: prohlížeč ho při kreslení textu používá, PDF bez něj by mělo
// jinak široké texty. Čte jen úpravu dvojic (lookup 2, i přes rozšíření 9) a z ní posun prvního glyfu.
type Pair = (left: number, right: number) => number;

const NONE: Pair = () => 0;

/** Pořadí glyfu v pokrytí (Coverage). */
function coverage(v: DataView, at: number): Map<number, number> {
  const out = new Map<number, number>();
  const n = v.getUint16(at + 2);
  if (v.getUint16(at) === 1) {
    for (let i = 0; i < n; i++) out.set(v.getUint16(at + 4 + i * 2), i);
    return out;
  }
  for (let i = 0; i < n; i++) {
    const r = at + 4 + i * 6;
    const [from, to, start] = [v.getUint16(r), v.getUint16(r + 2), v.getUint16(r + 4)];
    for (let g = from; g <= to; g++) out.set(g, start + g - from);
  }
  return out;
}

/** Třída glyfu (ClassDef); glyf mimo tabulku má třídu 0. */
function classes(v: DataView, at: number): Map<number, number> {
  const out = new Map<number, number>();
  if (v.getUint16(at) === 1) {
    const first = v.getUint16(at + 2);
    for (let i = 0; i < v.getUint16(at + 4); i++) out.set(first + i, v.getUint16(at + 6 + i * 2));
    return out;
  }
  for (let i = 0; i < v.getUint16(at + 2); i++) {
    const r = at + 4 + i * 6;
    for (let g = v.getUint16(r); g <= v.getUint16(r + 2); g++) out.set(g, v.getUint16(r + 4));
  }
  return out;
}

const bits = (n: number) => n.toString(2).replace(/0/g, '').length;

/** Podtabulka dvojic; null = dvojice v ní není (hledá se v další). */
function pairs(v: DataView, at: number): (l: number, r: number) => number | null {
  const cov = coverage(v, at + v.getUint16(at + 2));
  const [f1, f2] = [v.getUint16(at + 4), v.getUint16(at + 6)];
  // Posun x prvního glyfu (XAdvance = bit 2) leží za hodnotami nižších bitů.
  const skip = bits(f1 & 3) * 2;
  const size = (bits(f1) + bits(f2)) * 2;
  const value = (o: number) => (f1 & 4 ? v.getInt16(o + skip) : 0);
  if (v.getUint16(at) === 1) {
    return (l, r) => {
      const i = cov.get(l);
      if (i === undefined) return null;
      const set = at + v.getUint16(at + 10 + i * 2);
      for (let k = 0; k < v.getUint16(set); k++) {
        const o = set + 2 + k * (2 + size);
        if (v.getUint16(o) === r) return value(o + 2);
      }
      return null;
    };
  }
  const [c1, c2] = [classes(v, at + v.getUint16(at + 8)), classes(v, at + v.getUint16(at + 10))];
  const n2 = v.getUint16(at + 14);
  return (l, r) => (cov.has(l) ? value(at + 16 + ((c1.get(l) ?? 0) * n2 + (c2.get(r) ?? 0)) * size) : null);
}

/** Čísla lookupů vlastnosti „kern“. */
function kernLookups(v: DataView): number[] {
  const list = v.getUint16(6);
  const out = new Set<number>();
  for (let i = 0; i < v.getUint16(list); i++) {
    const rec = list + 2 + i * 6;
    if (v.getUint32(rec) !== 0x6b65726e) continue;
    const f = list + v.getUint16(rec + 4);
    for (let k = 0; k < v.getUint16(f + 2); k++) out.add(v.getUint16(f + 4 + k * 2));
  }
  return [...out].sort((a, b) => a - b);
}

/** Funkce „posun mezi dvěma glyfy“ v jednotkách písma; písmo bez kerningu = nula. */
export function readKerning(v: DataView | undefined): Pair {
  if (!v) return NONE;
  const lookups = v.getUint16(8);
  const groups = kernLookups(v).map((i) => {
    const at = lookups + v.getUint16(lookups + 2 + i * 2);
    const type = v.getUint16(at);
    const subs = Array.from({ length: v.getUint16(at + 4) }, (_, k) => at + v.getUint16(at + 6 + k * 2));
    const real = type === 9 ? subs.map((o) => [v.getUint16(o + 2), o + v.getUint32(o + 4)] as const) : [];
    const plain = type === 2 ? subs : real.filter(([t]) => t === 2).map(([, o]) => o);
    return plain.map((o) => pairs(v, o));
  });
  return (l, r) => {
    let sum = 0;
    for (const subs of groups)
      for (const s of subs) {
        const k = s(l, r);
        if (k === null) continue;
        sum += k;
        break;
      }
    return sum;
  };
}
