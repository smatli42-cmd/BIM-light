// Výchozí odstup koleček a nohou od předku dna. U dveří před korpusem (docs/navrh-posuvne-dvere.md 1) visí vpředu pod
// dnem vodítko, přední kolečka a nohy proto stojí až za ním.
import { boardBox } from './frame.ts';
import type { CabinetFitting } from './fittings.ts';
import { cabinetSlide } from './sliding.ts';
import type { Cabinet } from './types.ts';

/** Výchozí osa kolečka a nožky od hran dna. */
export const UNDER_INSET = 40;
/** Mezera od kraje dna k noze nebo podnoži z AI (mm). */
export const FEET_OFFSET = 20;
/** Půl desky kolečka (60) a pár mm vůle za vodítkem. */
const HALF = 34;

/** Kam od předku dna sahá vodítko dveří před korpusem (0 = žádné). */
export function guideReach(c: Cabinet): number {
  const m = cabinetSlide(c);
  const bottom = c.boards.find((b) => b.gen === 'bottom');
  return m && bottom ? Math.max(0, m.plinthFace - Math.max(m.body, boardBox(bottom).y)) : 0;
}

/** Výchozí odstup od předku: osa kolečka a nožky, u tvaru z AI jeho kraj. */
export function frontInset(c: Cabinet, f: Pick<CabinetFitting, 'typeId'>): number {
  const guide = guideReach(c);
  return f.typeId
    ? Math.max(FEET_OFFSET, Math.ceil(guide))
    : Math.max(UNDER_INSET, guide && Math.ceil(guide) + HALF);
}

/** Kování pod dnem s doplněným odstupem od předku; ruční odstup menší než vodítko ustoupí za něj. */
export function withFrontInset(c: Cabinet, f: CabinetFitting): CabinetFitting {
  const under = f.kind === 'caster' || f.kind === 'foot' || f.kind === 'base';
  const host = under && c.sliding && c.boards.find((b) => b.id === f.host);
  if (!host || host.gen !== 'bottom' || !guideReach(c)) return f;
  return { ...f, inset: { ...f.inset, bottom: Math.max(f.inset?.bottom ?? 0, frontInset(c, f)) } };
}
