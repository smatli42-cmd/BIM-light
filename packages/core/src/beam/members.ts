// Osy prvků krovu vázaných na jiné prvky (pásek, fošna párové kleštiny, výměna – připomínka uživatele
// 2026-11-29: „hotový pásek nejde upravit“). Jedna funkce pro příkaz i pro přepočet po každé změně modelu
// (follow.ts): uložené umístění (Beam.place) + aktuální poloha sloupku, vaznice a krokví → osa. Chyba zadání
// se vrací jako text (příkaz ji ohlásí, přepočet trám nechá, kde je).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { braceAxis } from './brace.ts';
import { beamAxis, beamSection } from './geometry.ts';
import type { Beam, BeamPoint } from './types.ts';

export type MemberAxis = { readonly start: BeamPoint; readonly end: BeamPoint } | string;

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Bod osy krokve ve výšce z (absolutně), nebo null, když tam krokev není. */
function atHeight(m: Model, b: Beam, z: number): Vec2 | null {
  const ax = beamAxis(m, b);
  const dz = ax.b.z - ax.a.z;
  if (Math.abs(dz) < 1) return null;
  const t = (z - ax.a.z) / dz;
  if (t < -0.05 || t > 1.05) return null;
  return { x: ax.a.x + (ax.b.x - ax.a.x) * t, y: ax.a.y + (ax.b.y - ax.a.y) * t };
}

/** Fošna párové kleštiny na straně `side` krokví a, b ve výšce osy z (nad podlažím krokve a). */
export function collarAxis(m: Model, a: Beam, b: Beam, z: number, side: number, width: number): MemberAxis {
  const e = m.storeys[a.storeyId]?.elevation ?? 0;
  const [pa, pb] = [atHeight(m, a, z + e), atHeight(m, b, z + e)];
  if (!pa || !pb) return 'Ve výšce kleštiny nejsou obě krokve';
  const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  if (len < 100) return 'Krokve jsou v této výšce u sebe';
  const n = { x: -(pb.y - pa.y) / len, y: (pb.x - pa.x) / len };
  const off = (beamSection(m, a).width / 2 + width / 2) * (side >= 0 ? 1 : -1);
  const q = (v: Vec2): BeamPoint => ({ x: r1(v.x + n.x * off), y: r1(v.y + n.y * off), z });
  return { start: q(pa), end: q(pb) };
}

/** Výměna kolmo na krokev a v místě `at` (promítne se na její osu) k ose krokve b; výška podle krokví. */
export function trimmerAxis(m: Model, a: Beam, b: Beam, at: Vec2): MemberAxis {
  if (a.id === b.id) return 'Výměna potřebuje dvě různé krokve';
  const [ax, bx] = [beamAxis(m, a), beamAxis(m, b)];
  const d = { x: ax.b.x - ax.a.x, y: ax.b.y - ax.a.y };
  const l = Math.hypot(d.x, d.y);
  if (l < 1) return 'První krokev je svislá';
  const t = Math.max(0, Math.min(1, ((at.x - ax.a.x) * d.x + (at.y - ax.a.y) * d.y) / (l * l)));
  const pa = { x: ax.a.x + d.x * t, y: ax.a.y + d.y * t, z: ax.a.z + (ax.b.z - ax.a.z) * t };
  const n = { x: -d.y / l, y: d.x / l };
  // Průsečík přímky pa + n·s s osou druhé krokve v půdorysu.
  const db = { x: bx.b.x - bx.a.x, y: bx.b.y - bx.a.y };
  const den = n.x * db.y - n.y * db.x;
  if (Math.abs(den) < 1e-6) return 'Krokve nejsou vedle sebe (výměna by byla rovnoběžná)';
  const w = { x: bx.a.x - pa.x, y: bx.a.y - pa.y };
  const s = (w.x * db.y - w.y * db.x) / den;
  const u = (w.x * n.y - w.y * n.x) / den;
  if (u < -0.05 || u > 1.05 || Math.abs(s) < 50) return 'Druhá krokev v tomto místě není';
  const e = m.storeys[a.storeyId]?.elevation ?? 0;
  const zb = bx.a.z + (bx.b.z - bx.a.z) * u;
  const pt = (x: number, y: number, z: number): BeamPoint => ({ x: r1(x), y: r1(y), z: r1(z - e) });
  return { start: pt(pa.x, pa.y, pa.z), end: pt(pa.x + n.x * s, pa.y + n.y * s, zb) };
}

const beamIn = (m: Model, id: string): Beam | undefined => {
  const el = m.elements[id];
  return el?.category === 'beam' ? el : undefined;
};

/** Osa nad podlažím hostitele (sloupek, první krokev) převedená na podlaží trámu – mohou se lišit. */
export function inStorey(m: Model, ax: MemberAxis, host: Beam, b: Beam): MemberAxis {
  const level = (x: Beam) => m.storeys[x.storeyId]?.elevation ?? 0;
  const d = level(host) - level(b);
  if (typeof ax === 'string' || !d) return ax;
  const up = (p: BeamPoint): BeamPoint => ({ ...p, z: r1(p.z + d) });
  return { start: up(ax.start), end: up(ax.end) };
}

/**
 * Osa trámu podle uloženého umístění pásku / kleštiny / výměny; `missing` = hostitel zmizel (umístění se
 * zruší), null = trám nemá takové umístění.
 */
export function memberAxis(m: Model, b: Beam): MemberAxis | 'missing' | null {
  const p = b.place;
  if (!p || (p.kind !== 'brace' && p.kind !== 'collar' && p.kind !== 'trimmer')) return null;
  if (p.kind === 'brace') {
    const [post, purlin] = [beamIn(m, p.postId), beamIn(m, p.purlinId)];
    return post && purlin
      ? inStorey(m, braceAxis(m, post, purlin, p, beamSection(m, b).height), post, b)
      : 'missing';
  }
  const [a, c] = [beamIn(m, p.rafterIds[0]), beamIn(m, p.rafterIds[1])];
  if (!a || !c) return 'missing';
  if (p.kind === 'trimmer') return inStorey(m, trimmerAxis(m, a, c, p.at), a, b);
  return inStorey(m, collarAxis(m, a, c, p.z, p.side, beamSection(m, b).width), a, b);
}
