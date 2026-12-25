// Průvodce zaměřením, krok 2 pro seznam bodů (maketa PR2): řádky souboru, význam sloupců a co program přečetl.
import type { ColumnRole, SurveyPoint } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { cz, Value } from './parts.tsx';
import { bodu, count } from './survey-answers.ts';
import { decideOf, issuesOf, sizeText } from './survey-view.ts';
import type { SurveyWork } from './survey-work.ts';
import { IssueList } from './SurveyIssues.tsx';
import { ReadNotes } from './SurveyNotes.tsx';
import { AroundBox, chooseFile, FILE_HINT, FileBox, ForSurveyor, FromSwitch } from './SurveySource.tsx';

const NAMES: Readonly<Record<ColumnRole, string>> = { no: 'Číslo bodu', y: 'Y', x: 'X', z: 'Výška', code: 'Kód', skip: 'nečíst' }; // prettier-ignore
const ROWS = 200;

function noteOf(p: SurveyPoint | undefined): string {
  if (!p) return '';
  if (p.state === 'excluded') return 'vynechaný';
  if (p.issue && p.state)
    return { missing: 'bez výšky', suspect: 'nesedí k sousedům', same: 'dva body na místě', two: 'dvě výšky', orphan: '', moved: '' }[p.issue]; // prettier-ignore
  return p.from === 'manual' ? 'zapsaná výška' : '';
}

function Table({ w }: { w: SurveyWork }) {
  const { doc, result } = w;
  if (doc?.format !== 'txt' || !result) return null;
  const { rows } = doc.table;
  const width = Math.max(...rows.slice(0, 500).map((r) => r.length));
  const roles = Array.from({ length: width }, (_, i): ColumnRole => result.reading.columns?.[i] ?? 'skip');
  const pointAt = (i: number) => result.ofMark.get(i) ?? -1;
  // Prvních 200 řádků a za nimi ty, které čekají na rozhodnutí.
  const late = rows.flatMap((_, i) => (i >= ROWS && w.asked.has(pointAt(i)) ? [i] : [])).slice(0, ROWS);
  const shown = [...rows.slice(0, ROWS).keys(), ...late];
  const cell = (text: string, role: ColumnRole, p: SurveyPoint | undefined) => {
    if (role === 'z' && p?.checked && p.z !== null) return cz(p.z, 2);
    return role === 'no' || role === 'code' || role === 'skip' ? text : text.replace('.', ',');
  };
  return (
    <div class="tw-table" data-testid="survey-table">
      <table>
        <thead>
          <tr>
            {roles.map((role, i) => (
              <th key={i}>
                <select
                  aria-label={`Význam sloupce ${i + 1}`}
                  data-testid={`survey-column-${i}`}
                  value={role}
                  onChange={(e) => w.setColumn(i, e.currentTarget.value as ColumnRole)}
                >
                  {Object.entries(NAMES).map(([k, t]) => (
                    <option key={k} value={k}>
                      {t}
                    </option>
                  ))}
                </select>
              </th>
            ))}
            <th>Poznámka</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((i) => {
            const [at, r] = [pointAt(i), rows[i] ?? []];
            const p = result.points[at];
            const note = noteOf(p);
            return (
              <tr
                key={i}
                class={`${p?.state ? 'off' : ''}${at >= 0 && at === w.picked ? ' on' : ''}`}
                onClick={() => w.asked.has(at) && w.pick(at)}
              >
                {roles.map((role, c) => (
                  <td key={c} class={'yxz'.includes(role) ? 'n' : ''}>
                    {cell(r[c] ?? '', role, p)}
                  </td>
                ))}
                <td>{note}</td>
              </tr>
            );
          })}
          {rows.length > shown.length && (
            <tr>
              <td colSpan={width + 1} class="mu">
                … dalších {cz(rows.length - shown.length, 0)} řádků
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function Codes({ w }: { w: SurveyWork }) {
  const codes = w.result?.facts.codes ?? [];
  if (!codes.length) return null;
  const skip = w.result?.reading.skipCodes ?? [];
  const edges = w.result?.reading.edgeCodes ?? [];
  return (
    <>
      <hr />
      <h5>Kódy, které patří do terénu</h5>
      <div class="ter-btns">
        {codes.slice(0, 30).map(({ code, count: n }) => {
          const on = !skip.includes(code);
          return (
            <button type="button" class="btn tw-code" key={code} aria-pressed={on} title={bodu(n)} data-testid="survey-code" onClick={() => w.setCode(code, !on)}>
              {on ? `✓ ${code}` : code}
            </button>
          );
        })}
      </div>
      <p class="tw-hint">Vypni kódy, které na zemi neleží: střecha, šachta, vedení.</p>
      <h5>Kódy, které jsou hrana</h5>
      <div class="ter-btns">
        {codes.slice(0, 30).filter(({ code }) => !skip.includes(code)).map(({ code, count: n }) => {
          const on = edges.includes(code);
          return (
            <button type="button" class="btn tw-code" key={code} aria-pressed={on} title={bodu(n)} data-testid="survey-edge-code" onClick={() => w.setEdgeCode(code, !on)}>
              {on ? `✓ ${code}` : code}
            </button>
          );
        })}
      </div>
      <p class="tw-hint">Hrana = zlom terénu. Trojúhelníky přes ni nepřejdou. Tvoří ji body s tímto kódem, které jdou v seznamu po sobě.</p>
    </>
  );
} // prettier-ignore

function Facts({ w }: { w: SurveyWork }) {
  const used = w.points.filter((p) => !p.state && p.z !== null);
  const zs = used.map((p) => p.z as number);
  const least = zs.reduce((a, b) => Math.min(a, b), Infinity);
  const most = zs.reduce((a, b) => Math.max(a, b), -Infinity);
  const span = (k: 'e' | 'n') =>
    Math.round(used.reduce((a, p) => Math.max(a, p[k]), -Infinity) - used.reduce((a, p) => Math.min(a, p[k]), Infinity)); // prettier-ignore
  return (
    <div>
      <Value label="Bodů v terénu" testid="survey-used">
        {cz(used.length, 0)}
      </Value>
      <Value label="Bez výšky" testid="survey-missing">
        {cz(w.points.filter((p) => p.z === null).length, 0)}
      </Value>
      {used.length > 0 && (
        <>
          {w.edges.length > 0 && (
            <Value label="Povinné hrany" testid="survey-edges">
              {cz(w.edges.length, 0)}
            </Value>
          )}
          <Value label="Výšky" testid="survey-heights">
            {cz(least, 1)} – {cz(most, 1)} m
          </Value>
          <Value label="Rozsah">
            {span('e')} × {span('n')} m
          </Value>
        </>
      )}
    </div>
  );
}

export function TableStep({ s, w }: { s: Session; w: SurveyWork }) {
  if (w.doc?.format !== 'txt' || !w.file) return null;
  const { head, lines } = w.doc.table;
  const issues = issuesOf(w, true);
  return (
    <>
      <div class="tw-left">
        {!w.old && <FromSwitch s={s} survey />}
        <FileBox name={w.file.name} detail={`seznam bodů · ${sizeText(w.file.size)} · ${count(lines, 'řádek', 'řádky', 'řádků')}`}>
          <div>
            <Button testid="survey-other" onClick={() => void chooseFile(s, w)}>
              Jiný soubor…
            </Button>
          </div>
        </FileBox>
        <p class="tw-hint">{FILE_HINT}</p>
        <hr />
        <h5>Takhle soubor vypadá</h5>
        <pre class="tw-mono">{head.join('\n')}</pre>
        <hr />
        <ForSurveyor s={s} />
      </div>
      <Table w={w} />
      <div class="tw-right keep">
        <h5>Co jsem přečetl</h5>
        <Facts w={w} />
        <hr />
        <ReadNotes w={w} />
        <AroundBox w={w} />
        {issues.length > 0 && (
          <>
            <hr />
            <h5>K vyřešení: {w.waiting.length}</h5>
            <IssueList issues={issues} picked={w.picked} pick={(i) => w.pick(i)} decide={decideOf(w)} />
          </>
        )}
        <Codes w={w} />
      </div>
    </>
  );
} // prettier-ignore
