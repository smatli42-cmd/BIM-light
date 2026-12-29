// Společné části příkazů pracovní desky (E4e): vyhledání, kontrola skříněk a hodnot, označení PD1, PD2…
import { assemblyOfMember } from '../../furniture-assembly/members.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { worktopJointRange } from '../../worktop/geometry.ts';
import {
  OVERHANG_MAX,
  WORKTOP_THICKNESS_MAX,
  WORKTOP_THICKNESS_MIN,
  type Worktop,
  type WorktopOverhang,
} from '../../worktop/types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

export const GROUP = 'Nábytek';

export const worktopOf = (m: Model, id: Id): Worktop =>
  m.worktops?.[id] ?? fail('not-found', `Pracovní deska ${id} neexistuje`);

export const putWorktop = (m: Model, w: Worktop): Model => ({ ...m, worktops: { ...m.worktops, [w.id]: w } });

const side = (what: string) => S.number(`přesah ${what} (mm)`, { minimum: 0, maximum: OVERHANG_MAX });

export const FIELDS: Record<string, JsonSchema> = {
  cabinetIds: {
    type: 'array',
    items: S.id,
    minItems: 1,
    description: 'skříňky pod deskou (první určuje osu spojů)',
  },
  thickness: S.number('tloušťka desky (mm), výchozí 38', {
    minimum: WORKTOP_THICKNESS_MIN,
    maximum: WORKTOP_THICKNESS_MAX,
  }),
  overhang: S.object(
    {
      front: side('vpředu přes čela, výchozí 20'),
      back: side('vzadu, výchozí 0'),
      left: side('na volném levém konci, výchozí 0'),
      right: side('na volném pravém konci, výchozí 0'),
    },
    [],
  ),
  joints: {
    type: 'array',
    items: S.number('spoj: vzdálenost od levého konce desky po ose první skříňky (mm)', { minimum: 0 }),
    description: 'spoje (spáry) mezi kusy desky; [] = jeden kus',
  },
  materialId: { oneOf: [S.id, { type: 'null' }], description: 'materiál desky (material.list); null = bez' },
  name: { type: 'string', description: 'název desky' },
  mark: { type: 'string', description: 'označení do výpisu (PD1)' },
};

/**
 * Deska patří nejvýš jedné nábytkové sestavě (navrh-skupina-sestava 3.6, Rozhodl Code 5 a 9): skříňky ze dvou
 * sestav nebo sestava a volné skříně se odmítnou – sloučení a přidání kusu je v editoru nábytku.
 */
function oneAssembly(m: Model, ids: readonly Id[]) {
  const owners = new Set(ids.map((id) => assemblyOfMember(m, id)));
  if (owners.size < 2) return;
  const marks = [...owners].map((a) => a?.mark ?? 'volné skříně').join(', ');
  fail(
    'invalid',
    `Pracovní deska patří jedné nábytkové sestavě – skříňky leží v ${marks}. Spoj je v editoru nábytku ` +
      '(Sloučit s jinou sestavou / Přidat skříň do sestavy, příkazy assembly.create / assembly.addMember).',
  );
}

/** Skříňky desky: existují, jsou na jednom podlaží a nemají jinou desku. */
export function checkedCabinets(m: Model, ids: readonly Id[], own?: Id): { ids: Id[]; storeyId: Id } {
  const list = [...new Set(ids)];
  if (!list.length) fail('invalid-params', 'cabinetIds: deska potřebuje aspoň jednu skříňku');
  const cabs = list.map((id) => m.cabinets?.[id] ?? fail('not-found', `Skříň ${id} neexistuje`));
  const storeyId = cabs[0]?.storeyId as Id;
  if (cabs.some((c) => c.storeyId !== storeyId))
    fail('invalid-params', 'cabinetIds: skříňky pod jednou deskou musí být na stejném podlaží');
  oneAssembly(m, list);
  for (const w of Object.values(m.worktops ?? {})) {
    if (w.id === own) continue;
    const c = cabs.find((x) => w.cabinetIds.includes(x.id));
    if (c) fail('invalid', `Skříň ${c.mark || c.id} už má pracovní desku ${w.mark}`);
  }
  return { ids: list, storeyId };
}

export function overhangOf(base: WorktopOverhang, p: Partial<WorktopOverhang> | undefined): WorktopOverhang {
  const o = { ...base, ...p };
  for (const [k, v] of Object.entries(o))
    if (!(v >= 0 && v <= OVERHANG_MAX)) fail('invalid-params', `overhang.${k}: přesah 0–${OVERHANG_MAX} mm`);
  return o;
}

export function checkedThickness(t: number): number {
  if (!(t >= WORKTOP_THICKNESS_MIN && t <= WORKTOP_THICKNESS_MAX))
    fail('invalid-params', `thickness: tloušťka desky ${WORKTOP_THICKNESS_MIN}–${WORKTOP_THICKNESS_MAX} mm`);
  return t;
}

export function checkedJoints(js: readonly number[]): number[] {
  if (js.some((j) => !(j > 0)))
    fail('invalid-params', 'joints: spoj musí být kladná vzdálenost od levého konce');
  return [...new Set(js.map((j) => Math.round(j)))].sort((a, b) => a - b);
}

/** Spoj za koncem desky ji nedělí (STAV-nabytek E4e 5): neodmítne se, ale řekne se to. */
export function jointNotes(m: Model, w: Worktop): readonly string[] {
  const at = w.joints.length ? worktopJointRange(m, w) : null;
  if (!at) return [];
  const len = Math.round(at.hi - at.lo);
  return w.joints
    .filter((j) => j >= len)
    .map((j) => `Spoj ${j} mm leží za koncem desky (dlouhá je ${len} mm), desku nerozdělí`);
}

export function nextWorktopMark(m: Model): string {
  const used = new Set(Object.values(m.worktops ?? {}).map((w) => w.mark));
  let n = 1;
  while (used.has(`PD${n}`)) n++;
  return `PD${n}`;
}
