// Značka úrovně podlaží na konci čáry v řezu a pohledu (vzor Revit Levels, ČSN 01 3420; schváleno 2026-12-19):
// praporek hrotem na čáře, nad ním dva řádky – výška („+3,000“, u ±0,000 i „= 285,450 Bpv“) a nad ní název
// („2.NP“). Text roste od praporku ven z kresby (vlevo zarovnaný doprava, vpravo doleva), aby nelezl do budovy.
// Velikost písma `paperSizes.storeyLevelText` (základ 29), pero a barva z funkce grafiky (základ 11).
import type { Primitive, PrimitiveSource } from '../drawing/primitives.ts';
import { drawLevelSymbol, levelMarkSize } from '../level-dim/symbol.ts';
import { elevationText } from '../level-dim/value.ts';
import type { ResolvedEffect } from '../style/types.ts';
import type { PaperSizes } from '../style/paper-sizes.ts';

/** Na kterých koncích čáry úrovně podlaží se kreslí značka (styl pohledu); chybí = obou. */
export type StoreyLevelEnds = 'left' | 'right' | 'both';
export const STOREY_LEVEL_ENDS: readonly StoreyLevelEnds[] = ['left', 'right', 'both'];

/** Role textů značky – klik na název přejmenuje, klik na výšku změní úroveň (web). */
export const STOREY_NAME_ROLE = 'název úrovně';
export const STOREY_VALUE_ROLE = 'výška úrovně';

/** Výška písma značky úrovně na papíře (mm); starší balíček bez ní = výška popisu. */
export const storeyLevelTextSize = (sizes: PaperSizes): number => sizes.storeyLevelText ?? sizes.labelText;

export interface StoreyMark {
  readonly storeyId: string;
  readonly name: string;
  readonly z: number;
  /** Hrot praporku (mm výkresu). */
  readonly x: number;
  readonly side: 'left' | 'right';
  /** Nadmořská výška ±0,000 v m Bpv; null = nepsat. */
  readonly bpv: number | null;
}

/** Text výšky značky: „+3,000“, u ±0,000 se zadanou georeferencí „±0,000 = 285,450 Bpv“. */
export function storeyValueText(z: number, bpv: number | null): string {
  const v = elevationText(z);
  if (Math.abs(z) > 0.5 || bpv === null) return v;
  return `${v} = ${bpv.toFixed(3).replace('.', ',')} Bpv`;
}

export function drawStoreyMark(
  m: StoreyMark,
  sizes: PaperSizes,
  scale: number,
  g: ResolvedEffect,
  filled: boolean,
): Primitive[] {
  const src = (role: string): PrimitiveSource => ({ elementId: m.storeyId, role });
  const symbol = drawLevelSymbol({ x: m.x, z: m.z, text: '', below: false, filled }, sizes, scale, g, {
    role: 'výšková kóta',
  }).filter((p) => p.kind !== 'text');
  const h = levelMarkSize(sizes) * scale;
  const t = storeyLevelTextSize(sizes) * scale;
  const out = m.side === 'left' ? 1 : -1;
  const x = m.x + out * h;
  const align = m.side === 'left' ? 'right' : 'left';
  const text = (y: number, s: string, role: string): Primitive => ({
    kind: 'text',
    at: { x, y },
    text: s,
    heightMm: storeyLevelTextSize(sizes),
    angle: 0,
    align,
    color: g.lineColor,
    source: src(role),
  });
  const valueY = m.z + h + t * 0.9;
  return [
    ...symbol,
    text(valueY, storeyValueText(m.z, m.bpv), STOREY_VALUE_ROLE),
    text(valueY + t * 1.4, m.name, STOREY_NAME_ROLE),
  ];
}
