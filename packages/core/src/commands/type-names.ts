// Jedinečný název typu (bod 41 z 2026-12-24, nálezy 16-4 a 17-3): stejně jako u typů stěn se přejmenování
// na obsazený název odmítne; volný název kopie dá uniqueName.
import type { Id } from '../ids/index.ts';
import { fail } from './types.ts';

interface Named {
  readonly id: Id;
  readonly name: string;
}

/** Odmítne změnu názvu typu na název, který už má jiný typ; nezměněný název se nehlídá. */
export function assertFreeName(types: Readonly<Record<Id, Named>>, old: Named, next: Named): void {
  if (next.name === old.name) return;
  if (Object.values(types).some((t) => t.id !== next.id && t.name === next.name))
    fail('invalid', `Typ „${next.name}“ už v projektu je`);
}
