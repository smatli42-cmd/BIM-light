// Kódy bodů v průvodci zaměřením (navrh-teren 3.2): co je na stavbě a do terénu nejde, co je hrana; stejné pro seznam
// i výkres.
import { isSkipped } from '@bim-light/core';
import { Button } from '../kit/Button.tsx';
import { Note } from './parts.tsx';
import { bodu } from './survey-answers.ts';
import type { SurveyWork } from './survey-work.ts';

const sum = (list: readonly { readonly count: number }[]) => list.reduce((s, c) => s + c.count, 0);
const names = (list: readonly { readonly code: string; readonly count: number }[]) =>
  list.slice(0, 6).map((c) => `${c.code} ${c.count}`).join(', ') + (list.length > 6 ? '…' : ''); // prettier-ignore

/** Vynechané body na stavbě a návrh hran z kódů: obojí jedním stiskem jinak. */
export function CodeNotes({ w }: { w: SurveyWork }) {
  if (!w.result) return null;
  const { facts, reading } = w.result;
  const { building } = facts;
  const off = building.filter((c) => isSkipped(c.code, reading));
  const on = reading.edgeCodes ?? [];
  const offered = facts.edgeCodes.filter((c) => !c.drawn && !on.includes(c.code) && !isSkipped(c.code, reading));
  return (
    <>
      {building.length > 0 && (
        <>
          <Note kind={off.length ? 'ok' : 'warn'} icon={off.length ? 'tpl-ok' : 'tpl-warn'}>
            <b data-testid="survey-building">Na stavbě: {bodu(sum(off.length ? off : building))}</b>{' '}
            ({names(off.length ? off : building)}).{' '}
            {off.length ? 'Na zemi neleží, terén z nich nepočítám.' : 'Vrátil jsi je. Co trčí nad okolí, čeká v K vyřešení.'}
          </Note>
          <div>
            <Button testid="survey-building-switch" onClick={() => w.setCodes((off.length ? off : building).map((c) => c.code), off.length > 0)}>
              {off.length ? 'Vrátit do terénu' : 'Vynechat'}
            </Button>
          </div>
        </>
      )}
      {offered.length > 0 && (
        <>
          <Note icon="info">
            <b data-testid="survey-edge-offer">Nejspíš hrany:</b>{' '}
            {offered.map((c) => `${c.code} (${c.label}, ${bodu(c.count)})`).join(', ')}. Spojím je podle pořadí bodů, výsledek zkontroluj v kresbě.
          </Note>
          <div>
            <Button testid="survey-edge-join" onClick={() => w.setEdgeCodes(offered.map((c) => c.code), true)}>
              Spojit do hran
            </Button>
          </div>
        </>
      )}
    </>
  );
} // prettier-ignore

/** Přepínače jednotlivých kódů. */
export function Codes({ w }: { w: SurveyWork }) {
  const codes = w.result?.facts.codes ?? [];
  if (!codes.length || !w.result) return null;
  const { reading } = w.result;
  const edges = reading.edgeCodes ?? [];
  const row = (list: typeof codes, on: (code: string) => boolean, set: (code: string, on: boolean) => void, testid: string) => (
    <div class="ter-btns">
      {list.map(({ code, count }) => (
        <button type="button" class="btn tw-code" key={code} aria-pressed={on(code)} title={bodu(count)} data-testid={testid} onClick={() => set(code, !on(code))}>
          {on(code) ? `✓ ${code}` : code}
        </button>
      ))}
    </div>
  );
  const kept = codes.filter(({ code }) => !isSkipped(code, reading));
  const order = w.doc?.format === 'dxf' ? 'podle čísel bodů' : 'v seznamu';
  return (
    <>
      <hr />
      <h5>Kódy, které patří do terénu</h5>
      {row(codes.slice(0, 40), (c) => !isSkipped(c, reading), (c, v) => w.setCode(c, v), 'survey-code')}
      <p class="tw-hint">Vypni kódy, které na zemi neleží. Střechu, atiku a podobné poznám sám.</p>
      <h5>Kódy, které jsou hrana</h5>
      {row(kept.slice(0, 40), (c) => edges.includes(c), (c, v) => w.setEdgeCode(c, v), 'survey-edge-code')}
      <p class="tw-hint">Hrana = zlom terénu. Trojúhelníky přes ni nepřejdou. Tvoří ji body s tímto kódem, které jdou {order} po sobě.</p>
    </>
  );
} // prettier-ignore
