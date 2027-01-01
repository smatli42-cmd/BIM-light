// Složit zpět na vikýř: proč stěna na místě čela nebo bočnice za díl vikýře neplatí (nález z vydání 6, 1. 1. 2027).
import type { Model } from '../model/types.ts';
import { wallTop } from '../wall-height/base-slab.ts';
import type { Wall } from '../wall/types.ts';

/** O kolik od svého místa (mm) se ještě hledá stěna, která mohla být dílem vikýře. */
export const LOOK = 1500;

export interface Candidate {
  readonly w: Wall;
  /** Vzdálenost od místa dílu (mm). */
  readonly d: number;
  readonly length: number;
}

/** Nejvyšší stěna na místě dílu, jinak nejbližší; text, co jí brání. */
export function whyNot(m: Model, roofId: string, list: readonly Candidate[], near: number): string {
  const close = list.filter((c) => c.d <= near).sort((a, b) => wallTop(m, b.w) - wallTop(m, a.w));
  const best = close[0] ?? [...list].sort((a, b) => a.d - b.d)[0];
  if (!best) return '';
  const { w, d, length } = best;
  const name = `${m.wallTypes[w.typeId]?.name ?? 'stěna'}, délka ${Math.round(length)} mm`;
  if (d > near)
    return `nejbližší stěna (${name}) je ${Math.round(d)} mm od kraje střechy vikýře, smí nejvýš ${near} mm`;
  return w.roofAttach && w.roofAttach.roofId !== roofId
    ? `stěna na tom místě (${name}) je připojená k jiné střeše`
    : `stěna na tom místě (${name}) není připojená ke střeše vikýře (Připojit ke střeše)`;
}
