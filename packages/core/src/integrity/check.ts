// Kontrola celistvosti modelu (revize 41-1; vzor Revit Audit): čistá funkce, která projde celý model a vrátí
// seznam porušení – odkazy na neexistující podlaží, typ, hostitele, materiál nebo člena skupiny, vztahy
// mířící do prázdna, zdvojená id a díly generátorů, nečísla. Nic neopravuje a model nemění.
import { pushAll } from '../geometry/index.ts';
import type { Model } from '../model/types.ts';
import { checkAnnotations } from './check-annotations.ts';
import { checkElements } from './check-elements.ts';
import { checkGenerated } from './check-generated.ts';
import { checkHosted } from './check-hosted.ts';
import { allIds, checkIds, checkNumbers, withAllParts } from './check-structure.ts';
import { checkLeftovers } from './check-leftovers.ts';
import { checkTypes } from './check-types.ts';
import { checkViews } from './check-views.ts';
import { createReport, type Report } from './report.ts';
import type { IntegrityIssue } from './types.ts';

export interface IntegrityOptions {
  /** Jen chyby (bez varování o neškodných zbytcích). */
  readonly errorsOnly?: boolean;
}

/** Jedna skupina kontrol; chyba uvnitř (poškozený tvar) se zapíše jako porušení a kontrola pokračuje. */
function section(r: Report, name: string, run: () => void): void {
  try {
    run();
  } catch (e) {
    r.add(
      'malformed',
      { part: name, id: '', label: `Kontrola „${name}“` },
      '',
      `Kontrolu „${name}“ nešlo dokončit, data mají poškozený tvar (${e instanceof Error ? e.message : String(e)})`,
    );
  }
}

/** Všechna porušení celistvosti modelu; prázdný seznam = model je v pořádku. */
export function checkIntegrity(input: Model, options: IntegrityOptions = {}): IntegrityIssue[] {
  const parts = withAllParts(input);
  const r = createReport(parts.model);
  pushAll(r.issues, parts.issues);
  section(r, 'id', () => checkIds(r));
  section(r, 'prvky', () => checkElements(r));
  section(r, 'místnosti, schodiště, skupiny', () => checkHosted(r));
  section(r, 'typy', () => checkTypes(r));
  section(r, 'anotace', () => checkAnnotations(r));
  section(r, 'pohledy', () => checkViews(r, allIds(r.model)));
  section(r, 'zbytky', () => checkLeftovers(r, allIds(r.model)));
  section(r, 'generované prvky', () => checkGenerated(r));
  section(r, 'čísla', () => checkNumbers(r));
  return options.errorsOnly ? r.issues.filter((i) => i.severity === 'error') : r.issues;
}

/** Krátký souhrn pro hlášku: počet chyb a varování a prvních pár popisů. */
export function integritySummary(issues: readonly IntegrityIssue[], max = 5): string {
  if (!issues.length) return 'Model je v pořádku';
  const errors = issues.filter((i) => i.severity === 'error').length;
  const head = `Kontrola modelu: ${errors} chyb, ${issues.length - errors} varování`;
  const lines = issues.slice(0, max).map((i) => `• ${i.message}`);
  const rest = issues.length > max ? [`… a dalších ${issues.length - max}`] : [];
  return [head, ...lines, ...rest].join('\n');
}
