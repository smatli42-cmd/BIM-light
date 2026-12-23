// Kontrola modelu v info boxu (plán stěn Z10): nástroj Výběr bez výběru → „Zkontrolovat podlaží“ ukáže
// varování podlaží (překryv, nenapojený konec, krátká stěna); klik na varování vybere dotčené stěny. Stejný
// dotaz model.check má AI. „Zkontrolovat celý model“ je kontrola celistvosti (revize 41-1, 02-1; dotaz
// model.integrity): odkazy na neexistující prvky, typy, podlaží, zdvojená id a označení. Nic nemění.
import type { CheckIssue, Id, IntegrityIssue } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { selectIds } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import { Section } from './Section.tsx';

export const ICON: Readonly<Record<CheckIssue['kind'], string>> = {
  overlap: '⧉',
  unconnected: '⊸',
  short: '↔',
  parapet: '▔',
  fallGuard: '⚠',
  drainCount: '◎',
  drainEdge: '◎',
  drainArea: '◎',
  slope: '↘',
  valley: '↘',
  scupper: '⤳',
  levelShort: '⇅',
  dimText: '✎',
  roofWindowGap: '◫',
  furnitureWall: '▣',
  furnitureClash: '▣',
  partClash: '▣',
  seatingClash: '▣',
  footingMissing: '⚠',
  footingShallow: '⚠',
  footingOffset: '⚠',
};

export interface IntegrityResult {
  errors: number;
  warnings: number;
  issues: IntegrityIssue[];
}

function IntegrityList({ s }: { s: Session }) {
  const [res, setRes] = useState<IntegrityResult | null>(null);
  const run = () => {
    const r = s.editor.query('model.integrity', {});
    setRes(r.ok ? (r.data as IntegrityResult) : { errors: 0, warnings: 0, issues: [] });
  };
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
  const [issues, setIssues] = useState<CheckIssue[] | null>(null);
  const run = () => {
    const r = s.editor.query('model.check', { storeyId: s.storeyId });
    setIssues(r.ok ? (r.data as CheckIssue[]) : []);
  };
  const pick = (ids: readonly Id[]) => {
    selectIds(
      s,
      ids.filter(
        (id) => s.model.elements[id] ?? s.model.items[id] ?? s.model.cabinets[id] ?? s.model.slabOpenings[id],
      ),
    );
    s.changed();
  };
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
      {issues && issues.length > 0 && (
        <ul class="check-list">
          {issues.map((i, k) => (
            <li key={k}>
              <button data-testid="check-issue" onClick={() => pick(i.wallIds)}>
                <span aria-hidden="true">{ICON[i.kind]}</span> {i.message}
              </button>
              {i.draftIds?.length ? (
                <button
                  data-testid="check-dim-restore"
                  title="Vrátí kótě skutečnou hodnotu místo přepsaného textu (standard 2.21)"
                  onClick={() => (
                    i.draftIds?.forEach((id) => s.run('draft.setDimText', { id, text: null })),
                    run()
                  )}
                >
                  Vrátit skutečnou hodnotu
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <IntegrityList s={s} />
    </Section>
  );
}
