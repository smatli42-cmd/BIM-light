// Popis jednoho vygenerovaného trámu před zápisem do modelu (S4b): klíč části, role, typ, osa v absolutních
// souřadnicích a zakončení; zakončení „k prvku“ odkazuje klíčem (id dostane prvek až při zápisu).
import type { Vec2 } from '../geometry/index.ts';
import type { BeamHAlign, BeamRole, BeamVAlign } from '../beam/types.ts';
import type { Model, Status } from '../model/types.ts';
import type { RoofGeometry } from '../roof/planes.ts';
import type { RoofLine } from '../roof/lines.ts';
import type { Roof } from '../roof/types.ts';
import type { FixedRole } from './fixed-types.ts';
import type { RoofFrameSettings } from './types.ts';

export interface P3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export type CutSpec =
  | { readonly kind: 'vertical' }
  | { readonly kind: 'horizontal' }
  /** Podle střechy (okap podle úhlu okapu, štít, hřeben, nároží – nejbližší hrana; beam/roof-cut.ts). */
  | { readonly kind: 'roof' }
  | { readonly kind: 'angle'; readonly angle: number }
  | { readonly kind: 'to'; readonly key: string };

export interface MemberSpec {
  readonly key: string;
  readonly role: BeamRole;
  readonly typeId: string;
  /** Body osy, z absolutně (nad ±0,000). */
  readonly start: P3;
  readonly end: P3;
  readonly vAlign: BeamVAlign;
  readonly hAlign: BeamHAlign;
  /** Natočení průřezu svislého sloupku (°); chybí = 0. */
  readonly rotation?: number;
  readonly startCut?: CutSpec;
  readonly endCut?: CutSpec;
  /** Stav jiný než krov (výměny a krajní krokve u otvoru ve stávajícím krovu jsou nové). */
  readonly status?: Status;
}

export interface FrameCtx {
  readonly model: Model;
  readonly roof: Roof;
  readonly g: RoofGeometry;
  readonly s: RoofFrameSettings;
  /** Typy prvků, které v nastavení nemají pole. */
  readonly fixed: Readonly<Record<FixedRole, string>>;
}

export const VERTICAL: CutSpec = { kind: 'vertical' };
export const BY_ROOF: CutSpec = { kind: 'roof' };

export function section(ctx: FrameCtx, typeId: string): { width: number; height: number } {
  const t = ctx.model.beamTypes[typeId];
  return t ? { width: t.width, height: t.height } : { width: 100, height: 100 };
}

/** Klíč čáry střechy z rovin po stranách (stabilní při změně sklonu i rozměrů). */
export const lineKey = (prefix: string, l: RoofLine): string =>
  `${prefix}${[...l.planes].sort((a, b) => a - b).join('-')}`;

/** Vzdálenost bodu od úsečky v půdorysu. */
export function distToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

/** Leží bod uvnitř mnohoúhelníku v půdorysu (paprsek)? */
export function insidePoly(p: Vec2, poly: readonly Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i] as Vec2;
    const b = poly[j] as Vec2;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
