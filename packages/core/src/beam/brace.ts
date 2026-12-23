// Pásek mezi sloupkem a vaznicí (pokyn uživatele 2026-11-30: „rozměry pásku budou určovány výškou spodní
// hrany pásku napojené na sloupek od podlahy a úhlem“). Zadání: výška spodní hrany pásku v místě, kde protne
// líc sloupku, nad podlažím sloupku (footHeight) a úhel od vodorovné. Horní konec se dopočítá ke spodnímu líci
// vaznice; vzdálenost spoje od osy sloupku a délka jsou výsledek. Jedna čistá funkce pro příkaz, přepočet
// po změně modelu (members.ts → follow) i generátor krovu (plné vazby).
import type { Vec2 } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { beamFrame, beamAxis, beamSection, beamSolid } from './geometry.ts';
import type { Beam, BeamPoint } from './types.ts';

const r1 = (v: number) => Math.round(v * 10) / 10;
const RAD = Math.PI / 180;

/** Nejmenší a největší úhel pásku od vodorovné (°). */
export const BRACE_ANGLE_RANGE = [20, 70] as const;
/** Výchozí výška spodní hrany pásku na líci sloupku nad podlahou (mm) a úhel (°). */
export const BRACE_DEFAULTS = { footHeight: 1800, angle: 45 } as const;
/** Nejmenší svislé převýšení osy pásku mezi sloupkem a vaznicí (mm) – kratší pásek nedává smysl. */
const MIN_RISE = 50;

export interface BraceInput {
  /** Bod osy sloupku v půdorysu a jednotkový směr pásku po vaznici (se stranou). */
  readonly origin: Vec2;
  readonly dir: Vec2;
  /** Půl šířky sloupku (líc od osy, mm). */
  readonly half: number;
  /** Absolutní výšky: podlaha (podlaží sloupku), pata sloupku, spodní líc vaznice. */
  readonly floorZ: number;
  readonly postBottomZ: number;
  readonly purlinBottomZ: number;
  /** Výška průřezu pásku (mm) – spodní hrana je o půl výšky kolmo pod osou. */
  readonly braceHeight: number;
  readonly angle: number;
  readonly footHeight: number;
  /** Rozsah vaznice podél `dir` od osy sloupku (mm); spoj musí ležet na ní. */
  readonly reach?: readonly [number, number];
}

export interface BraceGeometry {
  /** Absolutní body osy: na líci sloupku a na spodním líci vaznice. */
  readonly start: BeamPoint;
  readonly end: BeamPoint;
  /** Vzdálenost spoje s vaznicí od osy sloupku (vodorovně, mm) a délka osy (mm). */
  readonly arm: number;
  readonly length: number;
}

/** Osa pásku z výšky napojení a úhlu, nebo text chyby (pásek by mířil mimo vaznici / sloupek). */
export function braceGeometry(p: BraceInput): BraceGeometry | string {
  const [lo, hi] = BRACE_ANGLE_RANGE;
  if (!(p.angle >= lo && p.angle <= hi)) return `Úhel pásku musí být ${lo}–${hi}°`;
  const a = p.angle * RAD;
  const foot = p.floorZ + p.footHeight;
  if (!(foot >= p.postBottomZ)) return 'Výška napojení je pod patou sloupku – pásek by sloupek minul';
  const zLow = foot + p.braceHeight / 2 / Math.cos(a);
  const rise = p.purlinBottomZ - zLow;
  if (rise < MIN_RISE)
    return 'Pásek v této výšce a pod tímto úhlem vaznici nezasáhne (spodní hrana je u vaznice) – sniž výšku napojení';
  const arm = p.half + rise / Math.tan(a);
  const [from, to] = p.reach ?? [-Infinity, Infinity];
  if (!inReach(arm, from, to))
    return `Pásek by mířil za konec vaznice (spoj ${Math.round(arm)} mm od osy sloupku) – zvětši úhel nebo zvyš výšku napojení`;
  const at = (t: number, z: number): BeamPoint => ({
    x: r1(p.origin.x + p.dir.x * t),
    y: r1(p.origin.y + p.dir.y * t),
    z: r1(z),
  });
  return {
    start: at(p.half, zLow),
    end: at(arm, p.purlinBottomZ),
    arm: r1(arm),
    length: r1(rise / Math.sin(a)),
  };
}

const inReach = (t: number, from: number, to: number) => t >= Math.min(from, to) && t <= Math.max(from, to);

/** Spodní líc trámu (absolutní z) – nejnižší bod tělesa. */
export const bottomZ = (m: Model, b: Beam) =>
  Math.min(
    ...beamSolid(m, b)
      .faces.flat()
      .map((p) => p.z),
  );

/**
 * Vzdálenost líce sloupku od osy ve směru `dir` (půdorys). Obdélníkový sloupek 100/200 má napříč jiný rozměr
 * než podél; čtvercový bere vždy půl šířky.
 */
export function postHalf(
  size: { readonly width: number; readonly height: number },
  rotation: number,
  dir: Vec2,
): number {
  if (Math.abs(size.width - size.height) < 0.1) return size.width / 2;
  const f = beamFrame({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, rotation);
  const along = (v: { x: number; y: number }) => Math.abs(v.x * dir.x + v.y * dir.y);
  const [l, u] = [along(f.left), along(f.up)];
  return Math.min(size.width / 2 / Math.max(l, 1e-9), size.height / 2 / Math.max(u, 1e-9));
}

/** Vstup pásku ze sloupku a vaznice v modelu; text = chyba. */
function braceInput(
  m: Model,
  post: Beam,
  purlin: Beam,
  side: number,
  braceHeight: number,
): Omit<BraceInput, 'angle' | 'footHeight'> | string {
  const pa = beamAxis(m, purlin);
  const len = Math.hypot(pa.b.x - pa.a.x, pa.b.y - pa.a.y);
  if (len < 1) return 'Vaznice je svislá – pásek k ní nejde';
  const k = side >= 0 ? 1 : -1;
  const dir = { x: ((pa.b.x - pa.a.x) / len) * k, y: ((pa.b.y - pa.a.y) / len) * k };
  const s0 = (pa.a.x - post.start.x) * dir.x + (pa.a.y - post.start.y) * dir.y;
  const s1 = (pa.b.x - post.start.x) * dir.x + (pa.b.y - post.start.y) * dir.y;
  const floorZ = m.storeys[post.storeyId]?.elevation ?? 0;
  return {
    origin: post.start,
    dir,
    half: postHalf(beamSection(m, post), post.rotation, dir),
    floorZ,
    postBottomZ: floorZ + Math.min(post.start.z, post.end.z),
    purlinBottomZ: bottomZ(m, purlin),
    braceHeight,
    reach: [s0, s1],
  };
}

/**
 * Pásek ve svislé rovině vaznice na střed sloupku: spodní hrana protne líc sloupku ve výšce `footHeight` nad
 * podlažím sloupku, úhel od vodorovné; osa končí na spodním líci vaznice. Body osy nad podlažím sloupku.
 */
export function braceAxis(
  m: Model,
  post: Beam,
  purlin: Beam,
  place: { readonly side: number; readonly angle: number; readonly footHeight: number },
  braceHeight: number,
): { readonly start: BeamPoint; readonly end: BeamPoint } | string {
  const inp = braceInput(m, post, purlin, place.side, braceHeight);
  if (typeof inp === 'string') return inp;
  const g = braceGeometry({ ...inp, angle: place.angle, footHeight: place.footHeight });
  if (typeof g === 'string') return g;
  const rel = (p: BeamPoint): BeamPoint => ({ ...p, z: r1(p.z - inp.floorZ) });
  return { start: rel(g.start), end: rel(g.end) };
}

const beamIn = (m: Model, id: string): Beam | undefined => {
  const el = m.elements[id];
  return el?.category === 'beam' ? el : undefined;
};

/**
 * Umístění pásku, který ho nemá uložené (pásek ze starší verze nebo z generátoru): sloupek a vaznice ze
 * zakončení konců „k prvku“, strana a úhel z osy, výška spodní hrany na líci sloupku nad podlahou.
 * Null = nejde o pásek mezi dvěma trámy.
 */
export function inferBracePlace(m: Model, b: Beam): Extract<Beam['place'], { kind: 'brace' }> | null {
  if (b.place?.kind === 'brace') return b.place;
  const [sc, ec] = [b.startCut, b.endCut];
  if (b.role !== 'brace' || sc?.kind !== 'element' || ec?.kind !== 'element') return null;
  const [post, purlin] = [beamIn(m, sc.elementId), beamIn(m, ec.elementId)];
  if (!post || !purlin) return null;
  const d = { x: purlin.end.x - purlin.start.x, y: purlin.end.y - purlin.start.y };
  const v = { x: b.end.x - post.start.x, y: b.end.y - post.start.y };
  const arm = Math.hypot(v.x, v.y) || 1;
  const run = Math.hypot(b.end.x - b.start.x, b.end.y - b.start.y);
  if (run < 1) return null;
  const angle = Math.atan2(Math.abs(b.end.z - b.start.z), run) / RAD;
  // Osa na líci sloupku (prodloužení / zkrácení od uloženého začátku), pak o půl průřezu níž.
  const ds = Math.hypot(b.start.x - post.start.x, b.start.y - post.start.y);
  const half = postHalf(beamSection(m, post), post.rotation, { x: v.x / arm, y: v.y / arm });
  const zFace = b.start.z + (half - ds) * Math.tan(angle * RAD);
  const eB = m.storeys[b.storeyId]?.elevation ?? 0;
  const eP = m.storeys[post.storeyId]?.elevation ?? 0;
  const h = beamSection(m, b).height;
  return {
    kind: 'brace',
    postId: post.id,
    purlinId: purlin.id,
    side: v.x * d.x + v.y * d.y >= 0 ? 1 : -1,
    angle: r1(angle),
    // Na celé mm: osa uložená po 0,1 mm by dala 1800,1 místo zadaných 1800.
    footHeight: Math.round(zFace + eB - eP - h / 2 / Math.cos(angle * RAD)),
  };
}

/**
 * Výsledek zadání pásku pro info box a dotaz beam.list: vzdálenost spoje s vaznicí od osy sloupku a délka osy,
 * nebo `error` (výška a úhel nedají spoj s vaznicí). Null = trám není pásek mezi sloupkem a vaznicí.
 */
export function braceResult(
  m: Model,
  b: Beam,
): { readonly arm: number; readonly length: number } | { readonly error: string } | null {
  const place = inferBracePlace(m, b);
  const [post, purlin] = place ? [beamIn(m, place.postId), beamIn(m, place.purlinId)] : [];
  if (!place || !post || !purlin) return null;
  const inp = braceInput(m, post, purlin, place.side, beamSection(m, b).height);
  if (typeof inp === 'string') return { error: inp };
  const g = braceGeometry({ ...inp, angle: place.angle, footHeight: place.footHeight });
  return typeof g === 'string' ? { error: g } : { arm: g.arm, length: g.length };
}
