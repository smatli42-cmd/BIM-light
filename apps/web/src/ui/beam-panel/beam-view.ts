// Co panel trámů ukazuje na obrázcích (maketa panelu trámů, část 3 a pravidlo 2): hodnoty vybraného trámu
// i s právě rozepsanými poli, skutečný sklon a skutečné řezy konců z jádra. Jen čte model, nic nemění.
import {
  beamEndPlane,
  beamLength,
  beamSection,
  bottomZ,
  braceGeometry,
  braceResult,
  findBeam,
  frameTrusses,
  inferBracePlace,
  trussKeyOf,
  type Beam,
  type BeamPoint,
  type Model,
} from '@bim-light/core';
import type { Drafts } from '../field-picture/FieldScope.tsx';
import type { BraceInputPic } from './dia-member.ts';
import type { SectionInput } from './dia-section.ts';
import type { CutLine, SideInput } from './dia-side.ts';

/** Trám s rozepsanými hodnotami polí (jméno pole = testid). */
export function draftBeam(b: Beam, d: Drafts): Beam {
  const point = (id: 'start' | 'end'): BeamPoint => ({
    x: d[`beam-${id}-x`] ?? b[id].x,
    y: d[`beam-${id}-y`] ?? b[id].y,
    z: d[`beam-${id}-z`] ?? b[id].z,
  });
  return { ...b, start: point('start'), end: point('end'), rotation: d['beam-rotation'] ?? b.rotation };
}

/** Sklon od začátku ke konci se znaménkem (°). */
export function signedSlope(b: Pick<Beam, 'start' | 'end'>): number {
  const run = Math.hypot(b.end.x - b.start.x, b.end.y - b.start.y);
  return (Math.atan2(b.end.z - b.start.z, run) * 180) / Math.PI;
}

/** Směr řezu konce v bočním pohledu (px, y dolů): průsečnice roviny řezu se svislou rovinou osy. */
export function cutLine(m: Model, b: Beam, end: 'start' | 'end'): CutLine {
  const cut = end === 'start' ? b.startCut : b.endCut;
  if (!cut || cut.kind === 'square' || beamLength(b) < 1) return null;
  const { n } = beamEndPlane(m, b, end);
  const [dx, dy] = [b.end.x - b.start.x, b.end.y - b.start.y];
  const run = Math.hypot(dx, dy);
  // Svislý trám nemá půdorysný směr; vezme se ten, do kterého se řez sklání.
  const across = Math.hypot(n.x, n.y);
  const h = run > 1 ? (n.x * dx + n.y * dy) / run : across;
  const l = Math.hypot(h, n.z);
  return l < 1e-6 ? null : [-n.z / l, -h / l];
}

export function sectionView(m: Model, b: Beam): SectionInput {
  const { width, height } = beamSection(m, b);
  const profile = m.beamTypes[b.typeId]?.profile;
  return { b: width, h: height, profile, rot: b.rotation, v: b.vAlign, hh: b.hAlign };
}

export function sideView(m: Model, b: Beam): SideInput {
  return {
    slope: signedSlope(b),
    z1: b.start.z,
    z2: b.end.z,
    length: beamLength(b),
    v: b.vAlign,
    h: beamSection(m, b).height,
    cutA: cutLine(m, b, 'start'),
    cutB: cutLine(m, b, 'end'),
  };
}

/** Sklon střechy pro obrázek prvku v krovu: krokev svůj, nárožní a úžlabní přepočtený, ostatní běžný. */
export function pictureSlope(b: Beam): number {
  const slope = Math.abs(signedSlope(b));
  if (b.role === 'rafter') return slope;
  if (b.role !== 'hip' && b.role !== 'valley') return 40;
  return (Math.atan(Math.tan((Math.min(slope, 80) * Math.PI) / 180) * Math.SQRT2) * 180) / Math.PI;
}

/** Výška spodního líce vaznice nad podlahou sloupku, když sloupek a vaznice nejsou známé. */
const PURLIN_HEIGHT = 2700;

/** Pásek na obrázku; null = trám není pásek mezi sloupkem a vaznicí. */
export function braceView(m: Model, b: Beam, d: Drafts): BraceInputPic | null {
  const place = inferBracePlace(m, b);
  if (!place) return null;
  const angle = d['brace-angle'] ?? place.angle;
  const footHeight = d['brace-foot'] ?? place.footHeight;
  const r = braceResult(m, { ...b, place: { ...place, angle, footHeight } });
  const [post, purlin] = [findBeam(m, place.postId), findBeam(m, place.purlinId)];
  const floor = (post && m.storeys[post.storeyId]?.elevation) ?? 0;
  return {
    angle,
    foot: footHeight,
    side: place.side >= 0 ? 1 : -1,
    height: purlin ? bottomZ(m, purlin) - floor : PURLIN_HEIGHT,
    arm: r && 'arm' in r ? r.arm : null,
  };
}

/** Nový pásek (sloupek 140, vaznice ve výšce 2 700 mm): jen názorně, skutečná místa se teprve kliknou. */
export function newBraceView(angle: number, foot: number, braceHeight: number): BraceInputPic {
  const g = braceGeometry({
    origin: { x: 0, y: 0 },
    dir: { x: 1, y: 0 },
    half: 70,
    floorZ: 0,
    postBottomZ: 0,
    purlinBottomZ: PURLIN_HEIGHT,
    braceHeight,
    angle,
    footHeight: foot,
  });
  return { angle, foot, side: 1, height: PURLIN_HEIGHT, arm: typeof g === 'string' ? null : g.arm };
}

export interface TrussView {
  readonly roofId: string;
  readonly truss: string;
  readonly along: number;
  /** Trámů ve vazbě; vazeb na hřebeni a kolikátá to je. */
  readonly beams: number;
  readonly count: number;
  readonly index: number;
}

/** Plná vazba generátoru, do které trám patří. */
export function trussView(m: Model, b: Beam): TrussView | null {
  const frame = b.generator && m.roofFrames[b.generator.generatorId];
  const key = trussKeyOf(b);
  if (!frame || !key) return null;
  const ridge = key.split('|')[0];
  const all = frameTrusses(m, frame).filter((t) => t.truss.split('|')[0] === ridge);
  const index = all.findIndex((t) => t.truss === key);
  const t = all[index];
  if (!t) return null;
  return {
    roofId: frame.roofId,
    truss: key,
    along: t.along,
    beams: t.beamIds.length,
    count: all.length,
    index,
  };
}

/** Společná hodnota vybraných prvků; null = mají různé. */
export function common<T>(xs: readonly T[]): T | null {
  const [first] = xs;
  return first !== undefined && xs.every((x) => x === first) ? first : null;
}
