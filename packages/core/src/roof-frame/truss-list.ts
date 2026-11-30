// Plné vazby generátoru krovu jako celky (S4c – stávající krov: vygenerovat, posunout vazbu na zaměření,
// zamknout). Vazba = trámy, jejichž klíč části začíná klíčem vazby („<rovina-rovina>|v<pořadí>“);
// poloha vazby = vzdálenost sloupků od začátku hřebene (mm).
import type { Beam } from '../beam/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { roofGeometry } from '../roof/planes.ts';
import { findRoof } from '../roof/queries.ts';
import { frameBeams } from './generate.ts';
import { lineKey } from './spec.ts';
import type { RoofFrame } from './types.ts';

const TRUSS_KEY = /^([^|]+\|v\d+)/;

/** Klíč vazby, do které trám generátoru patří (nebo null). */
export const trussKeyOf = (b: Beam): string | null => TRUSS_KEY.exec(b.generator?.key ?? '')?.[1] ?? null;

/** Hřeben vazby: počátek a jednotkový směr v půdorysu (z aktuální střechy). */
export function trussRidge(m: Model, f: RoofFrame, truss: string): { a: Vec2; d: Vec2 } | null {
  const roof = findRoof(m, f.roofId);
  if (!roof) return null;
  const lk = truss.split('|')[0];
  const l = roofGeometry(m, roof).lines.find((x) => x.kind === 'ridge' && lineKey('', x) === lk);
  if (!l) return null;
  const len = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) || 1;
  return { a: l.a, d: { x: (l.b.x - l.a.x) / len, y: (l.b.y - l.a.y) / len } };
}

export interface TrussInfo {
  readonly truss: string;
  /** Vzdálenost vazby od začátku hřebene (mm, průměr sloupků; bez sloupků průměr všech trámů). */
  readonly along: number;
  readonly beamIds: readonly string[];
  readonly locked: boolean;
}

/** Plné vazby krovu seřazené podél hřebene. */
export function frameTrusses(m: Model, f: RoofFrame): TrussInfo[] {
  const groups = new Map<string, Beam[]>();
  for (const b of frameBeams(m, f.id)) {
    const k = trussKeyOf(b);
    if (k) groups.set(k, [...(groups.get(k) ?? []), b]);
  }
  return [...groups.entries()]
    .map(([truss, beams]) => {
      const r = trussRidge(m, f, truss);
      const posts = beams.filter((b) => b.role === 'post');
      const pts = (posts.length ? posts : beams).map((b) => b.start);
      const along = r
        ? pts.reduce((s, p) => s + (p.x - r.a.x) * r.d.x + (p.y - r.a.y) * r.d.y, 0) / pts.length
        : 0;
      return {
        truss,
        along: Math.round(along),
        beamIds: beams.map((b) => b.id),
        locked: beams.every((b) => b.generator?.locked),
      };
    })
    .sort((a, b) => a.truss.split('|')[0]?.localeCompare(b.truss.split('|')[0] ?? '') || a.along - b.along);
}
