// Míry posledního úkonu na desce (docs/maketa-menu-nabytku.md 3.5 a 3.6, etapa 3): další čalounění, háčky, výřez nebo
// podpěra je převezmou. Jen stav rozhraní, neukládá se.
import type { AccessoryJob, BoardJob, CutoutJob, FittingJob, Id, SoftJob, SupportJob } from '@bim-light/core';
import type { Session } from './session.ts';

interface Drafts {
  /** Pěna, odsazení od hran a potah nového čalounění. */
  readonly soft: { readonly thickness: number; readonly inset: number; readonly fabric?: Id };
  readonly hook: { readonly count: number; readonly spacing: number };
  readonly hangerRail: { readonly length: number };
  readonly mirror: { readonly width: number; readonly height: number };
  readonly shelf: { readonly depth: number };
  readonly support: Omit<SupportJob, 'kind'>;
  readonly cutout: Omit<CutoutJob, 'kind'>;
  /** LED pásek po celé desce, jinak jen v přihrádce. */
  readonly led: { readonly whole: boolean };
}
export type DraftKey = keyof Drafts;

const FIRST: Drafts = {
  soft: { thickness: 40, inset: 0 },
  hook: { count: 3, spacing: 150 },
  hangerRail: { length: 600 },
  mirror: { width: 400, height: 1000 },
  shelf: { depth: 250 },
  support: { depth: 250, height: 250 },
  cutout: { shape: 'rect', width: 100, depth: 60, radius: 10 },
  led: { whole: false },
};
const drafts = new WeakMap<Session, Drafts>();

export const jobDraft = <K extends DraftKey>(s: Session, k: K): Drafts[K] => (drafts.get(s) ?? FIRST)[k];
export function setJobDraft<K extends DraftKey>(s: Session, k: K, p: Partial<Drafts[K]>) {
  const all = drafts.get(s) ?? FIRST;
  drafts.set(s, { ...all, [k]: { ...all[k], ...p } });
  s.changed();
}

export function softJob(s: Session, template: string): SoftJob {
  const { thickness, inset: i, fabric } = jobDraft(s, 'soft');
  return {
    ...{ kind: 'soft', template, thickness },
    ...(i > 0 && { inset: { left: i, right: i, top: i, bottom: i } }),
    ...(fabric && { materials: { fabric } }),
  };
}
export const rowJob = (s: Session, fitting: 'hook' | 'hangerRail'): FittingJob => ({
  ...{ kind: 'fitting', fitting },
  ...jobDraft(s, fitting),
});
export const ledJob = (s: Session): FittingJob => ({
  ...{ kind: 'fitting', fitting: 'led' },
  ...jobDraft(s, 'led'),
});
export const accessoryJob = (s: Session, accessory: 'mirror' | 'shelf'): AccessoryJob => ({
  ...{ kind: 'accessory', accessory },
  ...jobDraft(s, accessory),
});
export const supportJob = (s: Session): SupportJob => ({ kind: 'support', ...jobDraft(s, 'support') });
export const cutoutJob = (s: Session): CutoutJob => ({ kind: 'cutout', ...jobDraft(s, 'cutout') });

/** Které míry se u úkonu nastavují; null = žádné (konzole, trny). */
export function draftKeyOf(j: BoardJob): DraftKey | null {
  if (j.kind === 'graphic') return null;
  if (j.kind === 'accessory') return j.accessory;
  if (j.kind !== 'fitting') return j.kind;
  return j.fitting === 'hook' || j.fitting === 'hangerRail' || j.fitting === 'led' ? j.fitting : null;
}

/** Týž úkon s dnešními mírami. */
export function refreshed(s: Session, j: BoardJob): BoardJob {
  if (j.kind === 'soft') return softJob(s, j.template);
  const k = draftKeyOf(j);
  return k ? ({ ...j, ...jobDraft(s, k) } as BoardJob) : j;
}
