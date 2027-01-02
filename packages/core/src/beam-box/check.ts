// Na co program u kaslíku upozorní: podhled na něj nenavazuje, dno je výš než spodek trámu.
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { atBox } from './hull.ts';
import { protrusions } from './protrude.ts';
import { partNames } from './part-names.ts';
import type { BoxPartLength } from './parts.ts';
import { solvedBoxes, type BoxSolved } from './solve.ts';

export interface BoxIssue {
  readonly kind: 'alone' | 'high' | 'narrow' | 'above' | 'protrude';
  readonly message: string;
  /** Trámy, které podhledem nebo dnem procházejí. */
  readonly beamIds?: readonly Id[];
}

const mm = (v: number) => `${Math.round(v)} mm`;

/** O kolik trámy v části prorazí čela (mm). */
function pierced(s: BoxSolved, part: BoxPartLength): number {
  const over = part.spans.flatMap(([a, b]) =>
    s.spans.flatMap((p) => {
      const [s0, s1] = [Math.max(a, p.s0), Math.min(b, p.s1)];
      if (s1 - s0 < 1) return [];
      const beams = s.hull.parts.filter((q) => q.s0 < s1 - 1 && q.s1 > s0 + 1);
      return [
        ...(p.left.face ? beams.map((q) => p.left.x + s.thickness - q.x0) : []),
        ...(p.right.face ? beams.map((q) => q.x1 - p.right.x + s.thickness) : []),
      ];
    }),
  );
  return Math.max(0, ...over);
}

/** Ručně zadaná šířka, do které se trám s obložením nevejde. Jedna šířka po celé délce = jedna zpráva s největší mírou. */
function tooNarrow(m: Model, s: BoxSolved): BoxIssue[] {
  const names = partNames(m, s.parts);
  const all = s.parts.map((p, i) => ({ by: p.manual ? pierced(s, p) : 0, where: ` ${names[i]}` }));
  const one = s.parts.length < 2 || s.box.width !== undefined;
  const list = one ? [{ by: Math.max(0, ...all.map((p) => p.by)), where: '' }] : all;
  return list
    .filter((p) => p.by > 0.5)
    .map(({ by, where }) => ({
      kind: 'narrow',
      message: `Kaslík je${where} užší, než trám potřebuje: trám prorazí čelo o ${mm(by)}`,
    }));
}

export function boxIssues(m: Model, s: BoxSolved): BoxIssue[] {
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
  out.push(...tooNarrow(m, s));
  const flat = sides.filter((e) => e.join === 'flat');
  if (flat.length && flat.every((e) => !e.face))
    out.push({ kind: 'above', message: 'Trám nevyčnívá pod podhled, kaslík nic neobkládá' });
  const PLACE = { box: 'do kaslíku', ceiling: 'pod rovný podhled u kaslíku' } as const;
  for (const p of protrusions(m, s))
    out.push({
      ...{ kind: 'protrude', beamIds: [p.beamId] },
      message: `${p.label.charAt(0).toUpperCase()}${p.label.slice(1)} zasahuje ${PLACE[p.into]} o ${mm(p.by)}, program ji neřeže`,
    });
  return out;
}

export interface PlacedBoxIssue extends BoxIssue {
  readonly boxId: Id;
  readonly at: Vec2;
}

/** Upozornění u kaslíků hlavního modelu pro kontrolu modelu; místo = střed kaslíku. */
export const checkBoxes = (m: Model, storeyId?: Id): PlacedBoxIssue[] =>
  solvedBoxes(m)
    .filter(({ box }) => box.variant.kind === 'main' && (!storeyId || box.storeyId === storeyId))
    .flatMap((s) => {
      const { frame, s0, s1, x0, x1 } = s.hull;
      const at = atBox(frame, (s0 + s1) / 2, (x0 + x1) / 2);
      return boxIssues(m, s).map((i) => ({ ...i, boxId: s.box.id, at }));
    });

export const boxNotes = (m: Model, s: BoxSolved): string[] => boxIssues(m, s).map((i) => i.message);
