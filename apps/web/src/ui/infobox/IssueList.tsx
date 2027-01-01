// Seznam varování kontroly podlaží (dotaz model.check): klik vybere dotčené prvky, pod varováním je oprava jedním
// příkazem, když existuje. Společný pro info box pohledu i sekci Kontrola.
import type { CheckFix, CheckIssue } from '@bim-light/core';
import { hoverIssue, liveIssues, pickIssue } from '../../session/check-issues.ts';
import type { Session } from '../../session/session.ts';

const ICON: Readonly<Record<CheckIssue['kind'], string>> = {
  overlap: '⧉',
  unconnected: '⊸',
  detached: '⇹',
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
  terrainRt: '⛰',
  roofWindowGap: '◫',
  roofWindowPlane: '◫',
  dormerPlace: '⌂',
  collarInHole: '⌂',
  roomBroken: '⚠',
  plateOutsideCore: '⌂',
  plateHeights: '⌂',
  openingInRing: '▔',
  furnitureWall: '▣',
  furnitureClash: '▣',
  partClash: '▣',
  seatingClash: '▣',
  panelClash: '▣',
  beamBox: '▭',
  fixtureWall: '▣',
  fixtureDoor: '◩',
  fixtureClash: '▣',
  fixtureAxis: '↔',
  fixtureFront: '↕',
  footingMissing: '⚠',
  footingShallow: '⚠',
  footingOffset: '⚠',
  footingBuried: '⚠',
  footingFlat: '⚠',
  footingOpening: '⚠',
  footingStep: '⚠',
};

function Fix({ s, fix, rerun }: { s: Session; fix: CheckFix; rerun: () => void }) {
  return (
    <button data-testid="check-fix" onClick={() => (s.run(fix.command, fix.params), rerun())}>
      {fix.label}
    </button>
  );
}

const hostName = (s: Session, i: CheckIssue) =>
  s.model.elements[i.wallIds.at(-1) ?? '']?.category === 'beam' ? 'sloupek' : 'stěna';

export function IssueList(p: { s: Session; issues: readonly CheckIssue[]; rerun: () => void }) {
  const { s, rerun } = p;
  // V půdorysu základů jsou dotčené stěny vyznačené (render/footing-marks.ts).
  const live = !!liveIssues(s);
  return (
    <ul class="check-list" onPointerLeave={() => hoverIssue(s, null)}>
      {p.issues.map((i, k) => (
        <li key={k} onPointerEnter={() => hoverIssue(s, k)}>
          <button
            data-testid="check-issue"
            onClick={() => pickIssue(s, [...i.wallIds, ...(i.levelDimIds ?? [])])}
          >
            <span aria-hidden="true">{ICON[i.kind]}</span> {i.message}
            {live && i.kind === 'footingOffset' && ` Červeně je ${hostName(s, i)}.`}
          </button>
          {i.fix && <Fix s={s} fix={i.fix} rerun={rerun} />}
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
