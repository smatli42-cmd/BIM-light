// Číslo kusu v upozornění příkazu: sestava se po příkazu přečísluje (A02.3 → A03.3), upozornění ale vzniká dřív. Příkaz
// proto napíše zástupku a editor ji na konci nahradí číslem, které kus opravdu má.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { furnitureMarkOf } from './marks.ts';

export const markRef = (id: Id): string => `{{kus:${id}}}`;

export const withNoteMarks = (m: Model, notes: readonly string[]): string[] =>
  notes.map((n) => n.replace(/\{\{kus:([^}]+)\}\}/g, (_, id: Id) => furnitureMarkOf(m, id) ?? ''));
