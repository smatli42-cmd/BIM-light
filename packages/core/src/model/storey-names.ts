// Automatické číslování podlaží (správa podlaží, Rozhodl Code 2026-12-01, vzor Archicad Nastavení podlaží):
// nadzemní podlaží 1.NP, 2.NP… odspodu, podzemní 1.PP, 2.PP… od ±0,000 dolů. Podzemní = střed podlaží
// (úroveň + polovina výšky) leží pod ±0,000. Přečíslují se jen podlaží s automatickým názvem („3.NP“);
// ručně pojmenované („Podkroví“) si název nechá. S podlažím se přejmenují i jeho okna pojmenovaná po něm
// („1.NP – …“), pracovní i uložená (Revit: přejmenovat odpovídající pohledy); ostatní názvy zůstanou.
import type { Id } from '../ids/index.ts';
import { storeysOf } from './storeys.ts';
import type { Model, Storey } from './types.ts';

const AUTO = /^\s*\d+\s*\.\s*(NP|PP)\s*$/i;

/** Název podlaží je automatický (číslo + NP / PP) – po vložení nebo smazání se přečísluje. */
export const isAutoStoreyName = (name: string): boolean => AUTO.test(name);

/** Podzemní podlaží: střed výšky pod ±0,000. */
export const isUnderground = (s: Storey): boolean => s.elevation + s.height / 2 < 0;

/** Číslo podlaží v budově: nadzemní 1, 2, 3…, podzemní −1, −2… (od ±0,000). */
export function storeyNumbers(stack: readonly Storey[]): Map<Id, number> {
  const out = new Map<Id, number>();
  const under = stack.filter(isUnderground);
  under.forEach((s, i) => out.set(s.id, -(under.length - i)));
  stack.filter((s) => !isUnderground(s)).forEach((s, i) => out.set(s.id, i + 1));
  return out;
}

/** Automatický název podle čísla: 1 → „1.NP“, −1 → „1.PP“. */
export const autoStoreyName = (n: number): string => (n < 0 ? `${-n}.PP` : `${n}.NP`);

/** Přejmenuje podlaží a jeho okna pojmenovaná po něm: „1.NP – Projekt“ → „2.NP – Projekt“. */
export function renameStorey(m: Model, storeyId: Id, name: string): Model {
  const s = m.storeys[storeyId];
  if (!s || s.name === name) return m;
  const views = { ...m.views };
  for (const v of Object.values(m.views)) {
    if (v.storeyId !== storeyId) continue;
    // Pohled na strop má podlaží až za slovem („Podhledy 1.NP“).
    const head = v.kind === 'ceiling' ? 'Podhledy ' : '';
    const own = `${head}${s.name}`;
    if (head ? v.name === own || v.name.startsWith(`${own} (`) : v.name.startsWith(`${own} – `))
      views[v.id] = { ...v, name: head + name + v.name.slice(own.length) };
  }
  return { ...m, storeys: { ...m.storeys, [storeyId]: { ...s, name } }, views };
}

/** Přečísluje podlaží budovy s automatickým názvem (po vložení, smazání nebo změně úrovně). */
export function renumberStoreys(m: Model, buildingId: Id): Model {
  const stack = storeysOf(m, buildingId);
  const numbers = storeyNumbers(stack);
  let out = m;
  for (const s of stack) {
    const n = numbers.get(s.id);
    if (n !== undefined && isAutoStoreyName(s.name)) out = renameStorey(out, s.id, autoStoreyName(n));
  }
  return out;
}
