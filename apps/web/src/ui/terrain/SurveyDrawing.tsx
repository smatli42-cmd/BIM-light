// Průvodce zaměřením, krok 2 pro výkres DXF (maketa DX1–DX3): obsah hladin, spojení bodu s výškou, nejasné body a hrany.
import { useState } from 'preact/hooks';
import { accepted, ENOUGH, type LayerRole } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { DrawingView } from './DrawingView.tsx';
import { cz, Note, Value } from './parts.tsx';
import { bodu, count } from './survey-answers.ts';
import { contentRows, contentText, countsOf, offsetText, ROLE_NAMES, rolesFor } from './survey-view.ts';
import type { SurveyTab } from './survey-file-work.ts';
import type { SurveyWork } from './survey-work.ts';
import { CompareTab } from './SurveyCompare.tsx';
import { openCount } from './edge-texts.ts';
import { EdgesTab } from './EdgesTab.tsx';
import { DrawingFile, IssuesTab, JoinButton } from './SurveyTabs.tsx';
import { CodeNotes, Codes } from './SurveyCodes.tsx';
import { AroundBox } from './SurveySource.tsx';
import { BaseNote, MirrorNote, ShiftAsk } from './SurveyNotes.tsx';

const textu = (n: number) => count(n, 'text', 'texty', 'textů');

function Tabs({ w }: { w: SurveyWork }) {
  const { open } = countsOf(w);
  const tabs: readonly (readonly [SurveyTab, string, number])[] = [
    ['points', 'Body a výšky', 0],
    ['issues', 'K vyřešení', open],
    ['edges', 'Hrany', openCount(w.edges)],
    ['cuzk', 'Proti ČÚZK', 0],
  ];
  return (
    <div class="tw-tabs" role="tablist" aria-label="Co jsem přečetl">
      {tabs.map(([id, label, n]) => (
        <button
          type="button"
          role="tab"
          key={id}
          aria-selected={w.tab === id}
          data-testid={`survey-tab-${id}`}
          onClick={() => {
            w.tab = id;
            w.changed();
          }}
        >
          {label}
          {n > 0 && <i>{n}</i>}
        </button>
      ))}
    </div>
  );
}

function Layers({ w }: { w: SurveyWork }) {
  if (w.doc?.format !== 'dxf' || !w.result) return null;
  const roles = w.result.reading.layers ?? {};
  return (
    <>
      <h5>Co je v které hladině</h5>
      {contentRows(w.doc, w.result).map((r) => {
        const role = roles[r.key] ?? 'none';
        return (
          <div class={`tw-layer${role === 'none' ? ' mu' : ''}`} key={r.key} data-testid="survey-layer" data-key={r.key}>
            <span title={`${r.layer}: ${contentText(r)}`}>
              <b>{r.layer}</b>
              <small>{contentText(r)}</small>
            </span>
            <select aria-label={`Význam: ${r.layer}, ${contentText(r)}`} value={role} onChange={(e) => w.setLayer(r.key, e.currentTarget.value as LayerRole)}>
              {rolesFor(r).map((k) => (
                <option key={k} value={k}>
                  {ROLE_NAMES[k]}
                </option>
              ))}
            </select>
          </div>
        );
      })}
      <p class="tw-hint">Poznal jsem to z obsahu, ne z názvu hladiny. Kterýkoli řádek jde přepnout.</p>
    </>
  );
} // prettier-ignore

function PairNotes({ w }: { w: SurveyWork }) {
  const r = w.result;
  if (!r) return null;
  const { moved } = countsOf(w);
  const accept = () => w.decide(w.points.flatMap((p, i) => (p.state === 'waiting' && p.issue === 'moved' ? [i] : [])), accepted); // prettier-ignore
  if (r.ask === 'shift') return <ShiftAsk w={w} />;
  if (r.ask === 'place')
    return (
      <Note kind="bad" icon="tpl-warn">
        <b>Body by ležely mimo republiku.</b> Zkontroluj výkres u geodeta.
      </Note>
    );
  if (r.ask === 'pattern')
    return (
      <>
        <Note kind="warn" icon="tpl-warn">
          <b>Nevím, který text patří ke kterému bodu.</b> Posun textu se neopakuje aspoň u {ENOUGH * 100} % bodů.
          Ukaž mi jeden bod a jeho výšku, ostatní dohledám.
        </Note>
        <JoinButton w={w} />
      </>
    );
  const score = Math.round((r.pairing?.score ?? 0) * 100);
  return (
    <>
      {r.pairing?.offset && (
        <Note kind="ok" icon="tpl-ok">
          <b data-testid="survey-offset">{offsetText(r.pairing)}</b> Platí to u {score} % bodů
          {score >= ENOUGH * 100 ? ', proto tomu věřím' : ', zbytek projdi'}.
        </Note>
      )}
      <MirrorNote w={w} />
      <BaseNote w={w} />
      {moved > 0 && (
        <>
          <Note icon="info">
            <b>
              {textu(moved)} {moved === 1 ? 'je odsunutý' : moved < 5 ? 'jsou odsunuté' : 'je odsunutých'}
            </b>
            , aby se nekryly. Vzal jsem nejbližší volný.
          </Note>
          <div>
            <Button testid="survey-accept-moved" onClick={accept}>
              Potvrdit všech {moved}
            </Button>
          </div>
        </>
      )}
    </>
  );
} // prettier-ignore

function PointsTab({ s, w }: { s: Session; w: SurveyWork }) {
  const [links, setLinks] = useState(true);
  const { doc, result } = w;
  if (doc?.format !== 'dxf' || !result) return null;
  const c = countsOf(w);
  const all = w.points.filter((p) => p.issue !== 'orphan').length;
  const out = w.points.filter((p) => p.state === 'excluded').length;
  const sure = w.points.filter((p) => !p.state && p.z !== null).length;
  return (
    <>
      <div class="tw-left">
        <DrawingFile s={s} w={w} />
        <Layers w={w} />
      </div>
      <DrawingView w={w} d={doc.drawing} r={result} show={{ links, edges: false }} />
      <div class="tw-right keep">
        <h5>Jak jsem spojil bod s výškou</h5>
        <div class="tw-seg" role="radiogroup" aria-label="Co kresba ukazuje">
          {([[false, 'Co je v souboru'], [true, 'Co s čím patří']] as const).map(([on, t]) => (
            <button type="button" role="radio" key={t} aria-checked={links === on} onClick={() => setLinks(on)}>
              {t}
            </button>
          ))}
        </div>
        <div>
          <Value label="Bodů" testid="survey-all">{cz(all, 0)}</Value>
          <Value label="Spojeno jistě" testid="survey-used">{cz(sure, 0)}</Value>
          {out > 0 && <Value label="Vynecháno" testid="survey-out">{cz(out, 0)}</Value>}
          <Value label="Text posunutý jinam" testid="survey-moved">{cz(c.moved, 0)}</Value>
          <Value label="K vyřešení" testid="survey-open">
            {c.open ? [c.points && bodu(c.points), c.orphans && textu(c.orphans)].filter(Boolean).join(', ') : '0'}
          </Value>
        </div>
        <hr />
        <PairNotes w={w} />
        <CodeNotes w={w} />
        <AroundBox w={w} />
        <Codes w={w} />
      </div>
    </>
  );
} // prettier-ignore

export function DrawingStep({ s, w }: { s: Session; w: SurveyWork }) {
  return (
    <div class="tw-sheet">
      <Tabs w={w} />
      <div class="tw-cols narrow">
        {w.tab === 'points' && <PointsTab s={s} w={w} />}
        {w.tab === 'issues' && <IssuesTab s={s} w={w} />}
        {w.tab === 'edges' && <EdgesTab w={w} />}
        {w.tab === 'cuzk' && <CompareTab w={w} />}
      </div>
    </div>
  );
}
