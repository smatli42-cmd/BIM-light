// Složit zpět na vikýř: seznam odchylek před potvrzením (dotaz dormer.composePlan, první volání dormer.compose). Počítá
// i navázané přepočty, aby v seznamu bylo i to, co by se složením ztratilo. Model nemění.
import { planCompose, type PartDeviation } from '../../dormer/deviations.ts';
import type { Diff } from '../../dormer/compare.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { followAll } from '../follow.ts';
import { scheduleChanges, type ComposeChange } from './compose-changes.ts';

/** Výřez zdi pod čelem, který v modelu není, program sám neudělá. */
export const KNEE_NOTE = 'Zeď pod čelem zůstane, jak je; výřez podle čela doplní Vrátit generátoru';

export interface ComposeDiff {
  readonly name: string;
  readonly now: number | string;
  readonly after: number | string;
  readonly diff: number | null;
  readonly unit: string;
}

export interface ComposePart {
  readonly part: PartDeviation['part'];
  readonly title: string;
  readonly diffs: readonly ComposeDiff[];
  readonly note: string | null;
}

export interface ComposePlan {
  /** ready = složí se beze změny, confirm = čeká na potvrzení odchylek, blocked = nejde a proč (problem). */
  readonly state: 'ready' | 'confirm' | 'blocked';
  readonly problem: string | null;
  readonly aligned: readonly ComposePart[];
  readonly manual: readonly ComposePart[];
  readonly lost: readonly string[];
  /** Výměry ve výkazech, které se změní. */
  readonly changes: readonly ComposeChange[];
  /** Co dalšího je dobré vědět předem. */
  readonly notes: readonly string[];
}

/** Co se hlídá, že se složením neztratí: sbírka modelu a název pro uživatele. */
const KEPT: readonly (readonly [keyof Model, string])[] = [
  ['elements', 'stěna, střecha nebo jiný prvek'],
  ['openings', 'okno, dveře nebo otvor'],
  ['slabOpenings', 'otvor ve střeše nebo desce'],
  ['ceilings', 'podhled'],
  ['beamBoxes', 'kaslík na trám'],
  ['rooms', 'místnost'],
  ['dimensions', 'kóta'],
  ['sectionDims', 'kóta v řezu'],
  ['levelDims', 'výšková kóta'],
  ['wallTags', 'značka stěny'],
  ['compositionTags', 'popis skladby'],
  ['drafts', 'čára 2D kresby'],
  ['symbols', 'značka 2D'],
  ['relations', 'napojení stěn'],
];

/** Názvy toho, co v novém modelu chybí, s počtem. */
function lostIn(before: Model, after: Model): string[] {
  return KEPT.flatMap(([key, name]) => {
    const now = after[key] as Readonly<Record<Id, unknown>>;
    const n = Object.keys(before[key] as object).filter((id) => !(id in now)).length;
    return n ? [`${name}: ${n}`] : [];
  });
}

const rounded = (v: number | string) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v);
const diffOf = (d: Diff): ComposeDiff => ({
  ...{ name: d.name, now: rounded(d.has), after: rounded(d.due), unit: d.unit },
  diff: d.diff === null ? null : Math.round(d.diff * 10) / 10,
});
const partOf = (p: PartDeviation): ComposePart => ({
  ...{ part: p.part, title: p.title, diffs: p.diffs.map(diffOf), note: p.note ?? null },
});

export function composePlan(model: Model, elementId: Id): ComposePlan {
  let n = 0;
  const newId = () => `plan-${n++}`;
  const r = planCompose(model, elementId, newId);
  if (typeof r === 'string')
    return { state: 'blocked', problem: r, aligned: [], manual: [], lost: [], changes: [], notes: [] };
  const after = followAll(model, r.composed.model, {
    newId,
    variant: r.composed.dormer.variant,
    unfiled: [],
  });
  const lost = lostIn(model, after);
  const changes = scheduleChanges(model, after);
  return {
    state: r.parts.length || lost.length || changes.length ? 'confirm' : 'ready',
    problem: null,
    aligned: r.parts.filter((p) => p.aligned).map(partOf),
    manual: r.parts.filter((p) => !p.aligned).map(partOf),
    lost,
    changes,
    notes: r.composed.kneeWhole ? [KNEE_NOTE] : [],
  };
}

const sayDiff = (d: ComposeDiff, to: string) =>
  `${d.name} ${d.now}${d.unit && ` ${d.unit}`}, ${to} ${d.after}${d.unit && ` ${d.unit}`}` +
  (d.diff === null ? '' : ` (rozdíl ${d.diff} ${d.unit})`);
const sayParts = (parts: readonly ComposePart[], to: string) =>
  parts
    .map(
      (p) =>
        `${p.title}: ${[...p.diffs.map((d) => sayDiff(d, to)), ...(p.note ? [p.note] : [])].join('; ')}.`,
    )
    .join(' ');

const sayChange = (c: ComposeChange) =>
  `${c.title}: ${c.name} ${c.now} → ${c.after}${c.unit && ` ${c.unit}`}`;

/** Seznam odchylek větami (odpověď prvního volání příkazu). */
export function planText(p: ComposePlan): string {
  return [
    'Díly se od vikýře liší, zatím se nic nezměnilo.',
    ...(p.aligned.length ? [`Srovná se podle vikýře: ${sayParts(p.aligned, 'po složení')}`] : []),
    ...(p.manual.length ? [`Zůstane ruční, jak je: ${sayParts(p.manual, 'podle vikýře')}`] : []),
    p.lost.length ? `Ztratí se: ${p.lost.join(', ')}.` : 'Žádný prvek se neztratí.',
    ...(p.changes.length ? [`Výměry ve výkazech se změní: ${p.changes.map(sayChange).join('; ')}.`] : []),
    ...p.notes.map((t) => `${t}.`),
    'Souhlasí-li uživatel, zavolej znovu s confirm: true.',
  ].join(' ');
}
