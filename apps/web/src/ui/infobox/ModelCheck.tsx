// Kontrola modelu v info boxu (plán stěn Z10): nástroj Výběr bez výběru → „Zkontrolovat podlaží“ ukáže
// varování podlaží (překryv, nenapojený konec, krátká stěna); klik na varování vybere dotčené stěny. Stejný
// dotaz model.check má AI. „Zkontrolovat celý model“ je kontrola celistvosti (revize 41-1, 02-1; dotaz
// model.integrity): odkazy na neexistující prvky, typy, podlaží, zdvojená id a označení. Nic nemění.
import type { CheckIssue, IntegrityIssue, Model } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { storeyIssues } from '../../session/check-issues.ts';
import { flag } from '../../flags.ts';
import { selectIds } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import { FixtureLimitFields } from '../fixtures/FixtureLimits.tsx';
import { IssueList } from './IssueList.tsx';
import { Section } from './Section.tsx';

export interface IntegrityResult {
  errors: number;
  warnings: number;
  issues: IntegrityIssue[];
}

/** Výsledek kontroly a model, pro který platí; po úpravě modelu je starý a program to řekne. */
function useCheck<T>(s: Session, compute: () => T) {
  const [res, set] = useState<{ readonly model: Model; readonly data: T } | null>(null);
  return {
    data: res?.data ?? null,
    old: !!res && res.model !== s.model,
    run: () => {
      const data = compute();
      set({ model: s.model, data });
    },
  };
}

const Old = () => (
  <p class="muted" data-testid="check-old">
    Model se od kontroly změnil, zkontroluj ho znovu.
  </p>
);

function IntegrityList({ s }: { s: Session }) {
  const check = useCheck(s, (): IntegrityResult => {
    const r = s.editor.query('model.integrity', {});
    return r.ok ? (r.data as IntegrityResult) : { errors: 0, warnings: 0, issues: [] };
  });
  const { data: res, run } = check;
  const pick = (i: IntegrityIssue) => {
    if (!s.model.elements[i.id]) return;
    selectIds(s, [i.id]);
    s.changed();
  };
  return (
    <>
      <button data-testid="integrity-run" onClick={run} title="Odkazy na neexistující prvky, typy a podlaží">
        Zkontrolovat celý model
      </button>
      {res && (
        <p class="muted" data-testid="integrity-count">
          {res.issues.length === 0
            ? 'Model je v pořádku.'
            : `Porušení: ${res.errors}, varování: ${res.warnings}`}
        </p>
      )}
      {check.old && <Old />}
      {res && res.issues.length > 0 && (
        <ul class="check-list">
          {res.issues.map((i, k) => (
            <li key={k}>
              <button data-testid="integrity-issue" onClick={() => pick(i)}>
                <span aria-hidden="true">{i.severity === 'error' ? '⚠' : '·'}</span> {i.message}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function ModelCheckSection({ s }: { s: Session }) {
  const { data: issues, old, run } = useCheck(s, (): CheckIssue[] => storeyIssues(s));
  return (
    <Section
      title="Kontrola"
      info="Překrývající se stěny, nenapojené konce u jiné stěny a velmi krátké stěny na podlaží; kontrola celého modelu hledá odkazy na neexistující prvky, typy a podlaží. Jen hlásí, nic nemění."
      testid="model-check"
    >
      <button data-testid="check-run" onClick={run}>
        Zkontrolovat podlaží
      </button>
      {issues && (
        <p class="muted" data-testid="check-count">
          {issues.length === 0 ? 'Bez varování.' : `Varování: ${issues.length}`}
        </p>
      )}
      {old && <Old />}
      {issues && issues.length > 0 && <IssueList s={s} issues={issues} rerun={run} />}
      {flag('zarizovaci-predmety') && <FixtureLimitFields s={s} />}
      <IntegrityList s={s} />
    </Section>
  );
}
