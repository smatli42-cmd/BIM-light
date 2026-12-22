// Skupina Kontrola v info boxu pohledu (revize rozhraní R5): řádky „Zkontrolovat podlaží“ (dotaz model.check)
// a „Zkontrolovat celý model“ (model.integrity); výsledky pod nimi, klik na varování vybere dotčené prvky.
// Souhrn skupiny řekne, co kontrola našla. Stejné dotazy a testid jako dosavadní sekce Kontrola.
import type { CheckIssue, Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { selectIds } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import { ICON, type IntegrityResult } from '../infobox/ModelCheck.tsx';
import { Group, Link } from './parts.tsx';

function summary(issues: CheckIssue[] | null, all: IntegrityResult | null): string {
  if (!issues && !all) return 'zatím nespuštěná';
  const parts: string[] = [];
  if (issues) parts.push(issues.length ? `podlaží: varování ${issues.length}` : 'podlaží v pořádku');
  if (all)
    parts.push(
      all.issues.length ? `model: porušení ${all.errors}, varování ${all.warnings}` : 'model v pořádku',
    );
  return parts.join(', ');
}

function pick(s: Session, ids: readonly Id[]) {
  selectIds(
    s,
    ids.filter((id) => s.model.elements[id] ?? s.model.slabOpenings[id]),
  );
  s.changed();
}

function Issues({ s, issues, rerun }: { s: Session; issues: CheckIssue[]; rerun: () => void }) {
  return (
    <ul class="check-list">
      {issues.map((i, k) => (
        <li key={k}>
          <button data-testid="check-issue" onClick={() => pick(s, i.wallIds)}>
            <span aria-hidden="true">{ICON[i.kind]}</span> {i.message}
          </button>
          {i.draftIds?.length ? (
            <button
              data-testid="check-dim-restore"
              title="Vrátí kótě skutečnou hodnotu místo přepsaného textu (standard 2.21)"
              onClick={() => (
                i.draftIds?.forEach((id) => s.run('draft.setDimText', { id, text: null })),
                rerun()
              )}
            >
              Vrátit skutečnou hodnotu
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function Integrity({ s, res }: { s: Session; res: IntegrityResult }) {
  if (!res.issues.length) return null;
  return (
    <ul class="check-list">
      {res.issues.map((i, k) => (
        <li key={k}>
          <button data-testid="integrity-issue" onClick={() => pick(s, [i.id])}>
            <span aria-hidden="true">{i.severity === 'error' ? '⚠' : '·'}</span> {i.message}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function CheckGroup({ s }: { s: Session }) {
  const [issues, setIssues] = useState<CheckIssue[] | null>(null);
  const [all, setAll] = useState<IntegrityResult | null>(null);
  const run = () => {
    const r = s.editor.query('model.check', { storeyId: s.storeyId });
    setIssues(r.ok ? (r.data as CheckIssue[]) : []);
  };
  const runAll = () => {
    const r = s.editor.query('model.integrity', {});
    setAll(r.ok ? (r.data as IntegrityResult) : { errors: 0, warnings: 0, issues: [] });
  };
  return (
    <Group s={s} k="kontr" icon="detail" title="Kontrola" sum={summary(issues, all)}>
      <Link
        icon="plan"
        testid="check-run"
        title="Překrývající se stěny, nenapojené konce a velmi krátké stěny na podlaží; jen hlásí, nic nemění"
        onClick={run}
      >
        Zkontrolovat podlaží
      </Link>
      {issues && (
        <p class="muted" data-testid="check-count">
          {issues.length === 0 ? 'Bez varování.' : `Varování: ${issues.length}`}
        </p>
      )}
      {issues && issues.length > 0 && <Issues s={s} issues={issues} rerun={run} />}
      <Link
        icon="cube"
        testid="integrity-run"
        title="Odkazy na neexistující prvky, typy a podlaží"
        onClick={runAll}
      >
        Zkontrolovat celý model
      </Link>
      {all && (
        <p class="muted" data-testid="integrity-count">
          {all.issues.length === 0
            ? 'Model je v pořádku.'
            : `Porušení: ${all.errors}, varování: ${all.warnings}`}
        </p>
      )}
      {all && <Integrity s={s} res={all} />}
    </Group>
  );
}
