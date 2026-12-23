// Vybraná část základového pasu: řádek s podrobnostmi, který vybere klik v seznamu i na část v náhledu.
import type { FootingType } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { panelStore } from '../../field-picture/panel-memory.ts';
import { partOfKey } from '../../footing-picture/index.ts';
import { tokens } from '../shell/keys.ts';

/** Otevřená sekce a pohled okna. */
export const FOOTING_MEMORY = panelStore('editor-typu-zaklady', { open: ['parts'], tab: 're' });

interface Picked {
  readonly typeId: string;
  /** null = žádný řádek není rozbalený. */
  readonly part: number | null;
}
const picked = new WeakMap<Session, Picked>();

export function pickPart(s: Session, typeId: string, part: number | null): void {
  picked.set(s, { typeId, part });
  s.changed();
}

/** Vybraná část; po otevření typu ta, která stojí na zemi (maketa E1). */
export function pickedPart(s: Session, t: FootingType): number | null {
  const p = picked.get(s);
  const last = t.parts.length - 1;
  if (p?.typeId !== t.id) return last;
  return p.part === null ? null : Math.min(p.part, last);
}

/** Klik na část nebo její kótu v náhledu vybere řádek. */
export function pickByKeys(s: Session, t: FootingType | undefined, d: string): void {
  if (!t) return;
  const part = tokens(d)
    .map(partOfKey)
    .find((i) => i !== null && i < t.parts.length);
  if (part !== undefined) pickPart(s, t.id, part);
}
