// Nohy, nožky, kolečka a podnož pod dnem (menu nábytku E7): jeden popis pro skříň i sestavu. Sestava mění všechny kusy na
// podlaze jedním příkazem.
import {
  libraryInProject,
  libraryParts,
  partTemplateId,
  partTemplates,
  standingMembers,
  undersideOf,
  type Cabinet,
  type FurnitureAssembly,
  type Model,
  type Underside,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { TABLE_ONLY } from '../item-place/parts-list.ts';

/** Vzory knihovny za dlaždicemi makety. */
export const TURNED = 'turned-leg';
export const SLED = 'sled-base';

export interface Feet {
  readonly s: Session;
  /** Kus, ze kterého se čtou míry; chybí, když kusy sestavy stojí každý na něčem jiném. */
  readonly c: Cabinet | undefined;
  /** Některé kusy sestavy stojí na nohách, ale ne všechny na stejných. */
  readonly mixed: boolean;
  /** Stojí na tomhle druhu (a tvaru) všechny kusy? */
  readonly is: (test: (u: Underside | null) => boolean) => boolean;
  readonly set: (p: Record<string, unknown>) => boolean;
}

export const cabinetFeet = (s: Session, c: Cabinet): Feet => ({
  ...{ s, c, mixed: false },
  is: (test) => test(undersideOf(c)),
  set: (p) => s.run('cabinet.setUnderside', { cabinetId: c.id, ...p }).ok,
});

export function assemblyFeet(s: Session, a: FurnitureAssembly): Feet {
  const list = standingMembers(s.model, a);
  const kinds = list.map((c) => undersideOf(c)).map((u) => (u ? `${u.kind} ${u.typeId ?? ''}` : ''));
  const mixed = new Set(kinds).size > 1;
  return {
    ...{ s, c: mixed ? undefined : list[0], mixed },
    is: (test) => list.length > 0 && list.every((c) => test(undersideOf(c))),
    set: (p) => s.run('assembly.setUnderside', { id: a.id, ...p }).ok,
  };
}

/** Šablona nohy nebo podnože; null = hotová nožka nebo kolečko. */
export const feetTemplate = (m: Model, u: Underside | null) =>
  u && partTemplateId(m, u.typeId, u.kind === 'base' ? 'tableBase' : 'leg');

/** Klíč vzoru i jeho kopie v projektu. */
export const sameTemplate = (m: Model, id: string | null, key: string) =>
  !!id && (id === key || id === libraryInProject(m, key));

export const onPlain = (f: Feet, kind: 'caster' | 'foot') =>
  f.is((u) => u?.kind === kind && !feetTemplate(f.s.model, u));
export const onShape = (f: Feet, template: string) =>
  f.is((u) => sameTemplate(f.s.model, feetTemplate(f.s.model, u) ?? null, template));

/** Kolečka nebo hotové nožky; druhé kliknutí je odebere. */
export const togglePlain = (f: Feet, kind: 'caster' | 'foot') =>
  f.set(onPlain(f, kind) ? { kind: 'none' } : { kind, ...(kind === 'foot' && { part: null }) });
export const toggleShape = (f: Feet, kind: 'foot' | 'base', template: string) =>
  f.set(onShape(f, template) ? { kind: 'none' } : { kind, part: { template } });

export interface FeetPart {
  readonly id: string;
  readonly name: string;
  readonly kind: 'foot' | 'base';
  readonly own: boolean;
}

/** Další nohy a podnože: díly projektu a vzory, které nemají dlaždici makety. */
export function moreFeet(m: Model): readonly FeetPart[] {
  const hidden = new Set([TURNED, SLED, ...TABLE_ONLY].flatMap((k) => [k, libraryInProject(m, k)]));
  const of = (kind: FeetPart['kind'], mount: 'leg' | 'tableBase') => [
    ...partTemplates(m, mount).map((t) => ({ ...t, kind, own: true })),
    ...libraryParts(m, mount).map((t) => ({ ...t, kind, own: false })),
  ];
  return [...of('foot', 'leg'), ...of('base', 'tableBase')].filter((t) => !hidden.has(t.id));
}
