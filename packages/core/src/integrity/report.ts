// Sběrač porušení celistvosti: společné kontroly odkazů („id musí být v této části modelu“) a skládání
// českých hlášek. Jednotlivé kontroly (`check-*.ts`) jen říkají, co má na co mířit.
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';
import { DISPLAY_PARTS, ELEMENT_NAMES, PART_NAMES, type DisplayPart, type RecordPart } from './names.ts';
import type { IntegrityIssue, IntegrityKind } from './types.ts';

/** Záznam, který kontrola právě prochází. */
export interface Owner {
  readonly part: string;
  readonly id: Id;
  /** Jméno do hlášky (1. pád), např. „Schodiště“. */
  readonly label: string;
}

type Category = 'wall' | 'slab' | 'roof' | 'beam';

export interface Report {
  readonly model: Model;
  readonly issues: IntegrityIssue[];
  add(kind: IntegrityKind, o: Owner, field: string, message: string, target?: IntegrityIssue['target']): void;
  /** Odkaz musí mířit do jedné z částí modelu; `null` / `undefined` = odkaz není vyplněn (v pořádku). */
  ref(o: Owner, field: string, parts: RecordPart | readonly RecordPart[], id: Id | null | undefined): void;
  /** Odkaz na prvek stavby dané kategorie (bez kategorie = jakýkoli prvek). */
  element(o: Owner, field: string, id: Id | null | undefined, category?: Category): void;
  /** Odkaz do nastavení zobrazení (vrstva, styl, filtr…). */
  display(o: Owner, field: string, part: DisplayPart, id: Id | null | undefined): void;
  /** Zbytkový odkaz (jen varování): id by mělo být kdekoli v modelu. */
  stale(o: Owner, field: string, id: Id, anyId: ReadonlySet<Id>): void;
}

const partOf = (m: Model, part: string): Record<Id, unknown> =>
  (m as unknown as Record<string, Record<Id, unknown>>)[part] ?? {};

export const who = (o: Owner): string => (o.id ? `${o.label} ${o.id}` : o.label);

export function createReport(model: Model): Report {
  const issues: IntegrityIssue[] = [];
  const add: Report['add'] = (kind, o, field, message, target = null) => {
    const severity = kind === 'stale-ref' ? 'warning' : 'error';
    issues.push({ kind, severity, part: o.part, id: o.id, field, target, message });
  };
  const missing = (o: Owner, field: string, part: string, name: string, id: Id) =>
    add('dangling-ref', o, field, `${who(o)}: ${name} ${id} neexistuje (pole ${field})`, { part, id });
  return {
    model,
    issues,
    add,
    ref(o, field, parts, id) {
      if (id === null || id === undefined) return;
      const list = typeof parts === 'string' ? [parts] : parts;
      if (list.some((p) => partOf(model, p)[id] !== undefined)) return;
      const first = list[0] as RecordPart;
      missing(o, field, first, list.map((p) => PART_NAMES[p][1]).join(' / '), id);
    },
    element(o, field, id, category) {
      if (id === null || id === undefined) return;
      const name = category ? (ELEMENT_NAMES[category]?.[1] ?? 'prvek') : 'prvek';
      const el = model.elements[id];
      if (!el) return missing(o, field, 'elements', name, id);
      if (category && el.category !== category)
        add('wrong-kind', o, field, `${who(o)}: ${id} není ${name} (pole ${field})`, {
          part: 'elements',
          id,
        });
    },
    display(o, field, part, id) {
      if (id === null || id === undefined) return;
      const rec = (model.display as unknown as Record<string, Record<Id, unknown>>)[part] ?? {};
      if (rec[id] === undefined) missing(o, field, `display.${part}`, DISPLAY_PARTS[part][1], id);
    },
    stale(o, field, id, anyId) {
      if (anyId.has(id)) return;
      add('stale-ref', o, field, `${who(o)}: zbytkový odkaz na smazaný prvek ${id} (pole ${field})`, {
        part: 'elements',
        id,
      });
    },
  };
}

/** Projde záznamy jedné části; chyba při kontrole záznamu = porušení „malformed“, ne pád kontroly. */
export function each<K extends RecordPart>(
  r: Report,
  part: K,
  check: (rec: Model[K][string], o: Owner) => void,
): void {
  for (const [key, rec] of Object.entries(partOf(r.model, part))) {
    const o: Owner = { part, id: key, label: labelOf(part, rec) };
    try {
      if (typeof rec !== 'object' || rec === null) throw new Error('není objekt');
      check(rec as Model[K][string], o);
    } catch {
      r.add('malformed', o, '', `${who(o)}: záznam má poškozený tvar`);
    }
  }
}

function labelOf(part: RecordPart, rec: unknown): string {
  if (part !== 'elements') return PART_NAMES[part][0];
  const category = (rec as { category?: string } | null)?.category ?? '';
  return ELEMENT_NAMES[category]?.[0] ?? PART_NAMES.elements[0];
}
