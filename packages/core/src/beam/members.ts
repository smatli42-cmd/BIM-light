// Osy prvků krovu vázaných na jiné prvky (pásek, fošna párové kleštiny, výměna – připomínka uživatele
// 2026-11-29: „hotový pásek nejde upravit“). Jedna funkce pro příkaz i pro přepočet po každé změně modelu
// (follow.ts): uložené umístění (Beam.place) + aktuální poloha sloupku, vaznice a krokví → osa. Chyba zadání
// se vrací jako text (příkaz ji ohlásí, přepočet trám nechá, kde je).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { beamAxis, beamSection, beamSolid } from './geometry.ts';
import type { Beam, BeamPoint } from './types.ts';

export type MemberAxis = { readonly start: BeamPoint; readonly end: BeamPoint } | string;

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Spodní líc trámu (absolutní z) – nejnižší bod tělesa. */
const bottomZ = (m: Model, b: Beam) =>
  Math.min(
    ...beamSolid(m, b)
      .faces.flat()
      .map((p) => p.z),
  );

/** Nejmenší a největší úhel pásku od vodorovné (°). */
export const BRACE_ANGLE_RANGE = [20, 70] as const;

/**
 * Pásek ve svislé rovině vaznice na střed sloupku: horní konec na spodním líci vaznice ve vzdálenosti `arm`
 * od osy sloupku (vodorovně), dolní na líci sloupku; úhel od vodorovné.
 */
export function braceAxis(
  m: Model,
  post: Beam,
  purlin: Beam,
  side: number,
  angle: number,
  arm: number,
): MemberAxis {
  const [lo, hi] = BRACE_ANGLE_RANGE;
  if (!(angle >= lo && angle <= hi)) return `Úhel pásku musí být ${lo}–${hi}°`;
  const pa = beamAxis(m, purlin);
  const len = Math.hypot(pa.b.x - pa.a.x, pa.b.y - pa.a.y);
  if (len < 1) return 'Vaznice je svislá – pásek k ní nejde';
  const k = side >= 0 ? 1 : -1;
  const d = { x: ((pa.b.x - pa.a.x) / len) * k, y: ((pa.b.y - pa.a.y) / len) * k };
  const half = beamSection(m, post).width / 2;
  if (!(arm > half + 50)) return 'Vzdálenost spoje s vaznicí musí být větší než půl šířky sloupku + 50 mm';
  const e = m.storeys[post.storeyId]?.elevation ?? 0;
  const zTop = bottomZ(m, purlin) - e;
  const zLow = zTop - (arm - half) * Math.tan((angle * Math.PI) / 180);
  const at = (t: number, z: number): BeamPoint => ({
    x: r1(post.start.x + d.x * t),
    y: r1(post.start.y + d.y * t),
    z: r1(z),
  });
  return { start: at(half, zLow), end: at(arm, zTop) };
}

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

/**
 * Osa trámu podle uloženého umístění pásku / kleštiny / výměny; `missing` = hostitel zmizel (umístění se
 * zruší), null = trám nemá takové umístění.
 */
export function memberAxis(m: Model, b: Beam): MemberAxis | 'missing' | null {
  const p = b.place;
  if (!p || (p.kind !== 'brace' && p.kind !== 'collar' && p.kind !== 'trimmer')) return null;
  if (p.kind === 'brace') {
    const [post, purlin] = [beamIn(m, p.postId), beamIn(m, p.purlinId)];
    return post && purlin ? braceAxis(m, post, purlin, p.side, p.angle, p.arm) : 'missing';
  }
  const [a, c] = [beamIn(m, p.rafterIds[0]), beamIn(m, p.rafterIds[1])];
  if (!a || !c) return 'missing';
  if (p.kind === 'trimmer') return trimmerAxis(m, a, c, p.at);
  return collarAxis(m, a, c, p.z, p.side, beamSection(m, b).width);
}

/**
 * Umístění pásku, který ho nemá uložené (pásek ze starší verze nebo z generátoru): sloupek a vaznice ze
 * zakončení konců „k prvku“, strana, úhel a vzdálenost spoje z osy. Null = nejde o pásek mezi dvěma trámy.
 */
export function inferBracePlace(m: Model, b: Beam): Extract<Beam['place'], { kind: 'brace' }> | null {
  if (b.place?.kind === 'brace') return b.place;
  const [sc, ec] = [b.startCut, b.endCut];
  if (b.role !== 'brace' || sc?.kind !== 'element' || ec?.kind !== 'element') return null;
  const [post, purlin] = [beamIn(m, sc.elementId), beamIn(m, ec.elementId)];
  if (!post || !purlin) return null;
  const d = { x: purlin.end.x - purlin.start.x, y: purlin.end.y - purlin.start.y };
  const v = { x: b.end.x - post.start.x, y: b.end.y - post.start.y };
  const run = Math.hypot(b.end.x - b.start.x, b.end.y - b.start.y);
  if (run < 1) return null;
  const angle = (Math.atan2(Math.abs(b.end.z - b.start.z), run) * 180) / Math.PI;
  return {
    kind: 'brace',
    postId: post.id,
    purlinId: purlin.id,
    side: v.x * d.x + v.y * d.y >= 0 ? 1 : -1,
    angle: r1(angle),
    arm: r1(Math.hypot(v.x, v.y)),
  };
}
