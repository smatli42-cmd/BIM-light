// Zakrývání nábytku v půdorysu (STAV-zakryvani-pudorys): kus = prvek s vlastní kresbou, složený z dílů.
// Díl = plocha shora s výškou; podle ní jádro rozhodne, která čára jiného kusu je pod ním.
import type { PlanePolygon } from '../covering/polygon.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';

/** Výjimka z pořadí podle výšky (chybí = podle výšky). */
export const PLAN_ORDERS = ['top', 'bottom'] as const;
export type PlanOrder = (typeof PLAN_ORDERS)[number];

export interface Box2 {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Díl kusu shora: obrys a otvory (sudý počet průchodů = mimo), výšky nad ±0. */
export interface CoverPart {
  readonly rings: readonly (readonly Vec2[])[];
  readonly box: Box2;
  readonly top: number;
  /** Výška povrchu v bodě u nerovného dílu; null = bod mimo povrch. Chybí = všude `top`. */
  readonly heightAt?: (p: Vec2) => number | null;
  /** Plocha nerovného dílu, která je výš než `z`; chybí = celý díl má výšku `top`. */
  readonly above?: (z: number) => readonly PlanePolygon[];
  /** Průhledný materiál (sklo): nezakrývá, dokud to styl nezapne. */
  readonly glass?: true;
}

/** Díly jednoho kusu: `covers` zakrývají ostatní, `own` určují výšku jeho vlastních čar a výplní. */
export interface PieceParts {
  readonly covers: readonly CoverPart[];
  readonly own: readonly CoverPart[];
}

/** Kus v kresbě půdorysu připravený k zakrývání. */
export interface CoverPiece {
  readonly id: Id;
  /** Obálka kresby kusu. */
  readonly box: Box2;
  /** Pořadí: větší zakrývá menší bez ohledu na výšku; stejné = rozhodne výška. */
  readonly rank: number;
  /** Kus celý nad rovinou řezu, který styl kreslí jen čárkovaně: nic pod sebou nezakrývá. */
  readonly dashed: boolean;
  readonly glassCovers: boolean;
  /** Díly kusu; počítají se, až když se kus s něčím překrývá. */
  readonly parts: () => PieceParts;
}

export const boxOf = (pts: readonly Vec2[]): Box2 => {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of pts) {
    if (p.x < x0) x0 = p.x;
    if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.y > y1) y1 = p.y;
  }
  return { x0, y0, x1, y1 };
};

/** Dotýkají se obálky, nebo jsou k sobě blíž než `gap`? */
export const boxesMeet = (a: Box2, b: Box2, gap = 0): boolean =>
  a.x0 <= b.x1 + gap && b.x0 <= a.x1 + gap && a.y0 <= b.y1 + gap && b.y0 <= a.y1 + gap;
