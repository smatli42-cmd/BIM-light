// Čísla volných předmětů (N07) po přenosu obsahu mezi instancemi skupiny: přenos kusy cíle nahradí kopiemi,
// číslo ale patří kusu na výkrese – kopie ho převezme i s příznakem ručního zápisu (STAV-interier „Čísla za
// sebou“ 3). Skříně to nepotřebují, označení mají podle stejných skříní (furniture/type-marks.ts).
import { nextFurnitureMark, withMarks } from '../furniture/marks.ts';
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

/** `map` = starý kus cíle → jeho nástupce; `fresh` = všechny kusy cíle po přenosu, `was` = model před ním. */
export function keepItemMarks(m: Model, was: Model, map: ReadonlyMap<Id, Id>, fresh: readonly Id[]): Model {
  const [auto, manual] = [new Map<Id, string>(), new Map<Id, string>()];
  for (const [from, to] of map) {
    const old = was.items[from];
    if (old?.mark && m.items[to]) (old.manualMark ? manual : auto).set(to, old.mark);
  }
  if (!auto.size && !manual.size) return m;
  const kept = new Set([...auto.values(), ...manual.values()].map((x) => x.toLowerCase()));
  let out = withMarks(withMarks(m, auto), manual, true);
  // Kus, který v instanci přibyl, mohl dostat číslo, které teď převzal nástupce – vezme si další volné.
  for (const id of fresh) {
    const mark = out.items[id]?.mark;
    if (!mark || auto.has(id) || manual.has(id) || !kept.has(mark.toLowerCase())) continue;
    out = withMarks(out, new Map([[id, nextFurnitureMark(out, 'item')]]));
  }
  return out;
}
