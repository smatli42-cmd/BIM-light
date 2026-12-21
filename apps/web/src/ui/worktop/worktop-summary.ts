// Souhrny sekcí menu pracovní desky (maketa menu skupiny A, DeskaSpoj): jedna řádka hodnot pod názvem sekce.
import { topGroupOf, worktopJunctionMarks, type Model, type Worktop } from '@bim-light/core';

const STATUS: Record<string, string> = { existing: 'stávající', demolished: 'bourání', new: 'nový' };
const SHAPE = { L: 'v rohu', T: 'do T' } as const;
const KIND: Record<string, string> = {
  miter: 'na pokos',
  butt: 'na tupo',
  through: 'na tupo',
  none: 'bez spoje',
};

const pieces = (n: number) => (n === 1 ? '1 kus' : n < 5 ? `${n} kusy` : `${n} kusů`);

export function sizeSummary(w: Worktop): string {
  return `tl. ${w.thickness} mm · přesah vpředu ${w.overhang.front} mm`;
}

/** „T na tupo · 2 kusy“ – první spoj a počet kusů; bez spojů v rozích ruční spáry nebo „jeden kus“. */
export function junctionSummary(m: Model, w: Worktop, count: number): string {
  const [first] = worktopJunctionMarks(m, w);
  if (first) return `${first.shape === 'T' ? 'T' : 'roh'} ${KIND[first.kind]} · ${pieces(count)}`;
  return w.joints.length ? `${w.joints.length}× spára · ${pieces(count)}` : 'jeden kus';
}

export const cornerSummary = (w: Worktop) => (w.corners?.length ? `${w.corners.length}× zaoblený` : 'ostré');

export const cutoutSummary = (w: Worktop) => {
  const n = w.cutouts?.length ?? 0;
  return n ? `${n}× výřez` : 'žádné';
};

export function materialSummary(m: Model, w: Worktop): string {
  const mat = w.materialId ? m.materials[w.materialId]?.name : 'bez materiálu';
  return [mat, w.mark, STATUS[w.status]].filter(Boolean).join(' · ');
}

/** Pod nadpisem: „ve skupině · 2 kusy“ nebo jen počet kusů. */
export const headSummary = (m: Model, w: Worktop, count: number) =>
  topGroupOf(m, w.id) ? `ve skupině · ${pieces(count)}` : pieces(count);

export const markTitle = (shape: 'L' | 'T') => `Spoj ${SHAPE[shape]}`;
export const kindLabel = (k: string) => KIND[k] ?? k;
