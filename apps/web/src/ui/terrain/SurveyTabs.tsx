// Záložky průvodce nad výkresem DXF (maketa DX2, DX3): nejasné body, ruční spojení bodu s textem a hrany.
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { DrawingView } from './DrawingView.tsx';
import { Note } from './parts.tsx';
import { contentText, countsOf, issuesOf } from './survey-view.ts';
import type { SurveyWork } from './survey-work.ts';
import { IssueList } from './SurveyIssues.tsx';
import { chooseFile, FileBox } from './SurveySource.tsx';

const UNIT = { 1: 'metry', 0.001: 'milimetry', 0.01: 'centimetry' } as Readonly<Record<number, string>>;

export function DrawingFile({ s, w }: { s: Session; w: SurveyWork }) {
  if (w.doc?.format !== 'dxf' || !w.file) return null;
  const placed = w.result?.facts.placing;
  return (
    <FileBox
      name={w.file.name}
      detail={`2D výkres · ${placed && !placed.shift ? 'S-JTSK' : 'místní souřadnice'} · ${UNIT[w.doc.drawing.unit] ?? 'metry'}`}
    >
      <button type="button" class="btn-link" data-testid="survey-other" onClick={() => void chooseFile(s, w)}>
        Jiný soubor…
      </button>
    </FileBox>
  );
}

export function JoinButton({ w }: { w: SurveyWork }) {
  return (
    <>
      <div>
        <Button testid="survey-join" onClick={() => w.startJoin()}>
          {w.joining === null ? 'Spojit bod a text' : 'Zrušit spojování'}
        </Button>
      </div>
      {w.joining !== null && (
        <Note icon="info">
          <b>{w.joining < 0 ? 'Klikni v kresbě na bod.' : 'Teď klikni na jeho výšku.'}</b>
        </Note>
      )}
    </>
  );
}

export function IssuesTab({ s, w }: { s: Session; w: SurveyWork }) {
  const { doc, result } = w;
  if (doc?.format !== 'dxf' || !result) return null;
  const { open, moved } = countsOf(w);
  const issues = issuesOf(w);
  return (
    <>
      <div class="tw-left">
        <DrawingFile s={s} w={w} />
        <h5>
          Zbývá vyřešit: <span data-testid="survey-left">{open}</span>
        </h5>
        <p class="tw-hint">Klikni na řádek nebo na značku v kresbě. Program ti místo ukáže a nabídne odpovědi.</p>
        <hr />
        <h5>Jiný způsob</h5>
        <p class="tw-hint">Klikni v kresbě na bod a pak na jeho výšku. Tím je spojíš ručně.</p>
        <JoinButton w={w} />
        <p class="tw-hint">
          Když se vzor v celém souboru nenajde, stačí takhle ukázat jeden bod. Ostatní program dohledá podle něj.
        </p>
      </div>
      <div class="tw-mid">
        <div class="tw-top">
          <DrawingView w={w} d={doc.drawing} r={result} show={{ links: true, edges: false }} follow />
        </div>
        {issues.length ? (
          <IssueList issues={issues} picked={w.picked} pick={(i) => w.pick(i)} />
        ) : (
          <p class="tw-map-empty">Všechny body mají svou výšku. Není co řešit.</p>
        )}
      </div>
      <div class="tw-right keep">
        <h5>Co bude s nevyřešenými</h5>
        <Note kind="warn" icon="tpl-warn">
          <b>Do terénu nevstoupí.</b> Zůstanou uložené u zaměření a jde se k nim vrátit v info boxu terénu.
          {moved > 0 && ` Platí to i pro nepotvrzené odsunuté texty (${moved}).`}
        </Note>
        <hr />
        <h5>Podle čeho to hlásím</h5>
        <Note icon="info"><b>Chybí</b> – u bodu není volný text.</Note>
        <Note icon="info"><b>Dva texty</b> – oba leží na místě, kde výška bývá.</Note>
        <Note icon="info"><b>Nesedí</b> – jiná než sousedé i než ČÚZK.</Note>
        <Note icon="info"><b>Text bez bodu</b> – vypadá jako výška, ale nikam nepatří.</Note>
      </div>
    </>
  );
} // prettier-ignore

export function EdgesTab({ w }: { w: SurveyWork }) {
  const { doc, result } = w;
  if (doc?.format !== 'dxf' || !result) return null;
  const rows = doc.drawing.rows.filter((r) => result.reading.layers?.[r.key] === 'edges');
  return (
    <>
      <div class="tw-left">
        <h5>Hrany v souboru</h5>
        {rows.length ? (
          rows.map((r) => (
            <div class="tw-edge" key={r.key}>
              <Icon name="terrain" size={18} />
              <span>
                <b>{r.layer}</b>
                <small>{contentText(r)}</small>
              </span>
            </div>
          ))
        ) : (
          <p class="tw-hint">Žádnou čáru jako terénní hranu nečtu. Přepneš to v záložce Body a výšky.</p>
        )}
        <p class="tw-hint">V kresbě jsou to ploché čáry. Výšku jim dají body, které na nich leží.</p>
      </div>
      <DrawingView w={w} d={doc.drawing} r={result} show={{ links: false, edges: true }} />
      <div class="tw-right keep">
        <h5>Co s nimi bude</h5>
        <Note kind="warn" icon="tpl-warn">
          <b data-testid="survey-edges-note">Hrany jsou zatím jen podklad.</b> Do terénu se nevloží, trojúhelníky přes
          ně přejdou. Body na hranách v terénu jsou.
        </Note>
      </div>
    </>
  );
} // prettier-ignore
