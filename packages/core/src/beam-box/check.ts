// Na co program u kaslíku upozorní: podhled na něj nenavazuje, dno je výš než spodek trámu.
import type { Model } from '../model/types.ts';
import type { BoxSolved } from './solve.ts';

export interface BoxIssue {
  readonly kind: 'alone' | 'high' | 'above';
  readonly message: string;
}

const mm = (v: number) => `${Math.round(v)} mm`;

export function boxIssues(_m: Model, s: BoxSolved): BoxIssue[] {
  const out: BoxIssue[] = [];
  const sides = s.spans.flatMap((p) => [p.left, p.right]);
  if (!sides.some((e) => e.surface))
    out.push({ kind: 'alone', message: 'Na kaslík z žádné strany nenavazuje podhled' });
  const { z0 } = s.hull;
  if (z0 !== null && s.bottom + s.thickness > z0 + 0.5)
    out.push({
      kind: 'high',
      message: `Dno kaslíku je výš než spodek trámu: trám ho prorazí o ${mm(s.bottom + s.thickness - z0)}`,
    });
  const flat = sides.filter((e) => e.join === 'flat');
  if (flat.length && flat.every((e) => !e.face))
    out.push({ kind: 'above', message: 'Trám nevyčnívá pod podhled, kaslík nic neobkládá' });
  return out;
}

export const boxNotes = (m: Model, s: BoxSolved): string[] => boxIssues(m, s).map((i) => i.message);
