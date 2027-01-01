// Rovný podhled vikýře (docs/navrh-podkrovi-detaily.md 4): obrys a výška z geometrie vikýře. Podhled jde od čela mezi
// bočnicemi dozadu a končí tam, kde dojde k šikmině hlavní střechy; když je u konce otvoru ve střeše níž než šikmina,
// zavře ho svislé čelo až k ní. Jen výpočet, zápis do modelu dělá follow-ceiling.ts.
import type { CeilingOutline } from '../ceiling/types.ts';
import type { DormerGeometry } from './geometry.ts';

/** Nejmenší hloubka podhledu za čelem (mm). */
const LEAST_DEPTH = 300;
/** Menší čelo vzadu nemá (mm). */
const LEAST_FACE = 0.5;

/** Meze výšky spodního líce podhledu s deskami tloušťky `thickness` (absolutně, mm). */
export function flatCeilingRange(g: DormerGeometry, thickness: number): { min: number; max: number } {
  const v = g.vf + g.tw;
  return {
    min: g.mainUnder + g.tanMain * (v + LEAST_DEPTH),
    max: g.dormerUnder + g.tanDormer * v - thickness,
  };
}

export interface FlatCeilingShape {
  readonly outline: Extract<CeilingOutline, { kind: 'own' }>;
  /** Hloubka od vnitřního líce čela a výška čela vzadu (0 = došel k šikmině). */
  readonly depth: number;
  readonly face: number;
}

/** Obrys podhledu se spodním lícem ve výšce `z` (absolutně, mm). */
export function flatCeilingShape(g: DormerGeometry, z: number): FlatCeilingShape {
  const front = g.vf + g.tw;
  const slope = (z - g.mainUnder) / g.tanMain;
  const hole = g.back === null ? g.vJoin : g.vRidge;
  const back = Math.max(hole, slope);
  const face = g.mainUnder + g.tanMain * back - z;
  const [i0, i1] = [g.s0 + g.tc, g.s1 - g.tc];
  // V líci fasády je otvor ve střeše až k vnějším lícům bočnic: za koncem bočnice se podhled rozšíří k jeho hraně.
  const wide = g.facade ? Math.min(g.vCheek, slope) : back;
  const [o0, o1] = g.facade ? [g.s0, g.s1] : [i0, i1];
  const closed = face > LEAST_FACE;
  type Side = [s: number, v: number][];
  // Jedna strana od čela dozadu: konec bočnice, začátek čela pod šikminou, zadní roh.
  const side = (inner: number, outer: number): Side => [
    [inner, front],
    ...(g.facade && wide < back - 1
      ? ([
          [inner, wide],
          [outer, wide],
        ] as Side)
      : []),
    ...(closed && slope > (g.facade ? wide : front) + 1 ? ([[outer, slope]] as Side) : []),
    [outer, back],
  ];
  const ring = [...side(i1, o1), ...side(i0, o0).reverse()];
  const r1 = (v: number) => Math.round(v * 10) / 10;
  const pt = ([s, v]: [number, number]) => {
    const p = g.at(s, v);
    return { x: r1(p.x), y: r1(p.y) };
  };
  const rises = closed ? ([o1, o0] as const).map((s) => ({ at: pt([s, back]), rise: r1(face) })) : [];
  return {
    outline: { kind: 'own', points: ring.map(pt), rises },
    depth: back - front,
    face: closed ? face : 0,
  };
}
