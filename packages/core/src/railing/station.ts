// Poloha po trase zábradlí podle staničení s (délka v půdorysu od začátku): bod, výška spodku a směr.
// Svislý skok (dva body nad sebou) má jedno staničení; `low` vrátí nižší spodek (sloupky stojí dole).
import type { Vec3 } from '../covering/frame.ts';
import { norm, type Vec2 } from '../geometry/index.ts';

export interface RailStation {
  readonly p: Vec3;
  /** Jednotkový směr trasy v půdorysu. */
  readonly t: Vec2;
}

/** Váha výšky proti vzdálenosti v půdorysu: rozhoduje jen mezi místy nad sebou. */
const Z_WEIGHT = 0.001;

export class PathStations {
  readonly s: readonly number[];
  constructor(readonly path: readonly Vec3[]) {
    const s = [0];
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1] as Vec3;
      const b = path[i] as Vec3;
      s.push((s[i - 1] as number) + Math.hypot(b.x - a.x, b.y - a.y));
    }
    this.s = s;
  }

  get length(): number {
    return this.s[this.s.length - 1] ?? 0;
  }

  /** Bod na staničení s (na svislém skoku konec předchozího úseku, s `low` nižší z obou). */
  at(s: number, low = false): RailStation {
    const n = this.path.length;
    let i = 0;
    for (let k = 0; k < n - 1; k++) {
      const s0 = this.s[k] as number;
      const s1 = this.s[k + 1] as number;
      if (s1 - s0 < 1e-6) continue;
      i = k;
      if (s <= s1 + 1e-9) break;
    }
    const a = this.path[i] as Vec3;
    const b = this.path[i + 1] as Vec3;
    const s0 = this.s[i] as number;
    const L = (this.s[i + 1] as number) - s0;
    const k = L > 0 ? Math.max(0, Math.min(1, (s - s0) / L)) : 0;
    const p = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
    const t = norm({ x: b.x - a.x, y: b.y - a.y });
    if (low) {
      const zs = this.path.filter((_, j) => Math.abs((this.s[j] as number) - s) < 0.01).map((q) => q.z);
      if (zs.length) return { p: { ...p, z: Math.min(p.z, ...zs) }, t };
    }
    return { p, t };
  }

  /** Body trasy mezi staničeními s0 < s1 (konce dopočtené, vnitřní lomy zachované). */
  between(s0: number, s1: number): Vec3[] {
    const inner = this.path.filter((_, j) => {
      const sj = this.s[j] as number;
      return sj > s0 + 0.5 && sj < s1 - 0.5;
    });
    return [this.at(s0).p, ...inner, this.at(s1).p];
  }

  /** Staničení lomů v půdorysu (změna směru > 1°) mezi začátkem a koncem. */
  corners(): number[] {
    const out: number[] = [];
    for (let j = 1; j < this.path.length - 1; j++) {
      const a = this.path[j - 1] as Vec3;
      const b = this.path[j] as Vec3;
      const c = this.path[j + 1] as Vec3;
      const u = norm({ x: b.x - a.x, y: b.y - a.y });
      const v = norm({ x: c.x - b.x, y: c.y - b.y });
      if ((u.x === 0 && u.y === 0) || (v.x === 0 && v.y === 0)) continue;
      if (u.x * v.x + u.y * v.y < Math.cos(Math.PI / 180)) out.push(this.s[j] as number);
    }
    return out;
  }

  /**
   * Staničení nejbližšího bodu trasy k bodu p v půdorysu. Trasa nad sebou (vřetenové přes 360°) má v témže místě
   * víc staničení – s výškou `z` se vybere to, které jí je nejblíž.
   */
  locate(p: Vec2, z?: number): number {
    let best = { d: Infinity, s: 0 };
    for (let j = 1; j < this.path.length; j++) {
      const a = this.path[j - 1] as Vec3;
      const b = this.path[j] as Vec3;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const L = dx * dx + dy * dy;
      const k = L > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L)) : 0;
      const off = z === undefined ? 0 : Math.abs(a.z + (b.z - a.z) * k - z) * Z_WEIGHT;
      const d = Math.hypot(p.x - (a.x + dx * k), p.y - (a.y + dy * k)) + off;
      if (d < best.d - 1e-6) best = { d, s: (this.s[j - 1] as number) + Math.sqrt(L) * k };
    }
    return best.s;
  }
}
