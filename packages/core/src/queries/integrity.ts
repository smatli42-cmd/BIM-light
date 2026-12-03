// Dotaz pro AI, testy a otevření souboru (revize 41-1): kontrola celistvosti modelu – odkazy na neexistující
// prvky, typy, podlaží a materiály, zdvojená id a díly, nečísla. Jen čte; nic neopravuje.
import { S } from '../commands/schema.ts';
import { checkIntegrity } from '../integrity/check.ts';
import type { IntegrityIssue } from '../integrity/types.ts';
import { defineQuery } from './types.ts';

export interface IntegrityResult {
  /** true = žádná chyba (varování o neškodných zbytcích nevadí). */
  readonly ok: boolean;
  readonly errors: number;
  readonly warnings: number;
  readonly issues: IntegrityIssue[];
}

export const modelIntegrity = defineQuery<{ errorsOnly?: boolean }, IntegrityResult>({
  name: 'model.integrity',
  label: 'Kontrola celistvosti modelu',
  description:
    'Projde celý model a vrátí porušení celistvosti (jako Audit v Revitu): odkaz na neexistující podlaží, typ, ' +
    'hostitele, materiál nebo člena skupiny (dangling-ref), odkaz na prvek jiného druhu (wrong-kind), stejné id ' +
    'dvakrát (duplicate-id, id-mismatch), zdvojený díl generátoru (duplicate-generated), stejné označení dvou ' +
    'oken (duplicate-tag), prvek ve dvou skupinách (duplicate-member), nečíslo (not-a-number), chybějící část ' +
    'modelu (missing-part), poškozený záznam (malformed) a neškodný zbytek po smazaném prvku v pohledu ' +
    '(stale-ref, jen varování). Každé porušení má část modelu (part), id záznamu, pole (field), cíl odkazu ' +
    '(target) a český popis (message). ok = bez chyb. Nic neopravuje. errorsOnly = bez varování.',
  group: 'Kontrola',
  params: S.object({ errorsOnly: { type: 'boolean', description: 'jen chyby, bez varování' } }, []),
  run(m, p) {
    const issues = checkIntegrity(m, p.errorsOnly === undefined ? {} : { errorsOnly: p.errorsOnly });
    const errors = issues.filter((i) => i.severity === 'error').length;
    return { ok: errors === 0, errors, warnings: issues.length - errors, issues };
  },
});
