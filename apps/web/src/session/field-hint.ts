// Nápověda pole panelu vlastností ve stavovém řádku (maketa panelu trámů, pravidlo 12): při najetí na pole nebo
// s kurzorem v něm řekne jednou větou, co pole dělá. Hlásí se jako „kurzor“ – překreslí se jen stavový řádek.
import type { Session } from './session.ts';

export type FieldHint = readonly [title: string, text: string];

const hints = new WeakMap<Session, FieldHint>();

export const fieldHint = (s: Session): FieldHint | null => hints.get(s) ?? null;

export function setFieldHint(s: Session, h: FieldHint | null) {
  if (fieldHint(s) === h) return;
  if (h) hints.set(s, h);
  else hints.delete(s);
  s.changed('cursor');
}
