// Proč se rozpracovaný otvor, okno nebo dveře nevejdou – řádek trackeru u kurzoru (zkušební stavby 1: hláška má říct,
// co překáží a o kolik).
import type { Session } from '../../session/session.ts';
import type { TrackerField } from '../types.ts';

export function refusedField(s: Session, command: string, params: unknown): TrackerField {
  const why = s.editor.refusal(command, params);
  const value = why ? `nevejde se: ${why.charAt(0).toLowerCase()}${why.slice(1)}` : 'nevejde se';
  return { label: '', value, active: false };
}
