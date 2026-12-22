// Deska v náhledu vlastní šablony (základ 19, uživatel 2026-12-22): výpočet dá jádro (previewCounter), tady je jen volba
// okna, které osazení ukázat. Nic z toho se do šablony neukládá.
import {
  customItemTemplate,
  fullParams,
  previewCounter,
  solidKernelVersion,
  type CustomTemplate,
  type ItemParams,
  type PreviewCounter,
  type SeatingKind,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { templateUi, trialOf } from '../../session/template-editor.ts';

/** Osazení, která předmět v projektu opravdu použije (jen s uložením na plochu). */
export const seatingKinds = (t: CustomTemplate): readonly SeatingKind[] =>
  t.mounts?.includes('faceTop') ? (t.seating?.kinds ?? []) : [];

/** Osazení, které náhled v editoru ukazuje; null = bez desky. */
export function counterKind(t: CustomTemplate): SeatingKind | null {
  const kinds = seatingKinds(t);
  const now = templateUi(t.id).counter;
  if (now === 'none') return null;
  return now && kinds.includes(now) ? now : (kinds[0] ?? null);
}

interface Known {
  readonly key: string;
  readonly profiles: unknown;
  readonly counter: PreviewCounter | null;
}
/** Poslední výpočet desky šablony (kreslí se ve čtyřech pohledech najednou). */
const known = new WeakMap<CustomTemplate, Known>();

function counterFor(s: Session, t: CustomTemplate, kind: SeatingKind | null, params: ItemParams) {
  if (!kind || !t.parts.length) return null;
  const { profiles } = s.model;
  const key = `${kind} ${solidKernelVersion()} ${JSON.stringify(params)}`;
  const old = known.get(t);
  if (old?.key === key && old.profiles === profiles) return old.counter;
  const tpl = customItemTemplate(t, profiles);
  const counter = previewCounter(tpl, { seating: { kind } }, fullParams(tpl, params));
  known.set(t, { key, profiles, counter });
  return counter;
}

/** Deska v editoru: zvolené osazení a zkoušené míry. */
export const editorCounter = (s: Session, t: CustomTemplate) => counterFor(s, t, counterKind(t), trialOf(t));

/** Deska na dlaždici knihovny: výchozí osazení a výchozí míry. */
export const tileCounter = (s: Session, t: CustomTemplate) =>
  counterFor(s, t, seatingKinds(t)[0] ?? null, {});
